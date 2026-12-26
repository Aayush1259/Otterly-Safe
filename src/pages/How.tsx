import { useMemo, useState } from 'react';
import seed from '../data/seed.json';
import { useLang } from '../lang';
import { DEFAULT_CONFIG } from '../rules/config';
import { evaluateMember } from '../rules/engine';
import type { BankEvent, Member } from '../types';
import { Note, PageTitle } from '../ui';

const PEOPLE: Record<string, { name: string; en: string; es: string }> = {
  'ANCHOR-A': { name: 'Eleanor', en: 'Caller wants savings moved', es: 'Le piden mover sus ahorros' },
  'ANCHOR-B': { name: 'Marcus', en: 'Account broken into', es: 'Cuenta robada' },
  'ANCHOR-C': { name: 'Dana', en: 'Slow investment scam', es: 'Estafa lenta de inversión' },
  'ANCHOR-D': { name: 'Tyler', en: 'Fake job check', es: 'Cheque de un trabajo falso' },
  L2001: { name: 'Rosa', en: 'New roofer', es: 'Techador nuevo' },
  L2002: { name: 'Ken', en: 'New daycare', es: 'Guardería nueva' },
  L2003: { name: 'Linh', en: 'College fees', es: 'Matrícula' },
  L2004: { name: 'Marisol', en: 'Car deposit by wire', es: 'Depósito de un auto por wire' },
  L2005: { name: 'Sam', en: 'Gift to family', es: 'Regalo a la familia' },
  L2006: { name: 'Priya', en: 'First rent', es: 'Primer alquiler' },
};

