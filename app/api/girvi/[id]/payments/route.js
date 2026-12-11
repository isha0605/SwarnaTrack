import db from '@/lib/db';
import { route, parseBody, idParam, created } from '@/lib/api';
import { girviPaymentSchema } from '@/lib/validators';
import { payLoan } from '@/lib/services/girvi';

export const POST = route(async ({ req, user, params }) =>
  created(await payLoan(db, user.id, idParam(params.id, 'Girvi loan'), await parseBody(req, girviPaymentSchema)))
);
