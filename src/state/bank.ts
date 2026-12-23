/**
 * The demo bank. Plain functions: each takes the bank and returns a new one,
 * so the screens can't move money without going through the rules.
 */
import seed from '../data/seed.json';
import { DEFAULT_CONFIG } from '../rules/config';
import { amountProblem, evaluatePayment } from '../rules/engine';
import type { BankEvent, Lane, Member, OwnRule, PaymentType, Reason } from '../types';

export type CaseStatus = 'needs_member' | 'needs_staff' | 'scheduled' | 'released' | 'cancelled';
export type AuditWhat =
  | 'paused' | 'answered' | 'asked_help' | 'waited' | 'told_contact' | 'scheduled' | 'moved_to_scam'
  | 'cancelled' | 'first_approval' | 'released' | 'kept' | 'sent_on_time';

export interface AuditLine { at: string; who: string; what: AuditWhat; note?: string }
export interface Answer { question: string; answer: string }
export interface BankCase {
  id: string;
  memberId: string;
  eventId: string;
  lane: Lane;
  status: CaseStatus;
  reasons: Reason[];
  answers: Answer[];
  contactTold: boolean;
  approvedBy?: string;
  sendsAt?: string;
  audit: AuditLine[];
}

export interface Bank {
  members: Member[];
  events: BankEvent[];
  cases: BankCase[];
  clock: Record<string, string>; // each sample person has their own "now"
  next: number;
}

export interface PaymentInput {
  memberId: string;
  payeeId: string;
  payeeName: string;
  category: string;
  amount: number;
  type: Exclude<PaymentType, 'internal'>;
}

export type Problem =
  | 'not_a_number' | 'too_small' | 'no_payee' | 'over_balance' | 'no_case' | 'wrong_step'
  | 'reason_needed' | 'second_person_needed';
export type Outcome = { ok: true; bank: Bank; eventId?: string } | { ok: false; problem: Problem };

export const STAFF = ['Jordan (call center)', 'Priya (supervisor)'] as const;
export const MIN_REASON = 10;
const SEND_DELAY_HOURS = 4;
const HOUR = 3_600_000;
const no = (problem: Problem): Outcome => ({ ok: false, problem });
const later = (iso: string, ms: number) => new Date(Date.parse(iso) + ms).toISOString();

/** The moment each sample story starts. Anything after it hasn't happened yet. */
const STARTS: Record<string, string> = {
  'ANCHOR-A': '2026-10-18T10:42:00-07:00',
  'ANCHOR-B': '2026-10-18T02:08:00-07:00',
  'ANCHOR-C': '2026-10-18T19:30:00-07:00',
  'ANCHOR-D': '2026-10-15T13:44:00-07:00',
  L2001: '2026-10-18T13:30:00-07:00',
  L2005: '2026-10-18T11:00:00-07:00',
};
const NAMES: Record<string, string> = { 'ANCHOR-A': 'Eleanor', 'ANCHOR-B': 'Marcus', 'ANCHOR-C': 'Dana', 'ANCHOR-D': 'Tyler', L2001: 'Rosa', L2005: 'Sam' };

export function newBank(): Bank {
  const all = seed as unknown as { members: Member[]; events: BankEvent[] };
  return {
    members: all.members
      .filter((m) => m.member_id in STARTS)
      .map((m) => ({ ...m, display_name: NAMES[m.member_id], own_rules: [], practice_history: [] })),
    events: all.events.filter(
      (e) => e.member_id in STARTS && e.status !== 'pending' && Date.parse(e.timestamp) < Date.parse(STARTS[e.member_id]),
    ),
    cases: [],
    clock: { ...STARTS },
    next: 1,
  };
}

export const memberOf = (bank: Bank, id: string) => bank.members.find((m) => m.member_id === id)!;
export const eventOf = (bank: Bank, id: string) => bank.events.find((e) => e.event_id === id)!;
export const eventsOf = (bank: Bank, memberId: string) =>
  bank.events.filter((e) => e.member_id === memberId).sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

/** People this member has paid before, most often first. */
export function payeesOf(bank: Bank, memberId: string) {
  const seen = new Map<string, { id: string; name: string; category: string; times: number }>();
  for (const e of eventsOf(bank, memberId)) {
    if (e.type !== 'payment' || e.status !== 'sent' || e.payment_type === 'internal' || !e.recipient_id) continue;
    const p = seen.get(e.recipient_id) ?? { id: e.recipient_id, name: e.recipient_name ?? '', category: e.recipient_category ?? 'other', times: 0 };
    p.times += 1;
    seen.set(e.recipient_id, p);
  }
  return [...seen.values()].sort((a, b) => b.times - a.times);
}

