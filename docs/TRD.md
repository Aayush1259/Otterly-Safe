# Otterly Safe: technical design

Updated December 26, 2026. The goals are in [PRD.md](./PRD.md).

## Parts

```text
src/rules/config.ts   every limit, in one place
src/rules/engine.ts   seven rules: a payment and its history go in, a result and reasons come out
src/state/bank.ts     the made-up bank: every payment, hold and approval goes through here
src/pages             what people see
```

It is a page with no server. Nothing leaves the browser.

## How a payment is judged

1. Each of the seven rules looks at the payment, the person and what they paid before.
2. The rules that fired decide one of four results: normal, unusual, signs of a scam, or account taken over.
3. A person's own rule can add a pause. It can never remove a scam or takeover hold.

## Decisions and why

| Decision | Why | What it costs |
|---|---|---|
| Fixed rules, not a trained model | Every pause can be explained, and there are no real scams to learn from | Rules can be studied and avoided |
| No "send anyway" for scam signs | That button is what the scammer asks for | A wrong hold needs two staff members |
| Payments to a payee first paid in the last 30 days are added up | Otherwise $249 at a time is never seen | More questions for someone who often pays a new person |
| A payment that was questioned and then sent is not counted again | The person already answered | Someone who is coached can start a new count |
| No server, Redis or webhooks | A demo without real accounts does not need them | It cannot protect anyone yet |

## The search for a way around it

`src/rules/patient.test.ts` plays a patient scammer. It sends $1, waits, and then sends the same amount again and again. It tries 2,835 plans (how long to wait, how much, how often, which kind of payment) and keeps the one that takes the most before any pause.

| | Best plan found | Taken in 30 days |
|---|---|---|
| Before | Wait 8 days, then $249 three times a day | $14,194 |
| Now | Stay just under three usual payments in total | $2,399 |

It covers one payee and one member. With several payees, or after 30 days, more can be taken.

## If it became a real product

The bank would call it with a webhook when a payment starts. The staff page would need sign-in, and decisions would need a database and a record that nobody can change.

## Run the checks

```bash
npm test
npm run build
```
