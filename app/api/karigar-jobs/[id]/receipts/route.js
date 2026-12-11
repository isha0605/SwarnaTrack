import db from '@/lib/db';
import { route, parseBody, idParam, created } from '@/lib/api';
import { karigarReceiptSchema } from '@/lib/validators';
import { receiveAgainstJob } from '@/lib/services/karigar';

export const POST = route(async ({ req, user, params }) =>
  created(await receiveAgainstJob(db, user.id, idParam(params.id, 'Karigar job'), await parseBody(req, karigarReceiptSchema)))
);
