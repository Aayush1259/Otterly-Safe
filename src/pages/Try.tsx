import { useState } from 'react';
import { useLang } from '../lang';
import { clock, money } from '../lib/format';
import {
  answerCheck, answerPurpose, askForHelp, cancelPayment, eventOf, eventsOf, memberOf, pay, payeesOf, saveRule,
  skipToSendTime, tellContact, type Bank, type BankCase, type Outcome, type PaymentInput, type Problem,
} from '../state/bank';
import type { Reason } from '../types';
import { Button, Choice, inputClass, Note, OllieSays, PageTitle, StepTitle } from '../ui';
import { STORIES, type Story } from './stories';

export interface PageProps { bank: Bank; run: (outcome: Outcome) => Problem | null; reset: () => void }

export function useProblemText() {
  const { l } = useLang();
  return (p: Problem): string =>
    ({
      not_a_number: l('Enter an amount in numbers, such as 250.', 'Escriba una cantidad en números, por ejemplo 250.'),
      too_small: l('The amount must be more than zero.', 'La cantidad debe ser mayor que cero.'),
      no_payee: l('Enter who you are paying.', 'Escriba a quién va a pagar.'),
      over_balance: l('That is more than the balance.', 'Es más de lo que hay en la cuenta.'),
      reason_needed: l('Write a reason of at least 10 characters.', 'Escriba un motivo de al menos 10 caracteres.'),
      second_person_needed: l('A different staff member has to give the second approval.', 'Otro empleado debe dar la segunda aprobación.'),
      no_case: l('That is not available here.', 'Eso no está disponible aquí.'),
      wrong_step: l('That step is already done or not allowed now.', 'Ese paso ya se hizo o no se permite ahora.'),
    })[p];
}

export const useReason = () => {
  const { lang } = useLang();
  return (r: Reason) => (lang === 'es' && r.plainTextEs) || r.plainText;
};

const shortName = (name: string) => name.replace(' (example)', '');