export function How() {
  const { l } = useLang();
  const [multiple, setMultiple] = useState(DEFAULT_CONFIG.r2Multiple);
  const [share, setShare] = useState(DEFAULT_CONFIG.r3Share * 100);
  const rows = useMemo(() => {
    const cfg = { ...DEFAULT_CONFIG, r2Multiple: multiple, r3Share: share / 100 };
    return seed.member_key.map(({ member_id, expected }) => {
      const member = seed.members.find((m) => m.member_id === member_id) as unknown as Member;
      const { lane } = evaluateMember(member, seed.events as unknown as BankEvent[], cfg).result;
      const held = lane === 'scam' || lane === 'takeover';
      return { id: member_id, real: expected === 'legit', lane, right: expected === 'legit' ? !held : lane === expected };
    });
  }, [multiple, share]);
  const right = rows.filter((r) => r.right).length;

  const rules = [
    ['R1', l('First payment to this person, or first paid less than 7 days ago', 'Primer pago a esta persona, o pagada por primera vez hace menos de 7 días')],
    ['R2', l('At least 3 times your usual payment. Payments to someone new are added together for 30 days', 'Al menos 3 veces su pago habitual. Los pagos a alguien nuevo se suman durante 30 días')],
    ['R3', l('At least half of the balance', 'Al menos la mitad del saldo')],
    ['R4', l('Hard to undo: a wire or instant payment', 'Difícil de revertir: transferencia bancaria o pago instantáneo')],
    ['R5', l('Password, phone or email changed in the last 72 hours', 'Contraseña, teléfono o correo cambiados en las últimas 72 horas')],
    ['R6', l('A large new deposit, then money to someone new within 72 hours', 'Un depósito nuevo grande y luego dinero a alguien nuevo en 72 horas')],
    ['R7', l('Trying again after a hold, in smaller amounts or to someone else', 'Otro intento después de una pausa, en partes o a otra persona')],
  ];
  const outcomes = [
    [l('Normal', 'Normal'), l('Sent at once.', 'Se envía de inmediato.')],
    [l('Unusual', 'Poco habitual'), l('One question, then sent 4 hours later. You can cancel until then.', 'Una pregunta y se envía 4 horas después. Puede cancelar hasta entonces.')],
    [l('Signs of a scam', 'Señales de estafa'), l('Held. Only two staff members together can release it.', 'En pausa. Solo dos empleados juntos pueden liberarlo.')],
    [l('Account taken over', 'Cuenta robada'), l('Locked. The app can’t clear it, because a thief may be holding it.', 'Bloqueado. La app no puede liberarlo, porque quizá la tenga un ladrón.')],
  ];
  const laneName = { normal: outcomes[0][0], lookalike: outcomes[1][0], scam: outcomes[2][0], takeover: outcomes[3][0] };
  const h2 = 'mb-4 font-heading text-2xl font-extrabold';

  return (
    <>
      <PageTitle title={l('How it decides', 'Cómo decide')}>
        {l('Seven fixed rules, no AI. Payments to new people in the same day are added together, so splitting a large payment doesn’t get around them.',
           'Siete reglas fijas, sin IA. Los pagos a personas nuevas en un mismo día se suman, así que dividir un pago grande no sirve para evitarlas.')}
      </PageTitle>
      <div className="grid gap-12 lg:grid-cols-2">
        <section aria-labelledby="rules"><h2 id="rules" className={h2}>{l('The seven rules', 'Las siete reglas')}</h2>
          <dl className="divide-y divide-otter-400 border-y border-otter-400">
            {rules.map(([id, text]) => <div key={id} className="flex gap-4 py-3 text-base leading-relaxed"><dt className="w-8 shrink-0 font-heading font-extrabold text-otter-700">{id}</dt><dd>{text}</dd></div>)}
          </dl>
        </section>
        <section aria-labelledby="outcomes"><h2 id="outcomes" className={h2}>{l('The four results', 'Los cuatro resultados')}</h2>
          <dl className="grid gap-4 text-base leading-relaxed">{outcomes.map(([name, text]) => <div key={name}><dt className="font-heading text-lg font-bold">{name}</dt><dd>{text}</dd></div>)}</dl>
        </section>
      </div>

      <section aria-labelledby="test" className="mt-14">
        <h2 id="test" className={h2}>{l('Test the rules', 'Pruebe las reglas')}</h2>
        <p className="mb-5 max-w-2xl text-base leading-relaxed">
          {l('Ten made-up people: four scams and six real payments. Move the sliders to see what a stricter or looser rule gets wrong.',
             'Diez personas inventadas: cuatro estafas y seis pagos reales. Mueva los controles para ver en qué falla una regla más estricta o más flexible.')}
        </p>
        <div className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="grid content-start gap-5">
            <Slider label={l(`R2: ${multiple} times the usual payment`, `R2: ${multiple} veces el pago habitual`)} min={1} max={20} step={1} value={multiple} set={setMultiple} />
            <Slider label={l(`R3: ${share}% of the balance`, `R3: ${share}% del saldo`)} min={10} max={100} step={5} value={share} set={setShare} />
            <p role="status" className="font-heading text-2xl font-extrabold">{l(`${right} of 10 right`, `${right} de 10 correctas`)}</p>
          </div>
          <table className="w-full text-left text-base">
            <thead><tr className="border-b-2 border-navy-900"><th className="py-2 pr-3">{l('Person', 'Persona')}</th><th className="py-2 pr-3">{l('Result', 'Resultado')}</th><th className="py-2">{l('Right?', '¿Acertó?')}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={`border-b border-slate-300 align-top ${r.right ? '' : 'bg-check-50'}`}>
                  <td className="py-2.5 pr-3"><span className="font-bold">{PEOPLE[r.id].name}</span><span className="block text-sm text-slate-700">{l(PEOPLE[r.id].en, PEOPLE[r.id].es)}</span></td>
                  <td className="py-2.5 pr-3">{laneName[r.lane]}</td>
                  <td className="py-2.5 font-bold">{r.right ? l('Yes', 'Sí') : r.real ? l('No, a real payment was held', 'No, se pausó un pago real') : l('No, the scam was missed', 'No, no detectó la estafa')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-14 grid gap-12 lg:grid-cols-2">
        <section aria-labelledby="limits"><h2 id="limits" className={h2}>{l('What it can’t do', 'Lo que no puede hacer')}</h2>
          <ul className="grid list-disc gap-2 pl-5 text-base leading-relaxed">
            <li>{l('It misses slow scams that look like a regular bill.', 'No detecta estafas lentas que parecen una factura habitual.')}</li>
            <li>{l('It holds some real payments, such as a large wire to a car dealer.', 'Pausa algunos pagos reales, como una transferencia grande a un concesionario.')}</li>
            <li>{l('Ten made-up people can’t show how it would do with real ones.', 'Diez personas inventadas no demuestran cómo funcionaría con personas reales.')}</li>
            <li>{l('No bank, member or older adult has tested it.', 'Ningún banco, cliente ni persona mayor lo ha probado.')}</li>
          </ul>
        </section>
        <section aria-labelledby="data"><h2 id="data" className={h2}>{l('What it looks at', 'Qué datos mira')}</h2>
          <div className="grid gap-3 text-base leading-relaxed">
            <p>{l('Payments, balance, recent sign-in changes, and the rules you set yourself.', 'Pagos, saldo, cambios recientes de acceso y las reglas que usted crea.')}</p>
            <p>{l('It doesn’t read messages, listen to calls or track location. It asks if someone is on the phone, and you decide what to say.', 'No lee mensajes, no escucha llamadas ni sigue su ubicación. Pregunta si hay alguien al teléfono y usted decide qué responder.')}</p>
            <Note>{l('In this demo everything stays in this browser tab and disappears when you close it.', 'En esta demo todo queda en esta pestaña y desaparece al cerrarla.')}</Note>
          </div>
        </section>
      </div>
    </>
  );
}

function Slider({ label, min, max, step, value, set }: { label: string; min: number; max: number; step: number; value: number; set: (n: number) => void }) {
  return (
    <label className="grid gap-1 text-base font-bold">{label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="h-12 w-full accent-kelp-700" />
    </label>
  );
}
