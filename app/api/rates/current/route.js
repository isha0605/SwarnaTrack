import db from '@/lib/db';
import { route, searchParams, badRequest } from '@/lib/api';
import { ratesAsOf } from '@/lib/services/rates';
import { todayIST, isValidDate } from '@/lib/dates';

export const GET = route(async ({ req, user }) => {
  const date = searchParams(req).date || todayIST();
  if (!isValidDate(date)) throw badRequest('Invalid date');
  const rates = await ratesAsOf(db, user.id, date);
  return { date, rates: { ...rates }, rate_dates: rates._dates };
});
