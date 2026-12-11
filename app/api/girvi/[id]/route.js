import db from '@/lib/db';
import { route, idParam, searchParams } from '@/lib/api';
import { getLoan } from '@/lib/services/girvi';
import { todayIST, isValidDate } from '@/lib/dates';

export const GET = route(async ({ req, user, params }) => {
  const { as_of } = searchParams(req);
  return getLoan(db, user.id, idParam(params.id, 'Girvi loan'), as_of && isValidDate(as_of) ? as_of : todayIST());
});
