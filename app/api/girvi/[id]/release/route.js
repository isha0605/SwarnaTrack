import db from '@/lib/db';
import { route, parseBody, idParam } from '@/lib/api';
import { girviReleaseSchema } from '@/lib/validators';
import { releaseLoan } from '@/lib/services/girvi';

export const POST = route(async ({ req, user, params }) =>
  releaseLoan(db, user.id, idParam(params.id, 'Girvi loan'), await parseBody(req, girviReleaseSchema))
);
