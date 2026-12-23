import { useState } from 'react';
import { useLang } from '../lang';
import { clock, money } from '../lib/format';
import {
  approveRelease, cancelPayment, eventOf, keepHolding, memberOf, STAFF, type AuditWhat, type BankCase, type CaseStatus, type Outcome, type Problem,
} from '../state/bank';
import { Button, inputClass, Note, PageTitle } from '../ui';
import { useProblemText, useReason, type PageProps } from './Try';

export function Staff({ bank, run }: PageProps) {
  const { l } = useLang();
  const [chosen, setChosen] = useState<string | null>(null);
  const waiting = bank.cases.find((c) => c.status === 'needs_staff');
  const item = bank.cases.find((c) => c.id === chosen) ?? waiting ?? bank.cases[0];
  const status = useStatus();
  return (
    <>
      <PageTitle title={l('What staff see', 'Lo que ve el personal')}>
        {l('Payments you paused on the first page arrive here. Sending one takes a written reason and two different people.',
           'Aquí llegan los pagos que pausó en la primera página. Para enviar uno hacen falta un motivo escrito y dos personas distintas.')}
      </PageTitle>
      {!item ? (
        <div className="grid max-w-md gap-4 text-lg leading-relaxed">
          <p>{l('Nothing is waiting. Send a payment with signs of a scam, then choose “Talk to a person”.', 'No hay nada en espera. Envíe un pago con señales de estafa y elija “Hablar con una persona”.')}</p>
          <a href="#/try" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-kelp-700 px-4 font-heading font-bold text-white hover:bg-kelp-800">{l('Go to the first page', 'Ir a la primera página')}</a>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <nav aria-label={l('Paused payments', 'Pagos en pausa')}>
            <ul className="grid gap-2">
              {bank.cases.map((c) => (
                <li key={c.id}>
                  <button type="button" aria-pressed={c.id === item.id} onClick={() => setChosen(c.id)}
                    className={`min-h-12 w-full rounded-xl border-2 px-4 py-2.5 text-left ${c.id === item.id ? 'border-kelp-700 bg-kelp-50' : 'border-slate-400 bg-white hover:bg-kelp-50'}`}>
                    <span className="block font-bold">{memberOf(bank, c.memberId).display_name}, {money(eventOf(bank, c.eventId).amount ?? 0, true)}</span>
                    <span className="block text-sm text-slate-700">{status(c.status)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <CaseView key={item.id} bank={bank} item={item} run={run} />
        </div>
      )}
    </>
  );
}

function useStatus() {
  const { l } = useLang();
  return (s: CaseStatus) => ({
    needs_member: l('Waiting for the member', 'Esperando a la persona'),
    needs_staff: l('Needs a staff check', 'Necesita revisión'),
    scheduled: l('Will send at the stated time', 'Se enviará a la hora indicada'),
    released: l('Sent', 'Enviado'),
    cancelled: l('Cancelled', 'Cancelado'),
  })[s];
}

function CaseView({ bank, item, run }: { bank: PageProps['bank']; item: BankCase; run: PageProps['run'] }) {
  const { l, lang } = useLang();
  const reasonText = useReason();
  const problemText = useProblemText();
  const status = useStatus();
  const [staff, setStaff] = useState<string>(STAFF[0]);
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<Problem | null>(null);
  const member = memberOf(bank, item.memberId);
  const event = eventOf(bank, item.eventId);
  const act = (outcome: Outcome) => {
    const p = run(outcome);
    setProblem(p);
    if (!p) setReason('');
  };
  const did: Record<AuditWhat, string> = {
    paused: l('Paused the payment', 'Pausó el pago'), answered: l('Answered the three questions', 'Respondió las tres preguntas'),
    asked_help: l('Asked to talk to a person', 'Pidió hablar con una persona'), waited: l('Chose to wait 24 hours', 'Eligió esperar 24 horas'),
    told_contact: l('Told the trusted contact', 'Avisó al contacto de confianza'), scheduled: l('Said what it is for', 'Dijo para qué es'),
    moved_to_scam: l('Gave a worrying answer, so it moved to the scam check', 'Dio una respuesta preocupante y pasó a la revisión de estafa'),
    cancelled: l('Cancelled it', 'Lo canceló'), first_approval: l('Gave the first approval', 'Dio la primera aprobación'),
    released: l('Gave the second approval, and it was sent', 'Dio la segunda aprobación y se envió'), kept: l('Kept holding it', 'Lo mantuvo en pausa'),
    sent_on_time: l('Sent it at the stated time', 'Lo envió a la hora indicada'),
  };
  const who = (name: string) => ({ Rules: l('Rules', 'Reglas'), Member: member.display_name })[name] ?? name;
  const asked: Record<string, string> = { phone: l('Someone on the phone', 'Alguien al teléfono'), told: l('Told to send it', 'Le pidieron enviarlo'), rush: l('Hurried or kept secret', 'Prisa o secreto'), purpose: l('What it is for', 'Para qué es') };
  const said: Record<string, string> = { yes: l('Yes', 'Sí'), no: 'No', home: l('Home or car', 'Casa o auto'), bill: l('A bill', 'Una factura'), family: l('Family or friend', 'Familia o amistad'), told: l('Someone told them to', 'Alguien se lo dijo'), invest: l('Investment or prize', 'Inversión o premio') };
  const h3 = 'mb-2 font-heading text-lg font-extrabold';

  return (
    <div className="grid gap-8 xl:grid-cols-2">
      <div className="grid content-start gap-6 text-base leading-relaxed">
        <div>
          <h2 className="font-heading text-2xl font-extrabold leading-tight">{money(event.amount ?? 0, true)} {l('to', 'a')} {event.recipient_name}</h2>
          <p className="mt-1">{member.display_name}, {member.age_band}. {status(item.status)}.</p>
        </div>
        <div><h3 className={h3}>{l('Why it was paused', 'Por qué se pausó')}</h3><ul className="list-disc pl-5">{item.reasons.map((r) => <li key={r.id + r.plainText}>{reasonText(r)}</li>)}</ul></div>
        {item.answers.length > 0 && <div><h3 className={h3}>{l('What the member said', 'Lo que dijo la persona')}</h3><dl>{item.answers.map((a) => <div key={a.question} className="flex justify-between gap-4 border-b border-slate-300 py-1.5"><dt>{asked[a.question]}</dt><dd className="font-bold">{said[a.answer]}</dd></div>)}</dl></div>}
        <div><h3 className={h3}>{l('What to say', 'Qué decir')}</h3>
          <Note>{item.lane === 'takeover'
            ? l('Call the number that was on file before the change, not the new one. Check who they are before talking about the payment.', 'Llame al número registrado antes del cambio, no al nuevo. Confirme quién es antes de hablar del pago.')
            : l('“Your money is still here and you’ve done nothing wrong. Is anyone with you or on another line? How did you first hear from this person?”', '“Su dinero sigue aquí y no ha hecho nada malo. ¿Hay alguien con usted o en otra línea? ¿Cómo le contactó esta persona por primera vez?”')}</Note>
        </div>
        <div><h3 className={h3}>{l('History', 'Historial')}</h3>
          <ol className="grid gap-2">{item.audit.map((a, i) => <li key={i} className="flex gap-3"><span className="w-20 shrink-0 tabular-nums text-slate-700">{clock(a.at, lang)}</span><span className="min-w-0 break-words"><b>{who(a.who)}</b>. {did[a.what]}.{a.note && ` “${a.note}”`}</span></li>)}</ol>
        </div>
      </div>

      {item.status === 'needs_staff' && (
        <form onSubmit={(e) => e.preventDefault()} className="grid content-start gap-4 self-start rounded-2xl border-2 border-navy-900 bg-white p-5">
          <h3 className="font-heading text-lg font-extrabold">{l('Decide', 'Decidir')}</h3>
          <label className="grid gap-1.5 font-bold">{l('You are', 'Usted es')}
            <select value={staff} onChange={(e) => setStaff(e.target.value)} className={`${inputClass} font-normal`}>{STAFF.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
          <label className="grid gap-1.5 font-bold">{l('Reason', 'Motivo')}
            <textarea value={reason} rows={3} maxLength={300} onChange={(e) => setReason(e.target.value)} className={`${inputClass} py-2 font-normal`} />
          </label>
          <div role="alert">{problem && <Note tone="stop">{problemText(problem)}</Note>}</div>
          {item.approvedBy && <p role="status" className="font-bold">{l(`${item.approvedBy} approved. One more person has to agree.`, `${item.approvedBy} aprobó. Falta una persona más.`)}</p>}
          <Button onClick={() => act(cancelPayment(bank, item.id, staff, reason))}>{l('Cancel the payment', 'Cancelar el pago')}</Button>
          <Button look="plain" onClick={() => act(keepHolding(bank, item.id, staff, reason))}>{l('Keep holding', 'Mantener en pausa')}</Button>
          <Button look="danger" onClick={() => act(approveRelease(bank, item.id, staff, reason))}>{item.approvedBy ? l('Approve and send', 'Aprobar y enviar') : l('Approve sending (1 of 2)', 'Aprobar envío (1 de 2)')}</Button>
          <p className="text-sm text-slate-700">{l('This demo has no staff sign-in. A real one would need it.', 'Esta demo no tiene inicio de sesión del personal. Una versión real lo necesitaría.')}</p>
        </form>
      )}
    </div>
  );
}
