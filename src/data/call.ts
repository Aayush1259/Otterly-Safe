import type { Localized } from '../types';

export interface CallTurn {
  caller: Localized;
  options: { text: Localized; safe: boolean; why: Localized }[];
}

/** A made-up scam call. Each turn has one safe reply. */
export const CALL: CallTurn[] = [
  {
    caller: {
      en: 'This is Agent Davis from your bank’s fraud team. Someone is taking $1,850 from your account right now. Was that you?',
      es: 'Soy el agente Davis, del equipo de fraude de su banco. Alguien está sacando $1,850 de su cuenta ahora mismo. ¿Fue usted?',
    },
    options: [
      { safe: false, text: { en: 'No! Please stop it.', es: '¡No! Por favor, deténgalo.' }, why: { en: 'It sounds natural, but it keeps you on the call. That is all they need.', es: 'Suena natural, pero le mantiene en la llamada. Es todo lo que necesitan.' } },
      { safe: true, text: { en: 'I’ll hang up and call the number on my card.', es: 'Voy a colgar y llamar al número de mi tarjeta.' }, why: { en: 'Yes. Caller ID can be faked, but the number on your card goes to your real bank.', es: 'Sí. El número que aparece puede ser falso, pero el de su tarjeta es de su banco real.' } },
      { safe: false, text: { en: 'Which account is it?', es: '¿Qué cuenta es?' }, why: { en: 'They may already have a few of your details, and use them to sound real.', es: 'Quizá ya tengan algunos de sus datos y los usen para parecer reales.' } },
    ],
  },
  {
    caller: { en: 'Don’t hang up! If you do, your accounts will be frozen for 30 days.', es: '¡No cuelgue! Si lo hace, sus cuentas quedarán congeladas 30 días.' },
    options: [
      { safe: false, text: { en: 'Okay, tell me what to do.', es: 'Está bien, dígame qué hago.' }, why: { en: 'A threat with a deadline is there to stop you thinking.', es: 'Una amenaza con plazo busca que no piense.' } },
      { safe: false, text: { en: 'Can I talk to your supervisor?', es: '¿Puedo hablar con su supervisor?' }, why: { en: 'The “supervisor” would be part of the scam too.', es: 'El “supervisor” también sería parte de la estafa.' } },
      { safe: true, text: { en: 'My bank won’t punish me for hanging up. Goodbye.', es: 'Mi banco no me castiga por colgar. Adiós.' }, why: { en: 'Yes. A real bank is fine with you calling back.', es: 'Sí. A un banco real no le importa que usted devuelva la llamada.' } },
    ],
  },
  {
    caller: { en: 'We made a safe account for you. Wire $9,800 to it now and your money is protected.', es: 'Le creamos una cuenta segura. Transfiera $9,800 ahora y su dinero estará protegido.' },
    options: [
      { safe: true, text: { en: 'A real bank never asks me to move money to keep it safe.', es: 'Un banco real nunca me pide mover dinero para protegerlo.' }, why: { en: 'Yes. “Safe accounts” are always a scam.', es: 'Sí. Las “cuentas seguras” son siempre una estafa.' } },
      { safe: false, text: { en: 'What is the account number?', es: '¿Cuál es el número de cuenta?' }, why: { en: 'A wire is very hard to get back once it is sent.', es: 'Una transferencia es muy difícil de recuperar una vez enviada.' } },
      { safe: false, text: { en: 'Can I send half?', es: '¿Puedo enviar la mitad?' }, why: { en: 'Half is still gone. They will ask for the rest next.', es: 'La mitad también se pierde. Después pedirán el resto.' } },
    ],
  },
  {
    caller: { en: 'This is secret. Don’t tell your family or anyone at the branch.', es: 'Esto es secreto. No se lo diga a su familia ni a nadie de la sucursal.' },
    options: [
      { safe: false, text: { en: 'I won’t tell anyone.', es: 'No se lo diré a nadie.' }, why: { en: 'Secrecy keeps you away from the people who would help.', es: 'El secreto le aleja de quienes podrían ayudarle.' } },
      { safe: true, text: { en: 'Asking me to keep a secret tells me this is a scam.', es: 'Pedirme un secreto me dice que es una estafa.' }, why: { en: 'Yes. Tell someone you trust, then report it at reportfraud.ftc.gov.', es: 'Sí. Cuénteselo a alguien de confianza y repórtelo en reportefraude.ftc.gov.' } },
      { safe: false, text: { en: 'I’ll go to the branch and say it is for a car.', es: 'Iré a la sucursal y diré que es para un auto.' }, why: { en: 'Being told what to say to staff is a clear sign of a scam.', es: 'Que le digan qué contar al personal es una señal clara de estafa.' } },
    ],
  },
];
