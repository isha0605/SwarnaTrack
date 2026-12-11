import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import db from '@/lib/db';
import { publicRoute, parseBody, conflict } from '@/lib/api';
import { registerSchema } from '@/lib/validators';
import { signSession } from '@/lib/jwt';
import { setSessionCookie } from '@/lib/session';

export const POST = publicRoute(async ({ req }) => {
  const data = await parseBody(req, registerSchema);
  const exists = await db('users').where({ email: data.email }).first('id');
  if (exists) throw conflict('An account with this email already exists');
  const password_hash = await bcrypt.hash(data.password, 12);
  const [id] = await db('users').insert({ name: data.name, email: data.email, password_hash, shop_name: data.shop_name });
  const user = { id, name: data.name, email: data.email };
  const res = NextResponse.json({ user }, { status: 201 });
  setSessionCookie(res, await signSession(user));
  return res;
});
