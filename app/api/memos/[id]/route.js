import db from '@/lib/db';
import { route, idParam } from '@/lib/api';
import { getMemo } from '@/lib/services/memos';

export const GET = route(async ({ user, params }) => getMemo(db, user.id, idParam(params.id, 'Memo')));
