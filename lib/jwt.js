/**
 * JWT sign/verify with `jose` (works on both Node and the Edge runtime, so
 * middleware.js can verify the signature, not just decode the token).
 */
import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE = 'st_session';
const ISSUER = 'swarnatrack';
const AUDIENCE = 'swarnatrack-web';

function secretKey() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('JWT_SECRET must be set to at least 32 characters');
  return new TextEncoder().encode(s);
}

export async function signSession(user) {
  return new SignJWT({ name: user.name, email: user.email })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(String(user.id))
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(process.env.JWT_EXPIRES_IN || '8h')
    .sign(secretKey());
}

/** Returns {id, name, email} for a valid token, otherwise null. */
export async function verifySession(token) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || id <= 0) return null;
    return { id, name: payload.name, email: payload.email };
  } catch {
    return null;
  }
}
