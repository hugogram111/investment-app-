import { Globe } from 'lucide-react';
import { LANGS, useLang, type Lang } from '@/lib/i18n';

export function LanguageSelect({ dark = false }: { dark?: boolean }) {
  const { lang, automatic, setLang, t } = useLang();
  return <label className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold ${dark ? 'border-blue-800 bg-blue-900/40 text-blue-100' : 'border-blue-200 bg-white text-navy-900'}`}>
    <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
    <select value={automatic ? 'auto' : lang} onChange={e => setLang(e.target.value as Lang | 'auto')}
      aria-label={t('profile.language')} className={`max-w-[9rem] cursor-pointer bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400 ${dark ? 'text-blue-100' : 'text-navy-900'}`}>
      <option className="bg-white text-navy-900" value="auto">{t('lang.auto')} · {LANGS.find(l => l.code === lang)?.label}</option>
      {LANGS.map(l => <option className="bg-white text-navy-900" key={l.code} value={l.code} lang={l.code}>{l.label}</option>)}
    </select>
  </label>;
}
