import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { publicRoute, parseBody, HttpError } from '@/lib/api';
import { loginSchema } from '@/lib/validators';
import { signSession } from '@/lib/jwt';
import { setSessionCookie } from '@/lib/session';

// Compared against when the email is unknown, so timing does not reveal which emails exist.
const DUMMY_HASH = '$2b$12$wmsKZ3cn21lAExtOZNX49u.Dhmn/SnXahStOqEJ.QhR0dAyIPb.HW';

export const POST = publicRoute(async ({ req }) => {
  const { email, password } = await parseBody(req, loginSchema);
  const user = await db('users').where({ email }).first();
  const ok = await bcrypt.compare(password, user?.password_hash || DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Invalid email or password');
  const session = { id: user.id, name: user.name, email: user.email };
  const res = NextResponse.json({ user: { ...session, shop_name: user.shop_name } });
  setSessionCookie(res, await signSession(session));
  return res;
});