export function pay(bank: Bank, input: PaymentInput): Outcome {
  const problem = amountProblem(input.amount);
  if (problem) return no(problem);
  if (!input.payeeName.trim()) return no('no_payee');
  const member = memberOf(bank, input.memberId);
  if (input.amount > member.balance) return no('over_balance');

  const now = bank.clock[input.memberId];
  const event: BankEvent = {
    event_id: `PAY-${bank.next}`,
    member_id: input.memberId,
    timestamp: now,
    type: 'payment',
    amount: input.amount,
    channel: 'mobile',
    payment_type: input.type,
    recipient_id: input.payeeId,
    recipient_name: input.payeeName.trim(),
    recipient_category: input.category,
    new_recipient: !payeesOf(bank, input.memberId).some((p) => p.id === input.payeeId),
    status: 'pending',
    hold_count: 0,
    balance_before: member.balance,
  };
  const result = evaluatePayment(event, member, bank.events, DEFAULT_CONFIG);
  const base: Bank = { ...bank, next: bank.next + 1, clock: { ...bank.clock, [input.memberId]: later(now, 60_000) } };

  if (!result.paused) {
    return { ok: true, eventId: event.event_id, bank: sendMoney({ ...base, events: [...bank.events, event] }, event.event_id) };
  }
  const item: BankCase = {
    id: `CASE-${bank.next}`,
    memberId: input.memberId,
    eventId: event.event_id,
    lane: result.lane,
    // In a takeover the phone may be in the wrong hands, so nothing can be cleared from the app.
    status: result.lane === 'takeover' ? 'needs_staff' : 'needs_member',
    reasons: result.reasons,
    answers: [],
    contactTold: false,
    audit: [{ at: now, who: 'Rules', what: 'paused' }],
  };
  return {
    ok: true,
    eventId: event.event_id,
    bank: {
      ...base,
      events: [...bank.events, { ...event, status: 'held', hold_count: 1, hold_lane: result.lane }],
      cases: [item, ...bank.cases],
    },
  };
}

function sendMoney(bank: Bank, eventId: string): Bank {
  const event = eventOf(bank, eventId);
  return {
    ...bank,
    events: bank.events.map((e) => (e.event_id === eventId ? { ...e, status: 'sent' as const } : e)),
    members: bank.members.map((m) =>
      m.member_id === event.member_id ? { ...m, balance: Math.round((m.balance - (event.amount ?? 0)) * 100) / 100 } : m,
    ),
  };
}

function change(bank: Bank, caseId: string, part: Partial<BankCase>, who: string, what: AuditWhat, note?: string): Bank {
  return {
    ...bank,
    cases: bank.cases.map((c) =>
      c.id === caseId ? { ...c, ...part, audit: [...c.audit, { at: bank.clock[c.memberId], who, what, note }] } : c,
    ),
  };
}

const setEvent = (bank: Bank, id: string, part: Partial<BankEvent>): Bank => ({
  ...bank,
  events: bank.events.map((e) => (e.event_id === id ? { ...e, ...part } : e)),
});

/** Three yes or no answers for a payment with scam signs. They never release it. */
export function answerCheck(bank: Bank, caseId: string, answers: Answer[]): Outcome {
  const c = bank.cases.find((x) => x.id === caseId);
  if (!c) return no('no_case');
  if (c.lane !== 'scam' || c.status !== 'needs_member') return no('wrong_step');
  return { ok: true, bank: change(bank, caseId, { answers }, 'Member', 'answered') };
}

/** One question for an unusual but likely real payment. A worrying answer moves it to the scam check. */
export function answerPurpose(bank: Bank, caseId: string, answer: Answer, worrying: boolean): Outcome {
  const c = bank.cases.find((x) => x.id === caseId);
  if (!c) return no('no_case');
  if (c.lane !== 'lookalike' || c.status !== 'needs_member') return no('wrong_step');
  if (worrying) {
    const moved = change(bank, caseId, { lane: 'scam', answers: [answer] }, 'Member', 'moved_to_scam');
    return { ok: true, bank: setEvent(moved, c.eventId, { hold_lane: 'scam' }) };
  }
  const sendsAt = later(bank.clock[c.memberId], SEND_DELAY_HOURS * HOUR);
  return { ok: true, bank: change(bank, caseId, { status: 'scheduled', answers: [answer], sendsAt }, 'Member', 'scheduled') };
}

