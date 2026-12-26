/**
 * Otterly Safe rules engine.
 * Pure, deterministic, explainable functions. No ML score, no network calls.
 * Inputs are limited to the credit union's own account data (see src/types.ts).
 */
import type { BankEvent, Lane, Member, Reason, RuleId, RuleResult } from '../types';
import { DEFAULT_CONFIG, type RulesConfig } from './config';
import { ago, minutesBetween, money } from '../lib/format';

const HOUR_MS = 3_600_000;
const t = (iso: string) => new Date(iso).getTime();

export interface RuleHit {
  id: RuleId;
  plainText: string;
  plainTextEs: string;
  evidence: string[];
}

/** Events strictly before the payment (or the same instant but a different id). */
function priorEvents(payment: BankEvent, history: BankEvent[]): BankEvent[] {
  const pt = t(payment.timestamp);
  return history.filter(
    (e) => e.member_id === payment.member_id && e.event_id !== payment.event_id && t(e.timestamp) <= pt,
  );
}

/** Why an amount can't be sent, or null if it can. */
export function amountProblem(amount: number | null | undefined): 'not_a_number' | 'too_small' | null {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'not_a_number';
  return amount < 0.01 ? 'too_small' : null;
}

/** New means never paid before, or first paid only a few days ago. */
export function isNewPayee(payment: BankEvent, history: BankEvent[], cfg: RulesConfig = DEFAULT_CONFIG): boolean {
  if (payment.new_recipient) return true;
  const since = t(payment.timestamp) - cfg.newPayeeDays * 24 * HOUR_MS;
  return priorEvents(payment, history).some(
    (e) =>
      e.type === 'payment' &&
      e.status === 'sent' &&
      e.new_recipient &&
      e.recipient_id === payment.recipient_id &&
      t(e.timestamp) > since,
  );
}

/**
 * This payment plus everything sent to the same payee, if they were first paid in the last 30 days.
 * A payment that was already questioned and then sent is not counted again.
 */
function totalToRecentPayee(payment: BankEvent, history: BankEvent[], cfg: RulesConfig): number {
  const amount = payment.amount ?? 0;
  const since = t(payment.timestamp) - cfg.recentPayeeDays * 24 * HOUR_MS;
  const sent = priorEvents(payment, history).filter(
    (e) => e.type === 'payment' && e.status === 'sent' && e.recipient_id === payment.recipient_id,
  );
  if (!sent.some((e) => e.new_recipient && t(e.timestamp) > since)) return amount;
  return sent.filter((e) => !e.hold_count).reduce((sum, e) => sum + (e.amount ?? 0), amount);
}

/** This payment plus everything else sent to new payees in the last day, or to this recent payee this month. */
export function totalToNewPayees(payment: BankEvent, history: BankEvent[], cfg: RulesConfig = DEFAULT_CONFIG): number {
  const amount = payment.amount ?? 0;
  const recent = totalToRecentPayee(payment, history, cfg);
  if (!isNewPayee(payment, history, cfg)) return recent;
  const pt = t(payment.timestamp);
  const today = priorEvents(payment, history)
    .filter(
      (e) =>
        e.type === 'payment' &&
        e.status === 'sent' &&
        e.payment_type !== 'internal' &&
        pt - t(e.timestamp) <= cfg.totalWindowHours * HOUR_MS &&
        isNewPayee(e, history, cfg),
    )
    .reduce((sum, e) => sum + (e.amount ?? 0), amount);
  return Math.max(today, recent);
}

const PROFILE_LABEL: Record<string, string> = {
  password_reset: 'Password reset',
  phone_change: 'Phone number changed',
  email_change: 'Email changed',
};
const PROFILE_LABEL_ES: Record<string, string> = {
  password_reset: 'Contraseña restablecida',
  phone_change: 'Teléfono cambiado',
  email_change: 'Correo cambiado',
};

