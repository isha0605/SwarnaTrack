import db from '@/lib/db';
import { route, parseBody, searchParams, created } from '@/lib/api';
import { ratesSchema } from '@/lib/validators';
import { listRates, saveRates } from '@/lib/services/rates';

export const GET = route(async ({ req, user }) => listRates(db, user.id, searchParams(req)));
export const POST = route(async ({ req, user }) => created(await saveRates(db, user.id, await parseBody(req, ratesSchema))));
