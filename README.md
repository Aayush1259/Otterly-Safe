# Otterly Safe

A student prototype that checks a payment for signs of a scam **before the money moves**. I took part in HuskyHack 2026 with a team. I built this prototype and improved it afterwards.

**Try it:** https://otterly-safe.vercel.app

Every person, payment and message is made up. It is not connected to any bank and moves no money.

## The idea

Many scams work by getting someone to send the money themselves, often while a caller tells them what to press. A warning with a "send anyway" button is easy to click past.

Otterly Safe sorts each payment into one of four results:

| Result | What happens |
|---|---|
| Normal | Sent at once |
| Unusual | One question, then sent 4 hours later. It can be cancelled until then |
| Signs of a scam | Held. No answer in the app releases it. Two staff members must agree |
| Account taken over | Locked. The app can't clear it, because a thief may be holding the phone |

## What you can do

- **Try it:** six situations. Change the name, amount or type, and see which rules fired
- **Practice:** eight messages and one phone call, some real and some scams
- **How it works:** move the limits and see what a stricter or looser rule gets wrong
- **Staff:** decide on held payments, with a written reason and a history of every step

Everything works in English and Spanish, with a keyboard, and on small phones.

## The rules

Seven fixed rules in [`src/rules/engine.ts`](src/rules/engine.ts). There is no AI, so every pause has a reason you can read.

| Rule | Looks for |
|---|---|
| R1 | A new payee, or one first paid less than 7 days ago |
| R2 | At least 3 times the usual payment. Payments to someone first paid in the last 30 days are added together |
| R3 | At least half of the balance |
| R4 | A wire or instant payment, which is hard to undo |
| R5 | Password, phone or email changed in the last 72 hours |
| R6 | A large new deposit, then money to someone new |
| R7 | Trying again after a hold |

## Words used here

| Word | What it means |
| --- | --- |
| Payee | The person or business being paid |
| Wire | A bank transfer that is very hard to get back once sent |
| Instant payment | A payment that arrives in seconds, such as Zelle |
| Hold | The payment waits, and no money leaves yet |
| Prototype | A working model of an idea, not a finished product |

## Ways around the first version

After the hackathon I tried to beat my own rules. These worked, and each one now has a test in [`holes.test.ts`](src/rules/holes.test.ts):

- Send $1 first, so the payee no longer counts as new
- Split a large payment into many small ones
- After a hold, pay a different new person
- Type a negative or empty amount
- Be patient: send $1, wait 8 days, then send $249 three times a day

For the last one, a test tries 2,835 plans against one made-up member with $14,200 and keeps the best. At first the best plan took **$14,194 in 30 days without one question**. Now it takes $2,399. See [`patient.test.ts`](src/rules/patient.test.ts).

## Results and limits

On the ten made-up people, the rules get 8 right. They miss one slow investment scam that looks like a regular bill, and hold one real car payment. Ten made-up people can't show how it would do with real ones.

- A scammer can still take $2,399 from that member without a question, and more by using several payees or by waiting longer than 30 days
- Adding payments up also means more questions for real people who pay someone new several times in a month. How many is not known
- No bank, bank customer or older adult has tested it
- The staff page has no sign-in. A real one would need it
- The Spanish text has not been checked by a native speaker

## Run it

```bash
npm install
npm run dev
npm test
npm run build
```

React, TypeScript, Vite and Tailwind CSS.

```
src/rules    the seven rules and their tests
src/state    the demo bank: every payment, hold and approval goes through here
src/pages    the four pages
src/data     made-up people, payments and messages
docs         what it should do, how it works, and the hackathon plans
```
