import { supabase } from './supabase';

const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim();
export const backgroundConfigured = !!publicKey && !!supabase;
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function keyBytes(key: string) {
  const padded = key + '='.repeat((4-key.length%4)%4);
  return Uint8Array.from(atob(padded.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
}
export async function registerPush(userId: string): Promise<void> {
  if (!supabase || !publicKey || !supported()) throw new Error('Push not available');
  if (await Notification.requestPermission() !== 'granted') throw new Error('Permission not granted');
  const registration = await navigator.serviceWorker.register('/sw.js');
  const ready = await navigator.serviceWorker.ready;
  const manager = ready.pushManager ?? registration.pushManager;
  let subscription = await manager.getSubscription();
  if (subscription) {
    const { data, error } = await supabase.from('push_subscriptions').select('endpoint')
      .eq('user_id', userId).eq('endpoint', subscription.endpoint).maybeSingle();
    if (error) throw error;
    if (!data) {
      // An existing endpoint may still belong to another account on this browser.
      if (!await subscription.unsubscribe()) throw new Error('Cannot rotate subscription');
      subscription = null;
    }
  }
  subscription ??= await manager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys?.auth) throw new Error('Invalid subscription');
  const { error } = await supabase.from('push_subscriptions').upsert({ user_id: userId, endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: 'user_id,endpoint' });
  if (error) throw error;
}
export async function unregisterPush(userId: string): Promise<void> {
  if (!supported() || !supabase) return;
  const registration = await navigator.serviceWorker.getRegistration('/');
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  const [local, remote] = await Promise.allSettled([
    subscription.unsubscribe(),
    supabase.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', subscription.endpoint),
  ]);
  if (local.status === 'rejected' || !local.value || remote.status === 'rejected' || remote.value.error)
    throw new Error('Incomplete push cleanup');
}
export async function isPushRegistered(userId: string) {
  if (!backgroundConfigured || !supabase || !supported()) return false;
  const subscription = await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();
  if (!subscription) return false;
  const { data, error } = await supabase.from('push_subscriptions').select('endpoint').eq('user_id', userId).eq('endpoint', subscription.endpoint).maybeSingle();
  if (error) throw error;
  return !!data;
}
