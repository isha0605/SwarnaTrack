import db from '@/lib/db';
import { route, parseBody, idParam } from '@/lib/api';
import { customerSchema } from '@/lib/validators';
import { customerSummary, updateCustomer, deleteCustomer } from '@/lib/services/customers';

export const GET = route(async ({ user, params }) => customerSummary(db, user.id, idParam(params.id, 'Customer')));
export const PUT = route(async ({ req, user, params }) =>
  updateCustomer(db, user.id, idParam(params.id, 'Customer'), await parseBody(req, customerSchema))
);
export const DELETE = route(async ({ user, params }) => deleteCustomer(db, user.id, idParam(params.id, 'Customer')));
