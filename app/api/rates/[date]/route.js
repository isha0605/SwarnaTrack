import db from '@/lib/db';
import { route, notFound } from '@/lib/api';
import { deleteRatesForDate } from '@/lib/services/rates';
import { isValidDate } from '@/lib/dates';

export const DELETE = route(async ({ user, params }) => {
  if (!isValidDate(params.date)) throw notFound('Rates for that date');
  return deleteRatesForDate(db, user.id, params.date);
});
