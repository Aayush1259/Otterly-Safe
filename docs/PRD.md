# Otterly Safe: product requirements

Updated December 26, 2026. Student prototype with made-up people. The plans from the hackathon weekend are in [hackathon](./hackathon).

## The problem

Many scams end with the real person pressing Send, often while a caller tells them what to press. A warning with a "send anyway" button is easy to click past.

## Who it is for

| Person | What they need |
|---|---|
| Someone being pushed by a scammer | The money stays put, and no button in the app lets it go |
| Someone whose account was stolen | The thief holding the phone cannot unlock the payment |
| Someone paying a real bill | A short question at most, and a clear time when it will be sent |
| Bank staff | The reasons in plain words, and a record of every decision |

## Rules it must follow

1. Every pause has a reason the person can read.
2. A payment with scam signs is released only by two different staff members, with a written reason.
3. Everyday payments are not questioned.
4. It uses only what the bank already knows: payments, balance and recent account changes.
5. It works in English and Spanish, with a keyboard, and on a small phone.

## How we know it works

| Question | Result |
|---|---|
| Ten made-up people | 8 right. One slow scam is missed and one real car payment is held |
| Most a patient scammer can take from one made-up member in 30 days without a question | $2,399 of $14,200. It was $14,194 |
| Four ways around the first version, found in a review | All closed, each with a test |

## What we do not know

- How it would do with real payments. Nobody outside the project has tested it.
- How often it would question real people. Each new check against scams adds some of that cost.
- Whether the Spanish reads naturally. No native speaker has checked it.

## Next

1. Show the held-payment screen to 5 people over 60 and write down what they do.
2. Ask a native speaker to read the Spanish.
3. Measure both kinds of mistakes on a public set of labelled payments, if a suitable one exists.
