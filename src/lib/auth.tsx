import { createContext, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { unregisterPush } from './push';
import { supabase } from './supabase';

const AuthContext = createContext<{ user: User | null; loading: boolean; requestLink: (email: string) => Promise<void>; signOut: () => Promise<void> } | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!supabase);
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const requestLink = async (email: string) => {
    if (!supabase) throw new Error('Not configured');
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + window.location.pathname } });
    if (error) throw error;
  };
  const signOut = async () => {
    if (!supabase) return;
    let cleanupFailed = false;
    if (user) await unregisterPush(user.id).catch(() => { cleanupFailed = true; });
    const { error } = await supabase.auth.signOut();
    if (cleanupFailed) console.warn('Push cleanup incomplete. Check browser notification permissions.');
    if (error) throw error;
  };
  // Remount private forms, drafts, notification queues and subscriptions on identity changes.
  if (loading) return null;
  return <AuthContext.Provider key={user?.id ?? 'guest'} value={{ user, loading, requestLink, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('AuthProvider missing');
  return auth;
}