/** R1: first payment to this recipient, or first paid only a few days ago. */
export function r1FirstPayment(payment: BankEvent, history: BankEvent[], cfg: RulesConfig): RuleHit | null {
  if (!isNewPayee(payment, history, cfg) || totalToNewPayees(payment, history, cfg) < cfg.reviewFloor) return null;
  const added = priorEvents(payment, history).find(
    (e) => e.type === 'payee_added' && e.recipient_id === payment.recipient_id,
  );
  return {
    id: 'R1',
    plainText: payment.new_recipient ? 'First payment to this person' : 'You first paid this person only days ago',
    plainTextEs: payment.new_recipient ? 'Primer pago a esta persona' : 'Pagó a esta persona por primera vez hace pocos días',
    evidence: [payment.event_id, ...(added ? [added.event_id] : [])],
  };
}

/** R2: amount ≥ N× the member's usual payment. */
export function r2BigVsUsual(payment: BankEvent, member: Member, history: BankEvent[], cfg: RulesConfig): RuleHit | null {
  const amt = totalToNewPayees(payment, history, cfg);
  if (amt < cfg.reviewFloor || member.usual_payment <= 0) return null;
  const multiple = amt / member.usual_payment;
  if (multiple < cfg.r2Multiple) return null;
  const shown = multiple >= 10 ? Math.floor(multiple) : Math.round(multiple * 10) / 10;
  return { id: 'R2', plainText: `${shown}x your usual payment`, plainTextEs: `${shown} veces su pago habitual`, evidence: [payment.event_id] };
}

/** R3: amount ≥ X% of the balance before the payment. */
export function r3ShareOfBalance(payment: BankEvent, member: Member, history: BankEvent[], cfg: RulesConfig): RuleHit | null {
  const amt = totalToNewPayees(payment, history, cfg);
  // Add back what already left today, so the share is of the balance before any of it was sent.
  const bal = (payment.balance_before ?? member.balance) + amt - (payment.amount ?? 0);
  if (amt < cfg.reviewFloor || bal <= 0) return null;
  const share = amt / bal;
  if (share < cfg.r3Share) return null;
  const pct = Math.round(share * 100);
  return { id: 'R3', plainText: `${pct}% of the balance`, plainTextEs: `${pct}% del saldo`, evidence: [payment.event_id] };
}

/** R4: hard to undo: wire or instant P2P. */
export function r4HardToUndo(payment: BankEvent, history: BankEvent[], cfg: RulesConfig): RuleHit | null {
  if (totalToNewPayees(payment, history, cfg) < cfg.reviewFloor) return null;
  if (payment.payment_type === 'wire') return { id: 'R4', plainText: 'Wire: hard to undo', plainTextEs: 'Transferencia bancaria: difícil de revertir', evidence: [payment.event_id] };
  if (payment.payment_type === 'p2p')
    return { id: 'R4', plainText: 'Instant payment: hard to undo', plainTextEs: 'Pago instantáneo: difícil de revertir', evidence: [payment.event_id] };
  return null;
}

/** R5: password reset or phone/email change within the window. */
export function r5ProfileChange(payment: BankEvent, history: BankEvent[], cfg: RulesConfig): RuleHit | null {
  const pt = t(payment.timestamp);
  const changes = priorEvents(payment, history)
    .filter((e) => e.type in PROFILE_LABEL && pt - t(e.timestamp) <= cfg.r5WindowHours * HOUR_MS)
    .sort((a, b) => t(a.timestamp) - t(b.timestamp));
  if (changes.length === 0) return null;
  const labels = Array.from(new Set(changes.map((c) => PROFILE_LABEL[c.type])));
  const labelsEs = Array.from(new Set(changes.map((c) => PROFILE_LABEL_ES[c.type])));
  const first = changes[0];
  const since = ago(minutesBetween(first.timestamp, payment.timestamp));
  return {
    id: 'R5',
    plainText: `${labels.join(' + ')} in the last ${since}`,
    plainTextEs: `${labelsEs.join(' + ')} en los últimos ${since.replace('days', 'días')}`,
    evidence: changes.map((c) => c.event_id),
  };
}

