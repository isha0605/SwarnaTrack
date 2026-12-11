import db from '@/lib/db';
import { route, idParam } from '@/lib/api';
import { getJob } from '@/lib/services/karigar';

export const GET = route(async ({ user, params }) => getJob(db, user.id, idParam(params.id, 'Karigar job')));
