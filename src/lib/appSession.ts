import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export const APP_SESSION_COOKIE = 'achatt_session';
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 14;

export function hashSessionToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function createAppSession(userId: string, rememberMe = false) {
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const { error } = await supabaseAdmin.from('app_sessions').insert({
    user_id: userId,
    token_hash: hashSessionToken(token),
    expires_at: expiresAt.toISOString(),
  });
  if (error) throw error;

  const cookieStore = await cookies();
  cookieStore.set(APP_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    ...(rememberMe ? { expires: expiresAt } : {}),
  });
}

export async function getAppSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(APP_SESSION_COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;

  const { data, error } = await supabaseAdmin
    .from('app_sessions')
    .select('id,user_id,expires_at')
    .eq('token_hash', hashSessionToken(token))
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error || !data) return null;

  const { data: user, error: userError } = await supabaseAdmin
    .from('users')
    .select('id,email,company_id')
    .eq('id', data.user_id)
    .maybeSingle();

  if (userError || !user) return null;
  return { sessionId: data.id, userId: user.id, email: user.email, companyId: user.company_id };
}

export async function revokeAppSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(APP_SESSION_COOKIE)?.value;
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    await supabaseAdmin.from('app_sessions')
      .update({ revoked_at: new Date().toISOString() })
      .eq('token_hash', hashSessionToken(token))
      .is('revoked_at', null);
  }
  cookieStore.set(APP_SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: new Date(0),
  });
}
