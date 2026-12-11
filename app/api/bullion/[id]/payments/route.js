import db from '@/lib/db';
import { route, parseBody, idParam, created } from '@/lib/api';
import { supplierPaymentSchema } from '@/lib/validators';
import { addSupplierPayment } from '@/lib/services/bullion';

export const POST = route(async ({ req, user, params }) =>
  created(await addSupplierPayment(db, user.id, idParam(params.id, 'Bullion lot'), await parseBody(req, supplierPaymentSchema)))
);
