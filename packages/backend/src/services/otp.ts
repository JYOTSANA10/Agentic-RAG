import { randomInt, createHmac, timingSafeEqual } from 'node:crypto';

// Single-instance experiment. Restarting the server expires pending codes.
const pending = new Map<string, { digest: Buffer; issued: number; attempts: number }>();
const lifetime = 10 * 60_000;
function digest(email: string, code: string) {
  return createHmac('sha256', process.env.JWT_SECRET!).update(email + ':' + code).digest();
}

export async function requestCode(email: string) {
  const now = Date.now();
  for (const [key, value] of pending) {
    if (now - value.issued >= lifetime) pending.delete(key);
  }
  const previous = pending.get(email);
  if (previous && now - previous.issued < 60_000) return false;
  if (pending.size >= 2000) return false;
  const code = String(randomInt(100000, 1000000));
  pending.set(email, { digest: digest(email, code), issued: now, attempts: 0 });
  try {
    if (process.env.NODE_ENV === 'development' && process.env.OTP_LOCAL === 'true') {
      console.info('Local registration code for %s: %s', email, code);
    } else {
      const { RESEND_API_KEY, OTP_FROM } = process.env;
      if (!RESEND_API_KEY || !OTP_FROM) throw new Error('Email unavailable');
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST', signal: AbortSignal.timeout(8000),
        headers: { Authorization: 'Bearer ' + RESEND_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: OTP_FROM, to: [email], subject: 'Confirm your Sentinel account',
          text: 'Your registration code is ' + code + '. It expires in 10 minutes. Never share this code.' }),
      });
      if (!response.ok) throw new Error('Delivery failed');
    }
    return true;
  } catch (error) {
    pending.delete(email);
    throw error;
  }
}

export function consumeCode(email: string, code: string) {
  const entry = pending.get(email);
  if (!entry || Date.now() - entry.issued >= lifetime || entry.attempts >= 5) return false;
  entry.attempts++;
  if (!timingSafeEqual(entry.digest, digest(email, code))) return false;
  pending.delete(email);
  return true;
}
