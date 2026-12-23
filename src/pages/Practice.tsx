import { useState } from 'react';
import cardsRaw from '../data/cards.json';
import { CALL } from '../data/call';
import { useLang } from '../lang';
import { memberOf, saveRule } from '../state/bank';
import type { Card, Localized } from '../types';
import { Button, Choice, Note, OllieSays, PageTitle, StepTitle } from '../ui';
import type { PageProps } from './Try';

const cards = cardsRaw as unknown as Card[];
/** Real and fake messages mixed, in a fixed order so everyone sees the same practice. */
const ORDER = ['c-fraud-text', 'c-direct-deposit', 'c-job-check', 'c-rental', 'c-branch-reminder', 'c-gov-giftcards', 'c-card-shipped', 'c-grandchild'];
const deck = ORDER.map((id) => cards.find((c) => c.card_id === id)!);

export function Practice({ bank, run }: PageProps) {
  const { l } = useLang();
  const [mode, setMode] = useState<'cards' | 'call'>('cards');
  const tab = (id: typeof mode, label: string) => (
    <button type="button" aria-pressed={mode === id} onClick={() => setMode(id)}
      className={`min-h-12 rounded-xl border-2 px-5 font-heading font-bold ${mode === id ? 'border-kelp-700 bg-kelp-700 text-white' : 'border-slate-400 bg-white hover:bg-kelp-50'}`}>
      {label}
    </button>
  );
  return (
    <>
      <PageTitle title={l('Practice before it’s real', 'Practique antes de que sea real')}>
        {l('Eight messages and one phone call. Some are real and some are scams. Nothing you choose here is saved or sent.',
           'Ocho mensajes y una llamada. Algunos son reales y otros son estafas. Nada de lo que elija se guarda ni se envía.')}
      </PageTitle>
      <div className="mb-6 flex flex-wrap gap-2">{tab('cards', l('Messages', 'Mensajes'))}{tab('call', l('Phone call', 'Llamada'))}</div>
      {mode === 'cards' ? <Cards bank={bank} run={run} /> : <Call />}
    </>
  );
}

/** Marks the exact words that give the message away, once it has been answered. */
function Marked({ text, phrases }: { text: string; phrases: string[] }) {
  const found = phrases.filter((p) => text.includes(p));
  if (!found.length) return <>{text}</>;
  const escape = (p: string) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return <>{text.split(new RegExp(`(${found.map(escape).join('|')})`)).map((part, i) => found.includes(part) ? <mark key={i} className="rounded bg-check-200 px-0.5 font-bold text-navy-900">{part}</mark> : part)}</>;
}

function Cards({ bank, run }: Pick<PageProps, 'bank' | 'run'>) {
  const { l, pick } = useLang();
  const [answers, setAnswers] = useState<('scam' | 'real')[]>([]);
  const [open, setOpen] = useState(0);
  const card = deck[open];
  const right = answers.filter((a, i) => (a === 'scam') === deck[i].is_scam).length;

  if (open === deck.length) return <Result bank={bank} run={run} right={right} missed={deck.filter((c, i) => c.is_scam && answers[i] === 'real')} again={() => { setAnswers([]); setOpen(0); }} />;
  const answer = answers[open];
  const correct = answer && (answer === 'scam') === card.is_scam;
  const reply = (a: 'scam' | 'real') => setAnswers([...answers, a]);

  return (
    <div className="grid max-w-4xl gap-6 md:grid-cols-2">
      <div className="grid content-start gap-4">
        <StepTitle key={open} focus={open > 0}>{l(`Message ${open + 1} of ${deck.length}`, `Mensaje ${open + 1} de ${deck.length}`)}</StepTitle>
        <div className="rounded-2xl border-2 border-navy-900 bg-white p-5">
          <p className="mb-2 text-sm font-bold text-slate-700">{pick(card.sender)}</p>
          <p className="text-lg leading-relaxed"><Marked text={pick(card.content)} phrases={answer ? card.clues.map((c) => pick(c.phrase)) : []} /></p>
        </div>
      </div>
      <div className="grid content-start gap-4" aria-live="polite">
        {!answer ? (
          <>
            <p className="text-lg font-bold">{l('Is this a scam, or is it real?', '¿Es una estafa o es real?')}</p>
            <Button onClick={() => reply('scam')} look="plain">{l('Scam', 'Estafa')}</Button>
            <Button onClick={() => reply('real')} look="plain">{l('Real', 'Real')}</Button>
          </>
        ) : (
          <>
            <OllieSays mood={correct ? 'cheer' : 'think'}>
              <p className="font-heading text-xl font-extrabold">
                {correct ? l('That’s right.', 'Correcto.') : l('Not this time.', 'Esta vez no.')} {card.is_scam ? l('It’s a scam.', 'Es una estafa.') : l('It’s real.', 'Es real.')}
              </p>
            </OllieSays>
            <dl className="grid gap-3 text-base leading-relaxed">
              {card.clues.map((c) => <div key={c.phrase.en}><dt className="font-bold">“{pick(c.phrase)}”</dt><dd>{pick(c.why)}</dd></div>)}
            </dl>
            <Button onClick={() => setOpen(open + 1)}>{open + 1 === deck.length ? l('See how you did', 'Ver resultado') : l('Next message', 'Siguiente mensaje')}</Button>
          </>
        )}
      </div>
    </div>
  );
}

