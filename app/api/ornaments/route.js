import db from '@/lib/db';
import { route, parseBody, searchParams, created } from '@/lib/api';
import { ornamentSchema } from '@/lib/validators';
import { listOrnaments, createOrnament } from '@/lib/services/ornaments';

export const GET = route(async ({ req, user }) => listOrnaments(db, user.id, searchParams(req)));
export const POST = route(async ({ req, user }) => created(await createOrnament(db, user.id, await parseBody(req, ornamentSchema))));
