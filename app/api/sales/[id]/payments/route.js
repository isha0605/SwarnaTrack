import db from '@/lib/db';
import { route, parseBody, idParam, created } from '@/lib/api';
import { salePaymentSchema } from '@/lib/validators';
import { addSalePayment } from '@/lib/services/sales';

export const POST = route(async ({ req, user, params }) =>
  created(await addSalePayment(db, user.id, idParam(params.id, 'Sale'), await parseBody(req, salePaymentSchema)))
);
