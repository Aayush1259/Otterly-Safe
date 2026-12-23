import { describe, expect, it } from 'vitest';
import seed from '../data/seed.json';
import type { BankEvent, Lane, Member } from '../types';
import { evaluateMember, evaluatePayment } from './engine';

// Ways around the first version of the rules, found in a review in December 2026.
const member: Member = {
  member_id: 'M', display_name: 'Test', age_band: '35–44', usual_payment: 800, balance: 14200,
  trusted_contact: null, own_rules: [], practice_history: [], role: 'lookalike',
};
const at = (minutes: number) => new Date(Date.parse('2026-10-18T10:00:00-07:00') + minutes * 60_000).toISOString();
let n = 0;
const pay = (minutes: number, amount: number, more: Partial<BankEvent> = {}): BankEvent => ({
  event_id: `P${n++}`, member_id: 'M', timestamp: at(minutes), type: 'payment', amount, channel: 'mobile',
  payment_type: 'wire', recipient_id: 'NEW', new_recipient: false, status: 'sent', hold_count: 0, balance_before: 14200, ...more,
});
const reset: BankEvent = { ...pay(-60, 1), type: 'password_reset', amount: null, payment_type: null, recipient_id: null, status: null };

describe('ways around the rules', () => {
  it('a $1 test payment does not make a payee trusted', () => {
    const first = pay(0, 1, { new_recipient: true });
    expect(evaluatePayment(pay(5, 9800), member, [first]).lane).toBe('scam');
    // Also for someone whose usual payments are large.
    expect(evaluatePayment(pay(5, 9800), { ...member, usual_payment: 3500 }, [first]).lane).toBe('scam');
  });

  it('a $1 test payment does not hide a takeover', () => {
    const first = pay(0, 1, { new_recipient: true });
    expect(evaluatePayment(pay(5, 4000), member, [reset, first]).lane).toBe('takeover');
  });

  it('small payments to new payees are added together', () => {
    const history: BankEvent[] = [];
    const lanes: Lane[] = [];
    for (let i = 0; i < 12; i++) {
      const p = pay(i, 240, { payment_type: 'p2p', recipient_id: `N${i % 3}`, new_recipient: i < 3 });
      lanes.push(evaluatePayment(p, member, history).lane);
      history.push(p);
    }
    expect(lanes[0]).toBe('normal');
    expect(lanes[1]).toBe('lookalike');
    expect(lanes[11]).toBe('scam');
  });

  it('a different new payee after a risky hold is still watched', () => {
    const held = pay(0, 9800, { new_recipient: true, status: 'cancelled', hold_lane: 'scam' });
    const next = pay(30, 240, { recipient_id: 'OTHER', new_recipient: true, payment_type: 'p2p' });
    expect(evaluatePayment(next, member, [held]).lane).toBe('scam');
    expect(evaluatePayment({ ...next, timestamp: at(73 * 60) }, member, [held]).lane).toBe('normal');
  });

  it('a payment that staff released does not count against the next one', () => {
    const released = pay(-20 * 24 * 60, 900, { new_recipient: true, hold_count: 1 });
    expect(evaluatePayment(pay(0, 900), member, [released]).lane).toBe('normal');
  });

  it('a small payment to a new friend after payday is left alone', () => {
    const payday = { ...pay(-60, 2400), type: 'deposit' as const, recipient_id: 'NEW-JOB', payment_type: null };
    const gift = (amount: number) => pay(0, amount, { new_recipient: true, payment_type: 'p2p' });
    expect(evaluatePayment(gift(25), member, [payday]).lane).toBe('normal');
    expect(evaluatePayment(gift(1900), member, [payday]).lane).toBe('scam');
  });

  it('refuses amounts that are not real payments', () => {
    for (const bad of [0, -50, NaN, Infinity, null]) {
      expect(() => evaluatePayment(pay(0, bad as number), member, [])).toThrow(RangeError);
    }
  });
});

describe('the ten made-up members', () => {
  it('gets 8 of 10 right, and the two known mistakes stay visible', () => {
    const wrong = seed.member_key
      .filter(({ member_id, expected }) => {
        const m = seed.members.find((x) => x.member_id === member_id) as unknown as Member;
        const { lane } = evaluateMember(m, seed.events as unknown as BankEvent[]).result;
        return expected === 'legit' ? lane === 'scam' || lane === 'takeover' : lane !== expected;
      })
      .map((k) => k.member_id);
    expect(wrong).toEqual(['ANCHOR-C', 'L2004']); // one slow scam missed, one real car payment held
  });
});
