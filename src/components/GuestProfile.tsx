import { useState } from 'react';
import { Pencil, Eye, Check } from 'lucide-react';
import { useLang, localeFor } from '@/lib/i18n';

const KEY = 'klarsyn-guest-profile';

interface GuestData {
  name: string;
  bio: string;
  joined: string;
}

function load(): GuestData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<GuestData>;
      if (typeof d.name === 'string' || typeof d.bio === 'string') {
        return {
          name: typeof d.name === 'string' ? d.name : '',
          bio: typeof d.bio === 'string' ? d.bio : '',
          joined: typeof d.joined === 'string' ? d.joined : new Date().toISOString(),
        };
      }
    }
  } catch { /* storage unavailable */ }
  return { name: '', bio: '', joined: new Date().toISOString() };
}

export function GuestProfile({ children }: { children?: React.ReactNode }) {
  const { t, lang } = useLang();
  const [data, setData] = useState<GuestData>(() => load());
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(data.name);
  const [bio, setBio] = useState(data.bio);
  const [saved, setSaved] = useState(false);

  function save(event: React.FormEvent) {
    event.preventDefault();
    const next: GuestData = { ...data, name: name.trim(), bio: bio.trim() };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    setData(next);
    setEditing(false);
    setSaved(true);
  }

  const initials = data.name.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const joined = new Intl.DateTimeFormat(localeFor(lang), { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(data.joined));

  return (
    <section className="card overflow-hidden">
      <div className="relative h-28 bg-gradient-to-r from-blue-700 via-blue-600 to-navy-900 sm:h-36">
        <Eye className="absolute right-6 top-1/2 h-16 w-16 -translate-y-1/2 text-blue-400/25 sm:h-20 sm:w-20" aria-hidden="true" />
      </div>
      <div className="px-6 pb-6">
        <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-navy-900 text-2xl font-bold text-white ring-4 ring-white">
            {initials || <Eye className="h-9 w-9 text-blue-200" aria-hidden="true" />}
          </span>
          {!editing && (
            <button
              className="btn-secondary"
              onClick={() => { setName(data.name); setBio(data.bio); setSaved(false); setEditing(true); }}
            >
              <Pencil className="h-4 w-4" />{t('profile.guestEdit')}
            </button>
          )}
        </div>
        <div className="mt-3">
          <p className="text-xl font-bold text-navy-900">{data.name || t('profile.guest')}</p>
          <p className="text-sm text-slate-500">{t('profile.guest')}</p>
          <p className="mt-1 text-xs text-slate-400">{t('profile.guestJoined')} {joined}</p>
        </div>
        {data.bio && !editing && <p className="mt-3 text-sm leading-relaxed text-slate-600">{data.bio}</p>}
        {saved && !editing && (
          <p role="status" className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-600">
            <Check className="h-4 w-4" />{t('profile.guestSaved')}
          </p>
        )}
        {editing && (
          <form onSubmit={save} className="mt-4 max-w-md space-y-3">
            <label htmlFor="guest-name" className="label">{t('profile.guestName')}</label>
            <input id="guest-name" className="input" value={name} maxLength={40}
              onChange={e => setName(e.target.value)} placeholder={t('profile.guest')} />
            <label htmlFor="guest-bio" className="label">{t('profile.guestBio')}</label>
            <textarea id="guest-bio" className="input" rows={3} value={bio} maxLength={160}
              onChange={e => setBio(e.target.value)} placeholder={t('profile.guestBioPh')} />
            <div className="flex gap-2">
              <button type="submit" className="btn-primary">{t('profile.guestSave')}</button>
              <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>{t('asset.cancel')}</button>
            </div>
          </form>
        )}
        {!editing && <p className="mt-3 text-sm leading-relaxed text-slate-500">{t('profile.guestSub')}</p>}
        {children}
      </div>
    </section>
  );
}
