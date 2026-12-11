import db from '@/lib/db';
import { route, parseBody, searchParams, created } from '@/lib/api';
import { bullionLotSchema } from '@/lib/validators';
import { listLots, createLot } from '@/lib/services/bullion';

export const GET = route(async ({ req, user }) => listLots(db, user.id, searchParams(req)));
export const POST = route(async ({ req, user }) => created(await createLot(db, user.id, await parseBody(req, bullionLotSchema))));
