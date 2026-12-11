import db from '@/lib/db';
import { route, parseBody, idParam, searchParams } from '@/lib/api';
import { karigarSchema } from '@/lib/validators';
import { karigarLedger, updateKarigar } from '@/lib/services/karigar';

export const GET = route(async ({ req, user, params }) => karigarLedger(db, user.id, idParam(params.id, 'Karigar'), searchParams(req)));
export const PUT = route(async ({ req, user, params }) =>
  updateKarigar(db, user.id, idParam(params.id, 'Karigar'), await parseBody(req, karigarSchema))
);
