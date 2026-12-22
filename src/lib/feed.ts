import { supabase } from './supabase';
export async function feed<T>(name: string, params: URLSearchParams): Promise<T> {
  if (document.documentElement.hasAttribute("data-offline") || location.protocol === 'file:') throw Error('Offline preview');
  const route = name + '?' + params;
  if (import.meta.env.VITE_USE_EDGE === 'true' && supabase) {
    const { data, error } = await supabase.functions.invoke<T>(route, { method: 'GET' });
    if (error || !data) throw Error('Feed unavailable');
    return data;
  }
  const res = await fetch('/api/' + route, { cache: 'no-store', signal: AbortSignal.timeout(18000) });
  if (!res.ok) throw Error('Feed unavailable');
  return res.json();
}
