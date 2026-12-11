import db from '@/lib/db';
import { route, parseBody, searchParams, created } from '@/lib/api';
import { customerSchema } from '@/lib/validators';
import { listCustomers, createCustomer } from '@/lib/services/customers';

export const GET = route(async ({ req, user }) => listCustomers(db, user.id, searchParams(req)));
export const POST = route(async ({ req, user }) => created(await createCustomer(db, user.id, await parseBody(req, customerSchema))));
