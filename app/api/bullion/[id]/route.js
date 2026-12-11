import db from '@/lib/db';
import { route, parseBody, idParam } from '@/lib/api';
import { bullionLotUpdateSchema } from '@/lib/validators';
import { getLot, updateLot, deleteLot } from '@/lib/services/bullion';

export const GET = route(async ({ user, params }) => getLot(db, user.id, idParam(params.id, 'Bullion lot')));
export const PUT = route(async ({ req, user, params }) =>
  updateLot(db, user.id, idParam(params.id, 'Bullion lot'), await parseBody(req, bullionLotUpdateSchema))
);
export const DELETE = route(async ({ user, params }) => deleteLot(db, user.id, idParam(params.id, 'Bullion lot')));