export function Try({ bank, run, reset }: PageProps) {
  const { l, pick } = useLang();
  const [story, setStory] = useState(STORIES[0]);
  const [eventId, setEventId] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const item = bank.cases.find((c) => c.eventId === eventId);

  const choose = (next: Story) => {
    setStory(next);
    setEventId(null);
    setRound((n) => n + 1);
  };
  const send = (input: PaymentInput): Problem | null => {
    const outcome = pay(bank, input);
    if (outcome.ok) setEventId(outcome.eventId ?? null);
    return run(outcome);
  };

  return (
    <>
      <PageTitle title={l('A pause before the money moves', 'Una pausa antes de que salga el dinero')}>
        {l(
          'Pick a person and send a payment. The same seven rules check every one. Change the name, amount or type and see what happens.',
          'Elija una persona y envíe un pago. Las mismas siete reglas revisan todos. Cambie el nombre, la cantidad o el tipo y vea qué pasa.',
        )}
      </PageTitle>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[18rem_24rem_minmax(0,1fr)] xl:gap-10">
        <section aria-labelledby="stories" className="lg:col-start-1 lg:row-start-1">
          <h2 id="stories" className="mb-3 font-heading text-lg font-extrabold">{l('Choose a situation', 'Elija una situación')}</h2>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {STORIES.map((s) => (
              <li key={s.memberId}>
                <button
                  type="button"
                  aria-pressed={s === story}
                  onClick={() => choose(s)}
                  className={`min-h-12 w-full rounded-xl border-2 px-4 py-2.5 text-left text-base leading-snug ${
                    s === story ? 'border-kelp-700 bg-kelp-700 font-bold text-white' : 'border-slate-400 bg-white hover:bg-kelp-50'
                  }`}
                >
                  {pick(s.title)}
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => { reset(); choose(story); }} className="mt-3 min-h-12 px-1 text-base font-bold text-kelp-700 underline underline-offset-4">
            {l('Start everything again', 'Empezar todo de nuevo')}
          </button>
        </section>

        <section aria-label={l('The member’s phone', 'El teléfono de la persona')} className="order-2 lg:order-none lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="overflow-hidden rounded-2xl border-2 border-navy-900 bg-navy-900 lg:rounded-[2.25rem] lg:border-[10px]">
            <PhoneTop bank={bank} memberId={story.memberId} />
            <div className="grid gap-5 bg-white p-5 lg:min-h-[34rem] lg:content-start">
              {!eventId && <SendForm key={round} bank={bank} story={story} send={send} />}
              {eventId && !item && <Sent bank={bank} eventId={eventId} story={story} again={() => choose(story)} />}
              {item && <CaseSteps key={item.lane + item.status} bank={bank} item={item} run={run} again={() => choose(story)} />}
            </div>
          </div>
        </section>

        <section aria-labelledby="why" className={`${eventId ? 'order-3' : 'order-1'} lg:order-none lg:col-start-1 lg:row-start-2 xl:col-start-3 xl:row-start-1`}>
          <h2 id="why" className="mb-3 font-heading text-lg font-extrabold">
            {eventId ? l('Why the app did that', 'Por qué la app hizo eso') : l('What is happening', 'Qué está pasando')}
          </h2>
          {eventId ? <Why item={item} story={story} /> : (
            <div className="grid gap-3 text-base leading-relaxed">
              <p>{pick(story.before)}</p>
              <p className="font-bold">{pick(story.watch)}</p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function PhoneTop({ bank, memberId }: { bank: Bank; memberId: string }) {
  const { l, lang } = useLang();
  const member = memberOf(bank, memberId);
  return (
    <div className="flex items-end justify-between gap-3 bg-navy-900 px-5 py-4 text-white">
      <div>
        <p className="text-sm">{member.display_name} · {clock(bank.clock[memberId], lang)}</p>
        <p className="font-heading text-lg font-bold">{l('Balance', 'Saldo')}</p>
      </div>
      <p className="font-heading text-2xl font-extrabold tabular-nums" aria-live="polite">{money(member.balance, true)}</p>
    </div>
  );
}

const NEW = 'new';
function SendForm({ bank, story, send }: { bank: Bank; story: Story; send: (input: PaymentInput) => Problem | null }) {
  const { l } = useLang();
  const text = useProblemText();
  const known = payeesOf(bank, story.memberId);
  const start = story.payment.payeeId
    ? known.some((p) => p.id === story.payment.payeeId) ? story.payment.payeeId : NEW
    : (known.find((p) => p.category === story.payment.category) ?? known[0]).id;
  const [payee, setPayee] = useState(start);
  const [name, setName] = useState(story.payment.payeeName);
  const [amount, setAmount] = useState(String(story.payment.amount));
  const [type, setType] = useState<PaymentInput['type']>(story.payment.type);
  const [problem, setProblem] = useState<Problem | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const old = known.find((p) => p.id === payee);
    // A name typed twice is the same payee. One that copies a known payee's name is still new.
    const typed = name.trim().toLowerCase();
    const cleaned = amount.replace(/[$,\s]/g, '');
    setProblem(
      send({
        memberId: story.memberId,
        payeeId: old?.id ?? (typed === story.payment.payeeName.toLowerCase() ? story.payment.payeeId : `TYPED-${typed}`),
        payeeName: old?.name ?? name,
        category: old?.category ?? story.payment.category,
        amount: /^-?\d*\.?\d{0,2}$/.test(cleaned) && cleaned ? Number(cleaned) : NaN,
        type,
      }),
    );
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <StepTitle focus={false}>{l('Send money', 'Enviar dinero')}</StepTitle>
      <label className="grid gap-1.5 text-base font-bold">
        {l('Who to', 'Para quién')}
        <select value={payee} onChange={(e) => setPayee(e.target.value)} className={`${inputClass} font-normal`}>
          <option value={NEW}>{l('Someone new', 'Alguien nuevo')}</option>
          {known.slice(0, 8).map((p) => <option key={p.id} value={p.id}>{shortName(p.name)}</option>)}
        </select>
      </label>
      {payee === NEW && (
        <label className="grid gap-1.5 text-base font-bold">
          {l('Their name', 'Su nombre')}
          <input value={name} maxLength={60} autoComplete="off" onChange={(e) => setName(e.target.value)} className={`${inputClass} font-normal`} />
        </label>
      )}
      <label className="grid gap-1.5 text-base font-bold">
        {l('Amount in dollars', 'Cantidad en dólares')}
        <input value={amount} inputMode="decimal" maxLength={12} autoComplete="off" onChange={(e) => setAmount(e.target.value)} className={`${inputClass} font-normal tabular-nums`} />
      </label>
      <label className="grid gap-1.5 text-base font-bold">
        {l('How', 'Cómo')}
        <select value={type} onChange={(e) => setType(e.target.value as PaymentInput['type'])} className={`${inputClass} font-normal`}>
          <option value="ach">{l('Bank transfer (ACH)', 'Transferencia entre cuentas (ACH)')}</option>
          <option value="p2p">{l('Instant payment', 'Pago instantáneo')}</option>
          <option value="wire">{l('Wire', 'Transferencia bancaria (wire)')}</option>
        </select>
      </label>
      <div role="alert">{problem && <Note tone="stop">{text(problem)}</Note>}</div>
      <Button type="submit">{l('Send', 'Enviar')}</Button>
    </form>
  );
}

function Sent({ bank, eventId, story, again }: { bank: Bank; eventId: string; story: Story; again: () => void }) {
  const { l } = useLang();
  const event = eventOf(bank, eventId);
  return (
    <>
      <StepTitle>{l('Sent', 'Enviado')}</StepTitle>
      <p className="text-base">{money(event.amount ?? 0, true)} {l('to', 'a')} {shortName(event.recipient_name ?? '')}</p>
      {story.memberId === 'ANCHOR-C' && event.recipient_id === story.payment.payeeId && (
        <Note tone="check">
          {l('If you now think this was a scam, call your bank or credit union straight away. It is not your fault, and sooner is better.',
             'Si ahora cree que fue una estafa, llame a su banco o cooperativa de inmediato. No es su culpa, y cuanto antes, mejor.')}
        </Note>
      )}
      <Button look="plain" onClick={again}>{l('Send another', 'Enviar otro')}</Button>
      <Recent bank={bank} memberId={event.member_id} />
    </>
  );
}

function Recent({ bank, memberId }: { bank: Bank; memberId: string }) {
  const { l } = useLang();
  const rows = eventsOf(bank, memberId).filter((e) => e.type === 'payment' && e.payment_type !== 'internal').slice(0, 3);
  const status = { sent: l('Sent', 'Enviado'), held: l('Held', 'En pausa'), cancelled: l('Cancelled', 'Cancelado'), pending: l('Waiting', 'En espera') };
  return (
    <div>
      <h3 className="mb-1 text-base font-bold">{l('Recent payments', 'Pagos recientes')}</h3>
      <ul className="divide-y divide-slate-300">
        {rows.map((e) => (
          <li key={e.event_id} className="flex justify-between gap-3 py-2 text-base">
            <span className="min-w-0 break-words">{shortName(e.recipient_name ?? '')}</span>
            <span className="shrink-0 text-right tabular-nums">{money(e.amount ?? 0, true)} <span className="block text-sm text-slate-700">{status[e.status ?? 'sent']}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface StepProps { bank: Bank; item: BankCase; run: PageProps['run']; again: () => void }

function CaseSteps(props: StepProps) {
  const { item } = props;
  if (item.status === 'cancelled' || item.status === 'released') return <Finished {...props} />;
  if (item.lane === 'takeover') return <Locked {...props} />;
  if (item.status === 'needs_staff') return <WithStaff {...props} />;
  return item.lane === 'scam' ? <ScamCheck {...props} /> : <LookAlike {...props} />;
}

function StillHere({ bank, item }: { bank: Bank; item: BankCase }) {
  const { l } = useLang();
  const amount = money(eventOf(bank, item.eventId).amount ?? 0, true);
  return <Note tone="safe">{l(`Your ${amount} is still in your account.`, `Sus ${amount} siguen en su cuenta.`)}</Note>;
}

type YesNo = 'yes' | 'no';
function ScamCheck({ bank, item, run }: StepProps) {
  const { l } = useLang();
  const questions = [
    { id: 'phone', text: l('Is someone on the phone with you now?', '¿Hay alguien al teléfono con usted ahora?') },
    { id: 'told', text: l('Did someone ask you to send this, or tell you what to say?', '¿Alguien le pidió que enviara esto o le dijo qué decir?') },
    { id: 'rush', text: l('Did they say to hurry, or to keep it secret?', '¿Le dijeron que se diera prisa o que lo mantuviera en secreto?') },
  ];
  const [answers, setAnswers] = useState<Record<string, YesNo>>({});
  const done = item.answers.length > 0 && item.answers[0].question !== 'purpose';
  const anyYes = item.answers.some((a) => a.answer === 'yes');
  const contact = memberOf(bank, item.memberId).trusted_contact;

  if (!done) {
    return (
      <>
        <OllieSays mood="think"><StepTitle>{l('Let’s check this one', 'Revisemos este pago')}</StepTitle></OllieSays>
        <StillHere bank={bank} item={item} />
        {questions.map((q) => (
          <Choice key={q.id} legend={q.text} value={answers[q.id] ?? null} onChange={(v) => setAnswers({ ...answers, [q.id]: v })}
            options={[{ value: 'yes', label: l('Yes', 'Sí') }, { value: 'no', label: 'No' }]} />
        ))}
        <Button disabled={questions.some((q) => !answers[q.id])}
          onClick={() => run(answerCheck(bank, item.id, questions.map((q) => ({ question: q.id, answer: answers[q.id] }))))}>
          {l('Continue', 'Continuar')}
        </Button>
        <Button look="danger" onClick={() => run(cancelPayment(bank, item.id))}>{l('Cancel this payment', 'Cancelar este pago')}</Button>
      </>
    );
  }
  return (
    <>
      <OllieSays mood={anyYes ? 'concerned' : 'think'}>
        <StepTitle>{anyYes ? l('This matches a common scam', 'Esto coincide con una estafa común') : l('A person will look at this too', 'Una persona también lo revisará')}</StepTitle>
      </OllieSays>
      <p className="text-base leading-relaxed">
        {anyYes
          ? l('Hang up. Then call the number on the back of your card. A real bank never asks you to move money to keep it safe.',
              'Cuelgue. Luego llame al número al dorso de su tarjeta. Un banco real nunca le pide mover dinero para protegerlo.')
          : l('Your answers help, but scammers often tell people what to answer. So this payment needs a short call first.',
              'Sus respuestas ayudan, pero los estafadores suelen decir qué responder. Por eso este pago necesita antes una llamada breve.')}
      </p>
      <StillHere bank={bank} item={item} />
      <Button onClick={() => run(cancelPayment(bank, item.id))}>{l('Cancel this payment', 'Cancelar este pago')}</Button>
      <Button look="plain" onClick={() => run(askForHelp(bank, item.id, 'asked_help'))}>{l('Talk to a person', 'Hablar con una persona')}</Button>
      <Button look="plain" onClick={() => run(askForHelp(bank, item.id, 'waited'))}>{l('Wait 24 hours', 'Esperar 24 horas')}</Button>
      {contact && (item.contactTold ? (
        <p role="status" className="text-base font-bold">{l(`${contact.name} has been told.`, `Se avisó a ${contact.name}.`)}</p>
      ) : (
        <div className="border-t border-slate-300 pt-4">
          <p className="mb-2 text-base">
            {l(`Would it help to tell ${contact.name}? Nobody is told unless you choose it.`, `¿Le ayudaría avisar a ${contact.name}? No se avisa a nadie si usted no lo decide.`)}
          </p>
          <Button look="plain" onClick={() => run(tellContact(bank, item.id))}>{l(`Tell ${contact.name}`, `Avisar a ${contact.name}`)}</Button>
        </div>
      ))}
    </>
  );
}

function LookAlike({ bank, item, run }: StepProps) {
  const { l, lang } = useLang();
  const [purpose, setPurpose] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const event = eventOf(bank, item.eventId);

  if (item.status === 'scheduled') {
    const limit = Math.ceil((event.amount ?? 0) / 1000) * 1000;
    return (
      <>
        <OllieSays mood="wave"><StepTitle>{l(`This sends at ${clock(item.sendsAt!, lang)}`, `Se enviará a las ${clock(item.sendsAt!, lang)}`)}</StepTitle></OllieSays>
        <p className="text-base leading-relaxed">
          {l('You don’t need to do anything. Until then you can cancel, or call us to send it sooner.', 'No tiene que hacer nada. Hasta entonces puede cancelarlo o llamarnos para enviarlo antes.')}
        </p>
        <Button onClick={() => run(skipToSendTime(bank, item.id))}>{l('Demo: skip to that time', 'Demo: saltar a esa hora')}</Button>
        <Button look="danger" onClick={() => run(cancelPayment(bank, item.id))}>{l('Cancel this payment', 'Cancelar este pago')}</Button>
        {event.recipient_category === 'contractor' && (saved ? (
          <p role="status" className="text-base font-bold">{l('Saved. Risky-looking payments are still checked.', 'Guardado. Los pagos con señales de riesgo se siguen revisando.')}</p>
        ) : (
          <Button look="plain" onClick={() => setSaved(run(saveRule(bank, item.memberId, { kind: 'allow_category_up_to', category: 'contractor', amount: limit })) === null)}>
            {l(`Next time, don’t pause contractors up to ${money(limit)} a day`, `La próxima vez, no pausar a contratistas hasta ${money(limit)} al día`)}
          </Button>
        ))}
      </>
    );
  }
  const options = [
    { value: 'home', label: l('Work on my home or car', 'Trabajos en mi casa o auto') },
    { value: 'bill', label: l('Rent, school or a bill', 'Alquiler, escuela o una factura') },
    { value: 'family', label: l('Family or a friend', 'Familia o una amistad') },
    { value: 'told', label: l('Someone told me to move my money', 'Alguien me dijo que moviera mi dinero') },
    { value: 'invest', label: l('An investment or a prize', 'Una inversión o un premio') },
  ];
  return (
    <>
      <OllieSays mood="wave"><StepTitle>{l('One quick question', 'Una pregunta rápida')}</StepTitle></OllieSays>
      <p className="text-base leading-relaxed">{l('This is bigger or newer than your usual payments.', 'Este pago es mayor o más nuevo que los habituales.')}</p>
      <Choice legend={l('What is it for?', '¿Para qué es?')} value={purpose} onChange={setPurpose} options={options} />
      <Button disabled={!purpose}
        onClick={() => run(answerPurpose(bank, item.id, { question: 'purpose', answer: purpose! }, purpose === 'told' || purpose === 'invest'))}>
        {l('Continue', 'Continuar')}
      </Button>
      <Button look="danger" onClick={() => run(cancelPayment(bank, item.id))}>{l('Cancel this payment', 'Cancelar este pago')}</Button>
    </>
  );
}

function Locked({ bank, item }: StepProps) {
  const { l } = useLang();
  return (
    <>
      <OllieSays mood="concerned"><StepTitle>{l('Payments to new people are locked', 'Los pagos a personas nuevas están bloqueados')}</StepTitle></OllieSays>
      <p className="text-base leading-relaxed">
        {l('This account’s sign-in details changed very recently. We sent a message to the phone number and email that were on file before the change.',
           'Los datos de acceso de esta cuenta cambiaron hace muy poco. Enviamos un mensaje al teléfono y al correo registrados antes del cambio.')}
      </p>
      <StillHere bank={bank} item={item} />
      <Note tone="stop">{l('This can’t be undone here, because the person holding this phone may not be the owner. Call the number on your card or visit a branch with ID.',
        'No se puede desbloquear aquí, porque quien tiene este teléfono quizá no sea su dueño. Llame al número de su tarjeta o visite una sucursal con identificación.')}</Note>
      <a href="#/staff" className="inline-flex min-h-12 items-center text-base font-bold text-kelp-700 underline underline-offset-4">{l('See what staff see', 'Ver lo que ve el personal')}</a>
    </>
  );
}

function WithStaff({ bank, item, run }: StepProps) {
  const { l } = useLang();
  return (
    <>
      <OllieSays mood="wave"><StepTitle>{l('We’ll take it from here', 'Ahora nos encargamos nosotros')}</StepTitle></OllieSays>
      <StillHere bank={bank} item={item} />
      <p className="text-base leading-relaxed">
        {l('A staff member will check with you before anything is sent. If someone calls you about this, hang up and call the number on your card.',
           'Un empleado lo revisará con usted antes de enviar nada. Si alguien le llama por esto, cuelgue y llame al número de su tarjeta.')}
      </p>
      <a href="#/staff" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-kelp-700 px-4 font-heading font-bold text-white hover:bg-kelp-800">{l('Open the staff page', 'Abrir la página del personal')}</a>
      <Button look="danger" onClick={() => run(cancelPayment(bank, item.id))}>{l('Cancel this payment', 'Cancelar este pago')}</Button>
    </>
  );
}

function Finished({ bank, item, again }: StepProps) {
  const { l } = useLang();
  const amount = money(eventOf(bank, item.eventId).amount ?? 0, true);
  const stopped = item.status === 'cancelled';
  return (
    <>
      <OllieSays mood="cheer"><StepTitle>{stopped ? l('Cancelled. Nothing left your account.', 'Cancelado. No salió nada de su cuenta.') : l(`${amount} was sent`, `Se enviaron ${amount}`)}</StepTitle></OllieSays>
      <Button look="plain" onClick={again}>{l('Send another', 'Enviar otro')}</Button>
      <Recent bank={bank} memberId={item.memberId} />
    </>
  );
}

function Why({ item, story }: { item?: BankCase; story: Story }) {
  const { l } = useLang();
  const reason = useReason();
  if (!item) {
    return (
      <div className="grid gap-3 text-base leading-relaxed">
        <p>{l('No rule had a reason to pause it, so it went straight through.', 'Ninguna regla tenía motivo para pausarlo, así que se envió directamente.')}</p>
        {story.memberId === 'ANCHOR-C' && (
          <Note tone="check">{l('This is a known gap. A slow scam that looks like a regular bill can’t be seen from account data alone. That is why the Practice page matters.',
            'Es un fallo conocido. Una estafa lenta que parece una factura habitual no se ve solo con los datos de la cuenta. Por eso importa la página Practicar.')}</Note>
        )}
      </div>
    );
  }
  const lane = {
    scam: l('Signs of a scam. No answer in the app can release this payment.', 'Señales de estafa. Ninguna respuesta en la app puede liberar este pago.'),
    takeover: l('Signs that someone else is using the account.', 'Señales de que otra persona usa la cuenta.'),
    lookalike: l('Unusual, but probably fine. One question, then a clear send time.', 'Poco habitual, pero probablemente correcto. Una pregunta y luego una hora clara de envío.'),
    normal: '',
  }[item.lane];
  return (
    <div className="grid gap-3 text-base leading-relaxed">
      <p className="font-bold">{lane}</p>
      <ul className="divide-y divide-otter-400 border-y border-otter-400">
        {item.reasons.map((r) => (
          <li key={r.id + r.plainText} className="flex gap-3 py-2.5"><span className="w-10 shrink-0 font-heading font-extrabold text-otter-700">{r.id === 'OWN' ? l('Own', 'Suya') : r.id}</span>{reason(r)}</li>
        ))}
      </ul>
      <p className="text-slate-700">{l('These are fixed rules, not an AI score, so every pause has a reason you can read.', 'Son reglas fijas, no una puntuación de IA, así que cada pausa tiene un motivo que se puede leer.')}</p>
    </div>
  );
}