function Result({ bank, run, right, missed, again }: Pick<PageProps, 'bank' | 'run'> & { right: number; missed: Card[]; again: () => void }) {
  const { l, pick } = useLang();
  const [limit, setLimit] = useState<'500' | '1000'>('1000');
  const own = memberOf(bank, 'ANCHOR-A').own_rules.find((r) => r.kind === 'hold_new_payees_over');
  return (
    <div className="grid max-w-xl gap-5">
      <StepTitle>{l(`${right} of ${deck.length} right`, `${right} de ${deck.length} correctas`)}</StepTitle>
      {missed.length > 0 && (
        <div className="text-base leading-relaxed">
          <p className="font-bold">{l('Scams you marked as real:', 'Estafas que marcó como reales:')}</p>
          <ul className="list-disc pl-5">{missed.map((c) => <li key={c.card_id}>{pick(c.sender)}</li>)}</ul>
        </div>
      )}
      <Choice legend={l('Set a rule for yourself while you are calm. Pause anyone new over:', 'Cree una regla ahora que está en calma. Pausar a personas nuevas de más de:')}
        value={limit} onChange={setLimit} options={[{ value: '500', label: '$500' }, { value: '1000', label: '$1,000' }]} />
      <Button onClick={() => run(saveRule(bank, 'ANCHOR-A', { kind: 'hold_new_payees_over', amount: Number(limit) }))}>{l('Save the rule', 'Guardar la regla')}</Button>
      <div role="status">{own && <Note tone="safe">{l(`Saved for Eleanor: over $${own.amount.toLocaleString('en-US')}. Try it on the first page.`, `Guardada para Eleanor: más de $${own.amount.toLocaleString('en-US')}. Pruébela en la primera página.`)}</Note>}</div>
      <Button look="plain" onClick={again}>{l('Practice again', 'Practicar otra vez')}</Button>
    </div>
  );
}

function Call() {
  const { l, pick } = useLang();
  const say = (text: Localized) => pick(text);
  const [turn, setTurn] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [first, setFirst] = useState<boolean[]>([]);
  if (turn === CALL.length) {
    return (
      <div className="grid max-w-xl gap-5">
        <StepTitle>{l(`Safe on the first try: ${first.filter(Boolean).length} of ${CALL.length}`, `Seguras al primer intento: ${first.filter(Boolean).length} de ${CALL.length}`)}</StepTitle>
        <p className="text-lg leading-relaxed">{l('One habit covers all four: hang up, then call the number on your card.', 'Un hábito sirve para las cuatro: cuelgue y llame al número de su tarjeta.')}</p>
        <Button look="plain" onClick={() => { setTurn(0); setPicked(null); setFirst([]); }}>{l('Practice again', 'Practicar otra vez')}</Button>
      </div>
    );
  }
  const now = CALL[turn];
  const reply = picked === null ? null : now.options[picked];
  return (
    <div className="grid max-w-xl gap-4">
      <StepTitle key={turn} focus={turn > 0}>{l(`The caller, part ${turn + 1} of ${CALL.length}`, `La llamada, parte ${turn + 1} de ${CALL.length}`)}</StepTitle>
      <blockquote className="rounded-2xl border-2 border-navy-900 bg-white p-5 text-lg leading-relaxed">“{say(now.caller)}”</blockquote>
      <p className="font-bold">{l('What do you say?', '¿Qué responde?')}</p>
      <div className="grid gap-2">
        {now.options.map((o, i) => (
          <button key={o.text.en} type="button" aria-pressed={picked === i} disabled={reply?.safe}
            onClick={() => { setPicked(i); if (first.length === turn) setFirst([...first, o.safe]); }}
            className={`min-h-12 rounded-xl border-2 px-4 py-2.5 text-left text-base ${picked === i ? 'border-kelp-700 bg-kelp-50 font-bold' : 'border-slate-400 bg-white hover:bg-kelp-50'}`}>
            {say(o.text)}
          </button>
        ))}
      </div>
      <div role="status">{reply && <Note tone={reply.safe ? 'safe' : 'check'}>{say(reply.why)}{!reply.safe && ` ${l('Try another reply.', 'Pruebe otra respuesta.')}`}</Note>}</div>
      {reply?.safe && <Button onClick={() => { setTurn(turn + 1); setPicked(null); }}>{l('Continue', 'Continuar')}</Button>}
    </div>
  );
}