export function askForHelp(bank: Bank, caseId: string, how: 'asked_help' | 'waited'): Outcome {
  const c = bank.cases.find((x) => x.id === caseId);
  if (!c) return no('no_case');
  if (c.lane !== 'scam' || c.status !== 'needs_member') return no('wrong_step');
  return { ok: true, bank: change(bank, caseId, { status: 'needs_staff' }, 'Member', how) };
}

/** Only ever called when the member chooses it. */
export function tellContact(bank: Bank, caseId: string): Outcome {
  const c = bank.cases.find((x) => x.id === caseId);
  if (!c || !memberOf(bank, c.memberId).trusted_contact) return no('no_case');
  if (c.contactTold) return no('wrong_step');
  return { ok: true, bank: change(bank, caseId, { contactTold: true }, 'Member', 'told_contact') };
}

export function cancelPayment(bank: Bank, caseId: string, who = 'Member', note?: string): Outcome {
  const c = bank.cases.find((x) => x.id === caseId);
  if (!c) return no('no_case');
  if (c.status === 'released' || c.status === 'cancelled') return no('wrong_step');
  if (who !== 'Member' && (note ?? '').trim().length < MIN_REASON) return no('reason_needed');
  return { ok: true, bank: setEvent(change(bank, caseId, { status: 'cancelled' }, who, 'cancelled', note?.trim()), c.eventId, { status: 'cancelled' }) };
}

/** Skip ahead to the promised time. Only a scheduled payment goes out. */
export function skipToSendTime(bank: Bank, caseId: string): Outcome {
  const c = bank.cases.find((x) => x.id === caseId);
  if (!c) return no('no_case');
  if (c.status !== 'scheduled' || !c.sendsAt) return no('wrong_step');
  if ((eventOf(bank, c.eventId).amount ?? 0) > memberOf(bank, c.memberId).balance) return no('over_balance');
  const moved = { ...bank, clock: { ...bank.clock, [c.memberId]: c.sendsAt } };
  return { ok: true, bank: sendMoney(change(moved, caseId, { status: 'released' }, 'Rules', 'sent_on_time'), c.eventId) };
}

/** Releasing needs a written reason and two different staff members. */
export function approveRelease(bank: Bank, caseId: string, staff: string, reason: string): Outcome {
  const c = bank.cases.find((x) => x.id === caseId);
  if (!c) return no('no_case');
  if (c.status !== 'needs_staff') return no('wrong_step');
  if (reason.trim().length < MIN_REASON) return no('reason_needed');
  if (!c.approvedBy) return { ok: true, bank: change(bank, caseId, { approvedBy: staff }, staff, 'first_approval', reason.trim()) };
  if (c.approvedBy === staff) return no('second_person_needed');
  if ((eventOf(bank, c.eventId).amount ?? 0) > memberOf(bank, c.memberId).balance) return no('over_balance');
  return { ok: true, bank: sendMoney(change(bank, caseId, { status: 'released' }, staff, 'released', reason.trim()), c.eventId) };
}

/** Keep the money where it is. This also withdraws a first approval. */
export function keepHolding(bank: Bank, caseId: string, staff: string, reason: string): Outcome {
  const c = bank.cases.find((x) => x.id === caseId);
  if (!c) return no('no_case');
  if (c.status !== 'needs_staff') return no('wrong_step');
  if (reason.trim().length < MIN_REASON) return no('reason_needed');
  return { ok: true, bank: change(bank, caseId, { approvedBy: undefined }, staff, 'kept', reason.trim()) };
}

export function saveRule(bank: Bank, memberId: string, rule: Pick<OwnRule, 'kind' | 'amount' | 'category'>): Outcome {
  const problem = amountProblem(rule.amount);
  if (problem) return no(problem);
  const own: OwnRule = {
    ...rule,
    rule_id: `RULE-${bank.next}`,
    label: { en: '', es: '' },
    created_at: bank.clock[memberId],
    source: rule.kind === 'hold_new_payees_over' ? 'practice' : 'lookalike',
  };
  return {
    ok: true,
    bank: {
      ...bank,
      next: bank.next + 1,
      members: bank.members.map((m) =>
        m.member_id === memberId
          ? { ...m, own_rules: [...m.own_rules.filter((r) => r.kind !== rule.kind || r.category !== rule.category), own] }
          : m,
      ),
    },
  };
}
