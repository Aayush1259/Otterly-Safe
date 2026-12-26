import { expect, it } from 'vitest';
import type { BankEvent, Member, PaymentType } from '../types';
import { DEFAULT_CONFIG, type RulesConfig } from './config';
import { evaluatePayment } from './engine';

// A patient scammer: a $1 first payment, a wait, then the same amount again and again.
// The search tries every plan below and keeps the one that takes the most in 30 days before the
// first pause of any kind. Usual payment $800, balance $14,200.
const START = Date.parse('2026-10-01T10:00:00-07:00');
const DAY = 86_400_000;
const member: Member = {
  member_id: 'M', display_name: 'Test', age_band: '65+', usual_payment: 800, balance: 14200,
  trusted_contact: null, own_rules: [], practice_history: [], role: 'anchor',
};

function taken(plan: { wait: number; amount: number; perDay: number; every: number; rail: PaymentType }, cfg: RulesConfig) {
  let balance = member.balance;
  let stolen = 0;
  const history: BankEvent[] = [];
  const send = (time: number, amount: number, first: boolean) => {
    const payment: BankEvent = {
      event_id: `P${history.length}`, member_id: 'M', timestamp: new Date(time).toISOString(), type: 'payment', amount,
      channel: 'mobile', payment_type: plan.rail, recipient_id: 'SCAM', new_recipient: first, status: 'sent',
      hold_count: 0, balance_before: balance,
    };
    if (amount > balance || evaluatePayment(payment, { ...member, balance }, history, cfg).paused) return false;
    history.push(payment);
    balance -= amount;
    stolen += amount;
    return true;
  };
  if (!send(START, 1, true)) return 0;
  for (let day = plan.wait; day < 30; day += plan.every)
    for (let i = 1; i <= plan.perDay; i++) if (!send(START + day * DAY + i * 60_000, plan.amount, false)) return stolen;
  return stolen;
}

function worst(cfg: RulesConfig) {
  let best = { stolen: 0, plan: '' };
  for (const wait of [0, 1, 3, 6, 8, 14, 21])
    for (const amount of [100, 249, 400, 799, 1199, 1599, 2399, 3500, 7000])
      for (const perDay of [1, 2, 3, 5, 10])
        for (const every of [1, 2, 7])
          for (const rail of ['p2p', 'ach', 'wire'] as const) {
            const stolen = taken({ wait, amount, perDay, every, rail }, cfg);
            if (stolen > best.stolen) best = { stolen, plan: `wait ${wait}, ${perDay} x $${amount} every ${every} days, ${rail}` };
          }
  return best;
}

it('limits what a patient scammer can take', () => {
  // Without adding payments up, $249 three times a day after 8 days emptied the account.
  expect(worst({ ...DEFAULT_CONFIG, recentPayeeDays: 0 }).stolen).toBe(14194);
  expect(worst(DEFAULT_CONFIG).stolen).toBe(2399);
});

it('does not question a new babysitter paid $120 a week', () => {
  expect(taken({ wait: 7, amount: 120, perDay: 1, every: 7, rail: 'p2p' }, DEFAULT_CONFIG)).toBe(1 + 4 * 120);
});
