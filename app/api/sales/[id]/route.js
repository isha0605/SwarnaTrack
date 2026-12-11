import db from '@/lib/db';
import { route, idParam } from '@/lib/api';
import { getSale } from '@/lib/services/sales';
import { shopConfig } from '@/lib/config';
import { amountInWords } from '@/lib/invoice';

export const GET = route(async ({ user, params }) => {
  const sale = await getSale(db, user.id, idParam(params.id, 'Sale'));
  return { ...sale, amount_in_words: amountInWords(sale.net_payable), shop: shopConfig() };
});
