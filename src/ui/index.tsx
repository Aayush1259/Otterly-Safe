import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Ollie, type OllieMood } from '../components/Ollie';

const LOOK = {
  main: 'bg-kelp-700 text-white hover:bg-kelp-800 border-2 border-kelp-700',
  plain: 'bg-white text-navy-900 hover:bg-kelp-50 border-2 border-slate-500',
  danger: 'bg-white text-stop-700 hover:bg-stop-50 border-2 border-stop-700',
};

export function Button({ look = 'main', className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof LOOK }) {
  return (
    <button
      type="button"
      {...rest}
      className={`min-h-12 w-full rounded-xl px-4 py-2.5 font-heading text-base font-bold disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-600 ${LOOK[look]} ${className}`}
    />
  );
}

/** A heading that takes focus when its step appears, so a screen reader starts in the right place. */
export function StepTitle({ children, focus = true }: { children: ReactNode; focus?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <h2 ref={ref} tabIndex={-1} className="font-heading text-2xl font-extrabold leading-tight outline-none">
      {children}
    </h2>
  );
}

export function PageTitle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-8 max-w-2xl">
      <h1 className="font-heading text-3xl font-extrabold leading-tight sm:text-4xl">{title}</h1>
      <p className="mt-3 text-lg leading-relaxed text-slate-700">{children}</p>
    </div>
  );
}

const TONE = {
  safe: 'bg-foam-50 border-kelp-700',
  check: 'bg-check-50 border-check-700',
  stop: 'bg-stop-50 border-stop-700',
  plain: 'bg-sand-100 border-otter-400',
};
export function Note({ tone = 'plain', children }: { tone?: keyof typeof TONE; children: ReactNode }) {
  return <div className={`rounded-r-xl border-l-4 px-4 py-3 text-base leading-relaxed ${TONE[tone]}`}>{children}</div>;
}

export function OllieSays({ mood, children }: { mood: OllieMood; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className="shrink-0">
        <Ollie mood={mood} size={64} animated={false} />
      </span>
      <div className="min-w-0 flex-1 pt-1">{children}</div>
    </div>
  );
}

/** One question with large answer buttons. */
export function Choice<T extends string>({ legend, options, value, onChange }: {
  legend: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-base font-bold leading-snug">{legend}</legend>
      <div className={options.length === 2 ? 'grid grid-cols-2 gap-2' : 'grid gap-2'}>
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-2 text-base focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-kelp-700 ${
              value === o.value ? 'border-kelp-700 bg-kelp-50 font-bold' : 'border-slate-400 bg-white hover:bg-kelp-50'
            }`}
          >
            <input type="radio" name={legend} checked={value === o.value} onChange={() => onChange(o.value)} className="h-5 w-5 shrink-0 accent-kelp-700" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const inputClass = 'min-h-12 w-full rounded-xl border-2 border-slate-500 bg-white px-3 text-base text-navy-900';
