import db from '@/lib/db';
import { route, parseBody, searchParams, created } from '@/lib/api';
import { girviLoanSchema } from '@/lib/validators';
import { listLoans, createLoan } from '@/lib/services/girvi';
import { maxLtvPercent } from '@/lib/config';

export const GET = route(async ({ req, user }) => listLoans(db, user.id, searchParams(req)));
export const POST = route(async ({ req, user }) =>
  created(await createLoan(db, user.id, await parseBody(req, girviLoanSchema), { maxLtv: maxLtvPercent() }))
);
