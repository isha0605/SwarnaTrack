import db from '@/lib/db';
import { route, parseBody, searchParams, created } from '@/lib/api';
import { karigarJobSchema } from '@/lib/validators';
import { listJobs, issueJob } from '@/lib/services/karigar';

export const GET = route(async ({ req, user }) => listJobs(db, user.id, searchParams(req)));
export const POST = route(async ({ req, user }) => created(await issueJob(db, user.id, await parseBody(req, karigarJobSchema))));
