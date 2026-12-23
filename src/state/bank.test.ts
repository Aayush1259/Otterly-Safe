import { describe, expect, it } from 'vitest';
import {
  answerCheck, answerPurpose, approveRelease, askForHelp, cancelPayment, eventOf, keepHolding, memberOf, newBank, pay,
  saveRule, skipToSendTime, STAFF, tellContact, type Bank, type Outcome, type PaymentInput,
} from './bank';

const good = (o: Outcome): Bank => {
  if (!o.ok) throw new Error(o.problem);
  return o.bank;
};
const problem = (o: Outcome) => (o.ok ? null : o.problem);
const scam: PaymentInput = { memberId: 'ANCHOR-A', payeeId: 'NEW-1', payeeName: 'Secure Reserve', category: 'other', amount: 9800, type: 'wire' };
const roof: PaymentInput = { memberId: 'L2001', payeeId: 'NEW-2', payeeName: 'Ridgeline Roofing', category: 'contractor', amount: 5000, type: 'ach' };
const why = 'Called the number on file and checked.';

describe('payments', () => {
  it('holds a payment with scam signs and leaves the money alone', () => {
    const bank = good(pay(newBank(), scam));
    expect(bank.cases[0]).toMatchObject({ lane: 'scam', status: 'needs_member' });
    expect(memberOf(bank, 'ANCHOR-A').balance).toBe(14200);
  });

  it('refuses bad amounts, a missing name and more than the balance', () => {
    const b = newBank();
    expect(problem(pay(b, { ...scam, amount: NaN }))).toBe('not_a_number');
    expect(problem(pay(b, { ...scam, amount: -5 }))).toBe('too_small');
    expect(problem(pay(b, { ...scam, payeeName: '  ' }))).toBe('no_payee');
    expect(problem(pay(b, { ...scam, amount: 14201 }))).toBe('over_balance');
  });

  it('sends a normal payment at once and takes it off the balance', () => {
    const bank = good(pay(newBank(), { ...scam, amount: 40 }));
    expect(bank.cases).toHaveLength(0);
    expect(memberOf(bank, 'ANCHOR-A').balance).toBe(14160);
  });

  it('cannot be fooled by a $1 test payment in the app', () => {
    const bank = good(pay(good(pay(newBank(), { ...scam, amount: 1 })), scam));
    expect(bank.cases[0].lane).toBe('scam');
  });
});

describe('what the member can do', () => {
  it('no answer releases a payment with scam signs', () => {
    let bank = good(answerCheck(good(pay(newBank(), scam)), 'CASE-1', [{ question: 'phone', answer: 'no' }]));
    expect(bank.cases[0].status).toBe('needs_member');
    expect(problem(skipToSendTime(bank, 'CASE-1'))).toBe('wrong_step');
    bank = good(askForHelp(bank, 'CASE-1', 'waited'));
    expect(eventOf(bank, 'PAY-1').status).toBe('held');
  });

  it('tells the trusted contact only when asked, and once', () => {
    const bank = good(pay(newBank(), scam));
    expect(bank.cases[0].contactTold).toBe(false);
    const told = good(tellContact(bank, 'CASE-1'));
    expect(told.cases[0].contactTold).toBe(true);
    expect(problem(tellContact(told, 'CASE-1'))).toBe('wrong_step');
  });

  it('an unusual but explained payment goes out at the promised time', () => {
    let bank = good(pay(newBank(), roof));
    expect(bank.cases[0].lane).toBe('lookalike');
    bank = good(answerPurpose(bank, 'CASE-1', { question: 'purpose', answer: 'home' }, false));
    expect(memberOf(bank, 'L2001').balance).toBe(18500);
    bank = good(skipToSendTime(bank, 'CASE-1'));
    expect(memberOf(bank, 'L2001').balance).toBe(13500);
    expect(problem(skipToSendTime(bank, 'CASE-1'))).toBe('wrong_step');
  });

  it('a worrying answer moves it to the scam check', () => {
    const bank = good(answerPurpose(good(pay(newBank(), roof)), 'CASE-1', { question: 'purpose', answer: 'told' }, true));
    expect(bank.cases[0]).toMatchObject({ lane: 'scam', status: 'needs_member' });
  });

  it('nothing can be cleared from the app in a takeover', () => {
    const bank = good(pay(newBank(), { ...scam, memberId: 'ANCHOR-B', amount: 4000, type: 'p2p' }));
    expect(bank.cases[0]).toMatchObject({ lane: 'takeover', status: 'needs_staff' });
    expect(problem(answerCheck(bank, 'CASE-1', []))).toBe('wrong_step');
  });

  it("a member's own rules work, and never switch off the scam check", () => {
    let bank = good(saveRule(newBank(), 'ANCHOR-A', { kind: 'hold_new_payees_over', amount: 100 }));
    expect(good(pay(bank, { ...scam, amount: 150 })).cases).toHaveLength(1);
    bank = good(saveRule(newBank(), 'ANCHOR-A', { kind: 'allow_category_up_to', category: 'other', amount: 14000 }));
    expect(good(pay(bank, scam)).cases[0].lane).toBe('scam');
  });

  it('a contractor rule covers one day of payments, not each one', () => {
    const bank = good(saveRule(newBank(), 'L2001', { kind: 'allow_category_up_to', category: 'contractor', amount: 5000 }));
    const once = good(pay(bank, roof));
    expect(once.cases).toHaveLength(0);
    expect(good(pay(once, { ...roof, amount: 800 })).cases).toHaveLength(1);
  });
});

describe('what staff can do', () => {
  const waiting = () => good(askForHelp(good(pay(newBank(), scam)), 'CASE-1', 'asked_help'));

  it('needs a reason and two different people to release', () => {
    expect(problem(approveRelease(waiting(), 'CASE-1', STAFF[0], 'ok'))).toBe('reason_needed');
    const once = good(approveRelease(waiting(), 'CASE-1', STAFF[0], why));
    expect(memberOf(once, 'ANCHOR-A').balance).toBe(14200);
    expect(problem(approveRelease(once, 'CASE-1', STAFF[0], why))).toBe('second_person_needed');
    const twice = good(approveRelease(once, 'CASE-1', STAFF[1], why));
    expect(twice.cases[0].status).toBe('released');
    expect(memberOf(twice, 'ANCHOR-A').balance).toBe(4400);
    expect(problem(approveRelease(twice, 'CASE-1', STAFF[1], why))).toBe('wrong_step');
  });

  it('keep holding withdraws the first approval', () => {
    const once = good(approveRelease(waiting(), 'CASE-1', STAFF[0], why));
    const kept = good(keepHolding(once, 'CASE-1', STAFF[1], why));
    expect(good(approveRelease(kept, 'CASE-1', STAFF[1], why)).cases[0].status).toBe('needs_staff');
  });

  it('writes every step down', () => {
    const done = good(cancelPayment(waiting(), 'CASE-1', STAFF[0], why));
    expect(done.cases[0].audit.map((a) => a.what)).toEqual(['paused', 'asked_help', 'cancelled']);
    expect(eventOf(done, 'PAY-1').status).toBe('cancelled');
  });

  it('cannot act before the member has finished', () => {
    expect(problem(approveRelease(good(pay(newBank(), scam)), 'CASE-1', STAFF[0], why))).toBe('wrong_step');
  });
});
