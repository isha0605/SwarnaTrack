import db from '@/lib/db';
import { route, parseBody, idParam } from '@/lib/api';
import { memoReturnSchema } from '@/lib/validators';
import { returnMemoItems } from '@/lib/services/memos';

export const POST = route(async ({ req, user, params }) =>
  returnMemoItems(db, user.id, idParam(params.id, 'Memo'), await parseBody(req, memoReturnSchema))
);
