import db from '@/lib/db';
import { route, parseBody, idParam } from '@/lib/api';
import { ornamentSchema } from '@/lib/validators';
import { getOrnament, updateOrnament, deleteOrnament } from '@/lib/services/ornaments';

export const GET = route(async ({ user, params }) => getOrnament(db, user.id, idParam(params.id, 'Ornament')));
export const PUT = route(async ({ req, user, params }) =>
  updateOrnament(db, user.id, idParam(params.id, 'Ornament'), await parseBody(req, ornamentSchema))
);
export const DELETE = route(async ({ user, params }) => deleteOrnament(db, user.id, idParam(params.id, 'Ornament')));
