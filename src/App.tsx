import { useEffect, useState } from 'react';
import { Ollie } from './components/Ollie';
import { LangProvider, useLang } from './lang';
import { How } from './pages/How';
import { Practice } from './pages/Practice';
import { Staff } from './pages/Staff';
import { Try } from './pages/Try';
import { newBank, type Outcome } from './state/bank';

const PAGES = ['try', 'practice', 'how', 'staff'] as const;
type Page = (typeof PAGES)[number];
const pageFromLink = (): Page => PAGES.find((p) => window.location.hash === `#/${p}`) ?? 'try';

function Shell() {
  const { l, lang, setLang } = useLang();
  const [page, setPage] = useState<Page>(pageFromLink);
  const [bank, setBank] = useState(newBank);
  const names: Record<Page, string> = {
    try: l('Try it', 'Probar'), practice: l('Practice', 'Practicar'), how: l('How it works', 'Cómo funciona'), staff: l('Staff', 'Personal'),
  };

  useEffect(() => {
    const onChange = () => {
      setPage(pageFromLink());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  useEffect(() => {
    document.title = `${names[page]} · Otterly Safe`;
  });

  const run = (outcome: Outcome) => {
    if (!outcome.ok) return outcome.problem;
    setBank(outcome.bank);
    return null;
  };
  const props = { bank, run, reset: () => setBank(newBank()) };

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}
        className="absolute left-3 top-3 z-20 -translate-y-24 rounded-lg bg-navy-900 px-4 py-3 font-bold text-white focus:translate-y-0">
        {l('Skip to the page', 'Ir al contenido')}
      </a>
      <header className="border-b border-otter-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6">
          <a href="#/try" className="flex min-h-14 items-center gap-2 font-heading text-xl font-extrabold">
            <span aria-hidden="true"><Ollie size={40} animated={false} /></span>Otterly Safe
          </a>
          <button type="button" lang={lang === 'en' ? 'es' : 'en'} onClick={() => setLang(lang === 'en' ? 'es' : 'en')}
            className="min-h-12 px-2 text-base font-bold text-kelp-700 underline underline-offset-4 md:order-last">
            {lang === 'en' ? 'Español' : 'English'}
          </button>
          <nav aria-label={l('Pages', 'Páginas')} className="-mx-1 w-full md:ml-auto md:w-auto">
            <ul className="flex flex-wrap">
              {PAGES.map((p) => (
                <li key={p}>
                  <a href={`#/${p}`} aria-current={p === page ? 'page' : undefined}
                    className={`flex min-h-12 items-center border-b-4 px-2 text-base sm:px-3 ${p === page ? 'border-kelp-700 font-bold text-kelp-800' : 'border-transparent hover:border-kelp-200'}`}>
                    {names[p]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 outline-none sm:px-6 sm:py-12">
        {page === 'try' && <Try {...props} />}
        {page === 'practice' && <Practice {...props} />}
        {page === 'how' && <How />}
        {page === 'staff' && <Staff {...props} />}
      </main>
      <footer className="border-t border-otter-200 bg-white">
        <p className="mx-auto max-w-7xl px-4 py-5 text-sm leading-relaxed text-slate-700 sm:px-6">
          {l('A student prototype from HuskyHacks 2026. Every person, payment and message is made up. It is not connected to any bank and moves no money. If you think you are being scammed, call your real bank now.',
             'Prototipo estudiantil de HuskyHacks 2026. Todas las personas, pagos y mensajes son inventados. No está conectado a ningún banco ni mueve dinero. Si cree que le están estafando, llame ahora a su banco real.')}
        </p>
      </footer>
    </div>
  );
}

export const App = () => <LangProvider><Shell /></LangProvider>;
