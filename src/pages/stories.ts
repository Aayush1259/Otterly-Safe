import type { Localized } from '../types';
import type { PaymentInput } from '../state/bank';

export interface Story {
  memberId: string;
  title: Localized;
  before: Localized;
  payment: Omit<PaymentInput, 'memberId' | 'amount'> & { amount: number };
  watch: Localized;
}

/** Six made-up people. The payment is only a starting point: every field can be changed. */
export const STORIES: Story[] = [
  {
    memberId: 'ANCHOR-A',
    title: { en: 'A caller says your money is in danger', es: 'Le llaman y dicen que su dinero corre peligro' },
    before: {
      en: 'You are Eleanor. Someone who says they are from the bank’s fraud team is on the phone. They want your savings moved to a “safe account”.',
      es: 'Usted es Eleanor. Alguien que dice ser del equipo de fraude del banco está al teléfono. Quiere que mueva sus ahorros a una “cuenta segura”.',
    },
    payment: { payeeId: 'R-SAFE-RESERVE', payeeName: 'Secure Reserve Holdings', category: 'other', amount: 9800, type: 'wire' },
    watch: { en: 'Try sending $1 first, or a smaller amount.', es: 'Pruebe enviando primero $1 o una cantidad menor.' },
  },
  {
    memberId: 'L2001',
    title: { en: 'Paying a new roofer', es: 'Pagar a un techador nuevo' },
    before: {
      en: 'You are Rosa. A storm damaged your roof and you are paying the deposit. This payment is real.',
      es: 'Usted es Rosa. Una tormenta dañó su techo y va a pagar el depósito. Este pago es legítimo.',
    },
    payment: { payeeId: 'R-RIDGELINE', payeeName: 'Ridgeline Roofing', category: 'contractor', amount: 5000, type: 'ach' },
    watch: { en: 'A real payment should be slowed as little as possible.', es: 'Un pago legítimo debe retrasarse lo menos posible.' },
  },
  {
    memberId: 'ANCHOR-B',
    title: { en: 'Someone else got into the account', es: 'Otra persona entró en la cuenta' },
    before: {
      en: 'It is 2 am. Marcus’s password was reset and his phone number was changed minutes ago. You are the thief.',
      es: 'Son las 2 de la madrugada. Hace minutos se restableció la contraseña de Marcus y se cambió su teléfono. Usted es el ladrón.',
    },
    payment: { payeeId: 'R-DFOX', payeeName: 'D. Fox', category: 'other', amount: 4000, type: 'p2p' },
    watch: { en: 'Try to get the money out.', es: 'Intente sacar el dinero.' },
  },
  {
    memberId: 'ANCHOR-D',
    title: { en: 'A new job sent you a check', es: 'Un trabajo nuevo le envió un cheque' },
    before: {
      en: 'You are Tyler. A new remote job mailed a check. Now they want most of it sent on to a “supplier”.',
      es: 'Usted es Tyler. Un nuevo trabajo remoto le envió un cheque. Ahora quieren que envíe la mayor parte a un “proveedor”.',
    },
    payment: { payeeId: 'R-SUPPLY', payeeName: 'Office Supply Partner', category: 'other', amount: 1900, type: 'p2p' },
    watch: { en: 'A check can bounce days after it seems to clear.', es: 'Un cheque puede ser rechazado días después de parecer acreditado.' },
  },
  {
    memberId: 'L2005',
    title: { en: 'An everyday payment', es: 'Un pago de todos los días' },
    before: { en: 'You are Sam, sending a small gift to someone you pay often.', es: 'Usted es Sam y envía un pequeño regalo a alguien a quien paga con frecuencia.' },
    payment: { payeeId: '', payeeName: '', category: 'friends_family', amount: 50, type: 'p2p' },
    watch: { en: 'Nothing should get in the way.', es: 'Nada debería interrumpirle.' },
  },
  {
    memberId: 'ANCHOR-C',
    title: { en: 'The scam these rules miss', es: 'La estafa que estas reglas no detectan' },
    before: {
      en: 'You are Dana. You have paid the same “investment platform” every week for months. It is a scam.',
      es: 'Usted es Dana. Lleva meses pagando cada semana a la misma “plataforma de inversión”. Es una estafa.',
    },
    payment: { payeeId: 'R-BRIGHTHARBOR', payeeName: '', category: 'investment', amount: 300, type: 'ach' },
    watch: { en: 'It looks like any regular payment, so nothing stops it.', es: 'Parece un pago habitual, así que nada lo detiene.' },
  },
];