/** R6: a large *new* deposit, then a payment to a new recipient within the window. */
export function r6DepositThenNewPayee(payment: BankEvent, history: BankEvent[], cfg: RulesConfig): RuleHit | null {
  if (!isNewPayee(payment, history, cfg) || totalToNewPayees(payment, history, cfg) < cfg.reviewFloor) return null;
  const pt = t(payment.timestamp);
  const prior = priorEvents(payment, history);
  const deposit = prior
    .filter(
      (e) =>
        e.type === 'deposit' &&
        (e.amount ?? 0) >= cfg.r6LargeDeposit &&
        pt - t(e.timestamp) <= cfg.r6WindowHours * HOUR_MS,
    )
    .find((d) => {
      // "New" = this source hasn't paid in recently (so payroll never trips R6).
      const since = t(d.timestamp) - cfg.r6NewSourceDays * 24 * HOUR_MS;
      return !prior.some(
        (e) =>
          e.type === 'deposit' &&
          e.event_id !== d.event_id &&
          e.recipient_id === d.recipient_id &&
          t(e.timestamp) < t(d.timestamp) &&
          t(e.timestamp) >= since,
      );
    });
  if (!deposit) return null;
  const gap = ago(minutesBetween(deposit.timestamp, payment.timestamp));
  return {
    id: 'R6',
    plainText: `${money(deposit.amount ?? 0)} new deposit ${gap} earlier, then a new payee`,
    plainTextEs: `Depósito nuevo de ${money(deposit.amount ?? 0)} hace ${gap.replace('days', 'días')} y luego un destinatario nuevo`,
    evidence: [deposit.event_id, payment.event_id],
  };
}

/**
 * R7: trying again after a hold. A payment that staff released doesn't count.
 * After a scam or takeover hold, a payment to any other new payee counts too.
 */
export function r7AfterHold(payment: BankEvent, history: BankEvent[], cfg: RulesConfig = DEFAULT_CONFIG): RuleHit | null {
  const pt = t(payment.timestamp);
  const held = priorEvents(payment, history)
    .filter((e) => e.type === 'payment' && (e.status === 'held' || e.status === 'cancelled'))
    .sort((a, b) => t(b.timestamp) - t(a.timestamp));
  const same =
    held.find((e) => payment.retry_of === e.event_id) ?? held.find((e) => e.recipient_id === payment.recipient_id);
  const watched = isNewPayee(payment, history, cfg)
    ? held.find(
        (e) =>
          (e.hold_lane === 'scam' || e.hold_lane === 'takeover') && pt - t(e.timestamp) <= cfg.watchHours * HOUR_MS,
      )
    : undefined;
  const h = same ?? watched;
  if (!h) return null;
  let plainText = 'Tried again after a hold';
  let plainTextEs = 'Nuevo intento después de una pausa';
  if (!same) {
    plainText = 'Another new payee soon after a risky hold';
    plainTextEs = 'Otro destinatario nuevo poco después de una pausa por riesgo';
  } else if (h.payment_type && payment.payment_type && h.payment_type !== payment.payment_type) {
    plainText = `Switched from ${h.payment_type.toUpperCase()} to ${payment.payment_type.toUpperCase()} after a hold`;
    plainTextEs = `Cambió de ${h.payment_type.toUpperCase()} a ${payment.payment_type.toUpperCase()} después de una pausa`;
  } else if ((payment.amount ?? 0) < (h.amount ?? 0)) {
    plainText = 'Split into a smaller amount after a hold';
    plainTextEs = 'Dividido en una cantidad menor después de una pausa';
  }
  return { id: 'R7', plainText, plainTextEs, evidence: [h.event_id, payment.event_id] };
}

export function runRules(
  payment: BankEvent,
  member: Member,
  history: BankEvent[],
  cfg: RulesConfig = DEFAULT_CONFIG,
): RuleHit[] {
  return [
    r1FirstPayment(payment, history, cfg),
    r2BigVsUsual(payment, member, history, cfg),
    r3ShareOfBalance(payment, member, history, cfg),
    r4HardToUndo(payment, history, cfg),
    r5ProfileChange(payment, history, cfg),
    r6DepositThenNewPayee(payment, history, cfg),
    r7AfterHold(payment, history, cfg),
  ].filter((h): h is RuleHit => h !== null);
}

/**
 * Lanes:
 *  - Takeover:  R5 + new recipient + (R2 or R3, or R4 for an instant payment)
 *  - Scam signs: not takeover, and (R1 + R4 + (R2 or R3)) or R6 or R7
 *  - Look-alike: R1 or R2 without scam signs, or covered by the member's own rule
 *  - Normal:    nothing above applies
 * Member "allow" rules never soften the Takeover or Scam-signs lanes.
 */
