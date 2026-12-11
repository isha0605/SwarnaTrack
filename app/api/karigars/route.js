import db from '@/lib/db';
import { route, parseBody, created } from '@/lib/api';
import { karigarSchema } from '@/lib/validators';
import { listKarigars, createKarigar } from '@/lib/services/karigar';

export const GET = route(async ({ user }) => listKarigars(db, user.id));
export const POST = route(async ({ req, user }) => created(await createKarigar(db, user.id, await parseBody(req, karigarSchema))));
