import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

// A clean checkout is usable as a private, local demo without cloud credentials.
export const supabase = url && key ? createClient(url, key, {
  global: { fetch: (input, init) => {
    const path = new URL(input instanceof Request ? input.url : String(input), location.origin).pathname;
    if (!path.includes('/functions/v1/')) return fetch(input, init);
    const timeout = AbortSignal.timeout(18000);
    return fetch(input, { ...init, signal: init?.signal && AbortSignal.any
      ? AbortSignal.any([init.signal, timeout]) : timeout });
  } },
}) : null;
export const cloudConfigured = !!supabase;
