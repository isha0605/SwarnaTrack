import db from '@/lib/db';
import { route, idParam } from '@/lib/api';
import { closeJob } from '@/lib/services/karigar';

export const POST = route(async ({ user, params }) => closeJob(db, user.id, idParam(params.id, 'Karigar job')));
