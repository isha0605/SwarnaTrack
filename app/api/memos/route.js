import db from '@/lib/db';
import { route, parseBody, searchParams, created } from '@/lib/api';
import { memoSchema } from '@/lib/validators';
import { listMemos, createMemo } from '@/lib/services/memos';

export const GET = route(async ({ req, user }) => listMemos(db, user.id, searchParams(req)));
export const POST = route(async ({ req, user }) => created(await createMemo(db, user.id, await parseBody(req, memoSchema))));
