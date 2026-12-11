/** Route-handler helpers: auth guard, body validation, uniform JSON errors. */
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifySession } from './jwt.js';

import { HttpError, notFound, badRequest } from './errors.js';
import { validate } from './validators.js';

export { HttpError, notFound, badRequest, conflict } from './errors.js';

export async function currentUser() {
  const jar = await cookies();
  return verifySession(jar.get(SESSION_COOKIE)?.value);
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new HttpError(401, 'Not authenticated');
  return user;
}

/** Validate a JSON body with a Zod schema. */
export async function parseBody(req, schema) {
  let json;
  try {
    json = await req.json();
  } catch {
    throw badRequest('Request body must be valid JSON');
  }
  return parseWith(schema, json);
}

export function parseWith(schema, data) {
  return validate(schema, data);
}

/** Path ids: anything that is not a positive integer is simply "not found". */
export function idParam(v, what) {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw notFound(what);
  return n;
}

export function created(data) {
  return NextResponse.json(data, { status: 201 });
}

export function errorResponse(e) {
  if (e instanceof HttpError) {
    return NextResponse.json({ error: e.message, details: e.details }, { status: e.status });
  }
  if (e?.code === 'ER_DUP_ENTRY') {
    return NextResponse.json({ error: 'Duplicate value: a record with this number already exists' }, { status: 409 });
  }
  if (e?.errno === 4025 || e?.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return NextResponse.json({ error: 'Stock or weight rule violated' }, { status: 409 });
  }
  console.error('[api] unhandled error', e);
  return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
}

/** Wrap an authenticated route handler: fn({ req, user, params }). */
export function route(fn) {
  return async (req, ctx) => {
    try {
      const user = await requireUser();
      const params = ctx?.params ? await ctx.params : {};
      const out = await fn({ req, user, params });
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

/** Same, without the auth guard (login/register). */
export function publicRoute(fn) {
  return async (req, ctx) => {
    try {
      const params = ctx?.params ? await ctx.params : {};
      const out = await fn({ req, params });
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function searchParams(req) {
  return Object.fromEntries(new URL(req.url).searchParams.entries());
}