export function decideLane(fired: Set<RuleId>, isNewRecipient: boolean): Lane {
  const big = fired.has('R2') || fired.has('R3');
  if (fired.has('R5') && isNewRecipient && (big || fired.has('R4'))) return 'takeover';
  if ((fired.has('R1') && fired.has('R4') && big) || fired.has('R6') || fired.has('R7')) return 'scam';
  if (fired.has('R1') || fired.has('R2')) return 'lookalike';
  return 'normal';
}

export function evaluatePayment(
  payment: BankEvent,
  member: Member,
  history: BankEvent[],
  cfg: RulesConfig = DEFAULT_CONFIG,
): RuleResult {
  const problem = payment.type === 'payment' ? amountProblem(payment.amount) : null;
  if (problem) throw new RangeError(`Payment refused: ${problem}`);
  if (payment.type !== 'payment' || payment.payment_type === 'internal') {
    // Transfers between the member's own accounts never pause.
    return { lane: 'normal', reasons: [], evidenceEventIds: [], fired: [], paused: false };
  }
  const isNew = isNewPayee(payment, history, cfg);
  const total = totalToNewPayees(payment, history, cfg);
  const hits = runRules(payment, member, history, cfg);
  const fired = new Set(hits.map((h) => h.id));
  let lane = decideLane(fired, isNew);
  const reasons: Reason[] = hits.map((h) => ({ id: h.id, plainText: h.plainText, plainTextEs: h.plainTextEs }));
  const evidence = new Set(hits.flatMap((h) => h.evidence));
  let paused = lane !== 'normal';
  let ownRuleId: string | undefined;

  // Member's own "hold" rule (e.g. from Practice): can add a pause, never remove one.
  const hold = member.own_rules.find(
    (r) => r.kind === 'hold_new_payees_over' && isNew && total > r.amount,
  );
  if (hold) {
    reasons.push({ id: 'OWN', plainText: `Your rule: hold new payees over ${money(hold.amount)}`, plainTextEs: `Su regla: pausar destinatarios nuevos de más de ${money(hold.amount)}` });
    ownRuleId = hold.rule_id;
    if (lane === 'normal') lane = 'lookalike';
    paused = true;
    evidence.add(payment.event_id);
  }

  // Member's own "allow" rule (e.g. contractors up to $6,000): only softens the look-alike lane.
  const allow = member.own_rules.find(
    (r) =>
      r.kind === 'allow_category_up_to' &&
      r.category &&
      payment.recipient_category === r.category &&
      total <= r.amount,
  );
  if (allow && lane === 'lookalike' && !hold) {
    reasons.push({ id: 'OWN', plainText: `Covered by your rule: ${r2s(allow.category)} up to ${money(allow.amount)}`, plainTextEs: `Permitido por su regla: hasta ${money(allow.amount)}` });
    ownRuleId = allow.rule_id;
    paused = false;
  }

  return { lane, reasons, evidenceEventIds: Array.from(evidence), fired: hits.map((h) => h.id), paused, ownRuleId };
}

function r2s(category?: string) {
  return category === 'contractor' ? 'contractor payments' : `${category ?? ''} payments`;
}

export const LANE_SEVERITY: Record<Lane, number> = { takeover: 3, scam: 2, lookalike: 1, normal: 0 };

/** Evaluate every payment for one member; return the most severe result (latest wins ties). */
export function evaluateMember(
  member: Member,
  events: BankEvent[],
  cfg: RulesConfig = DEFAULT_CONFIG,
): { result: RuleResult; event: BankEvent | null } {
  const mine = events
    .filter((e) => e.member_id === member.member_id)
    .sort((a, b) => t(a.timestamp) - t(b.timestamp));
  let best: { result: RuleResult; event: BankEvent | null } = {
    result: { lane: 'normal', reasons: [], evidenceEventIds: [], fired: [], paused: false },
    event: null,
  };
  for (const e of mine) {
    if (e.type !== 'payment') continue;
    const r = evaluatePayment(e, member, mine, cfg);
    if (LANE_SEVERITY[r.lane] >= LANE_SEVERITY[best.result.lane]) best = { result: r, event: e };
  }
  return best;
}
