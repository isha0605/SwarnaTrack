import { withTransaction } from '../db.js';
import { notFound, conflict, badRequest } from '../errors.js';
import { fineWeight, round2, round3 } from '../pricing.js';
import { financialYear } from '../invoice.js';
import { receiptFine, karigarBalance, labourBill } from '../karigar.js';
import { nextSeq } from './counters.js';
import { deductFromLot } from './bullion.js';
import { createOrnament } from './ornaments.js';

export async function listKarigars(conn, userId) {
  const karigars = await conn('karigars').where({ user_id: userId }).orderBy('name');
  const jobs = await conn('karigar_jobs').where({ user_id: userId }).select('karigar_id', 'fine_issued', 'status');
  const receipts = await conn('karigar_receipts as r')
    .join('karigar_jobs as j', 'j.id', 'r.job_id')
    .where('r.user_id', userId)
    .select('j.karigar_id', 'r.fine_wt', 'r.wastage_fine', 'r.labour_amount');
  return karigars.map((k) => {
    const kj = jobs.filter((j) => j.karigar_id === k.id);
    const kr = receipts.filter((r) => r.karigar_id === k.id);
    return { ...k, open_jobs: kj.filter((j) => j.status === 'open').length, ...karigarBalance(kj, kr) };
  });
}

export async function getKarigar(conn, userId, id) {
  const k = await conn('karigars').where({ id, user_id: userId }).first();
  if (!k) throw notFound('Karigar');
  return k;
}

export async function createKarigar(conn, userId, data) {
  const [id] = await conn('karigars').insert({ ...data, user_id: userId });
  return getKarigar(conn, userId, id);
}

export async function updateKarigar(conn, userId, id, data) {
  await getKarigar(conn, userId, id);
  await conn('karigars').where({ id, user_id: userId }).update({ ...data, updated_at: conn.fn.now() });
  return getKarigar(conn, userId, id);
}

export async function listJobs(conn, userId, { status, karigar_id } = {}) {
  const q = conn('karigar_jobs as j')
    .join('karigars as k', 'k.id', 'j.karigar_id')
    .join('bullion_lots as l', 'l.id', 'j.lot_id')
    .leftJoin('karigar_receipts as r', 'r.job_id', 'j.id')
    .where('j.user_id', userId)
    .groupBy('j.id')
    .orderBy('j.issue_date', 'desc')
    .orderBy('j.id', 'desc')
    .select('j.*', 'k.name as karigar_name', 'l.lot_no')
    .count({ pieces: 'r.id' })
    .sum({ fine_received: 'r.fine_wt' })
    .sum({ wastage_allowed: 'r.wastage_fine' })
    .sum({ labour: 'r.labour_amount' });
  if (status) q.andWhere('j.status', status);
  if (karigar_id) q.andWhere('j.karigar_id', karigar_id);
  return (await q).map((j) => {
    const fine_received = round3(j.fine_received || 0);
    const wastage_allowed = round3(j.wastage_allowed || 0);
    return {
      ...j,
      pieces: Number(j.pieces),
      fine_received,
      wastage_allowed,
      labour: round2(j.labour || 0),
      balance: round3(j.fine_issued - fine_received - wastage_allowed),
    };
  });
}

export async function getJob(conn, userId, id) {
  const job = await conn('karigar_jobs as j')
    .join('karigars as k', 'k.id', 'j.karigar_id')
    .join('bullion_lots as l', 'l.id', 'j.lot_id')
    .where({ 'j.id': id, 'j.user_id': userId })
    .first('j.*', 'k.name as karigar_name', 'l.lot_no', 'l.purity as lot_purity');
  if (!job) throw notFound('Karigar job');
  const receipts = await conn('karigar_receipts as r')
    .join('ornaments as o', 'o.id', 'r.ornament_id')
    .where({ 'r.job_id': id, 'r.user_id': userId })
    .orderBy('r.received_date')
    .select('r.*', 'o.tag_no', 'o.huid', 'o.name', 'o.category', 'o.gross_wt', 'o.status as ornament_status');
  return { ...job, receipts, ...karigarBalance([job], receipts), bill: labourBill(receipts) };
}

/** Issue gold from a bullion lot to a karigar (lot row locked, stock deducted). */
export async function issueJob(conn, userId, data) {
  return withTransaction(conn, async (trx) => {
    const karigar = await trx('karigars').where({ id: data.karigar_id, user_id: userId }).first('id');
    if (!karigar) throw notFound('Karigar');
    const lot = await trx('bullion_lots').where({ id: data.lot_id, user_id: userId }).forUpdate().first();
    if (!lot) throw notFound('Bullion lot');
    const wt = round3(data.issued_wt);
    if (wt > round3(lot.remaining_wt)) {
      throw conflict(`Insufficient stock in lot ${lot.lot_no}: requested ${wt.toFixed(3)} g, available ${Number(lot.remaining_wt).toFixed(3)} g`);
    }
    if (data.issue_date < lot.purchase_date) throw badRequest('Issue date cannot be before the lot purchase date');
    let job_no = data.job_no;
    if (!job_no) {
      const fy = financialYear(data.issue_date);
      job_no = `JW/${await nextSeq(trx, userId, 'job', fy)}/${fy}`;
    }
    await deductFromLot(trx, userId, lot, wt);
    const [id] = await trx('karigar_jobs').insert({
      user_id: userId,
      karigar_id: data.karigar_id,
      lot_id: lot.id,
      job_no,
      issue_date: data.issue_date,
      due_date: data.due_date,
      purity: data.purity,
      issued_wt: wt,
      fine_issued: fineWeight(wt, lot.purity),
      labour_rate: data.labour_rate,
      wastage_pct: data.wastage_pct,
      description: data.description,
      status: 'open',
    });
    return { id, job_no };
  });
}

/** Receive a finished ornament against a job: creates inventory with source=karigar. */
export async function receiveAgainstJob(conn, userId, jobId, data) {
  return withTransaction(conn, async (trx) => {
    const job = await trx('karigar_jobs').where({ id: jobId, user_id: userId }).forUpdate().first();
    if (!job) throw notFound('Karigar job');
    if (job.status !== 'open') throw conflict('This job is closed');
    if (data.received_date < job.issue_date) throw badRequest('Receipt date cannot be before the issue date');
    const net_wt = round3(data.gross_wt - data.stone_wt);
    const { fine_wt, wastage_fine } = receiptFine({ net_wt, purity: job.purity, wastage_pct: job.wastage_pct });
    const prev = await trx('karigar_receipts').where({ job_id: jobId, user_id: userId }).sum({ f: 'fine_wt' }).first();
    const receivedSoFar = round3(prev?.f || 0);
    if (round3(receivedSoFar + fine_wt) > round3(job.fine_issued)) {
      throw conflict(
        `Fine gold received (${round3(receivedSoFar + fine_wt).toFixed(3)} g) would exceed fine gold issued (${Number(job.fine_issued).toFixed(3)} g)`
      );
    }
    const { received_date, ...ornData } = data;
    const orn = await createOrnament(
      trx,
      userId,
      { ...ornData, purity: job.purity, net_wt },
      { source: 'karigar', karigar_job_id: jobId }
    );
    const labour_amount = round2(net_wt * job.labour_rate);
    const [id] = await trx('karigar_receipts').insert({
      user_id: userId,
      job_id: jobId,
      ornament_id: orn.id,
      received_date,
      net_wt,
      purity: job.purity,
      fine_wt,
      wastage_fine,
      labour_amount,
    });
    return { id, ornament_id: orn.id, fine_wt, wastage_fine, labour_amount };
  });
}

export async function closeJob(conn, userId, jobId) {
  const n = await conn('karigar_jobs').where({ id: jobId, user_id: userId }).update({ status: 'closed', updated_at: conn.fn.now() });
  if (!n) throw notFound('Karigar job');
  return { id: jobId, status: 'closed' };
}

/** Karigar ledger: jobs, receipts, balance owed and labour bill with GST. */
export async function karigarLedger(conn, userId, karigarId, { from, to } = {}) {
  const karigar = await getKarigar(conn, userId, karigarId);
  const jq = conn('karigar_jobs').where({ user_id: userId, karigar_id: karigarId }).orderBy('issue_date');
  if (from) jq.andWhere('issue_date', '>=', from);
  if (to) jq.andWhere('issue_date', '<=', to);
  const jobs = await jq;
  const jobIds = jobs.map((j) => j.id);
  const receipts = jobIds.length
    ? await conn('karigar_receipts as r')
        .join('ornaments as o', 'o.id', 'r.ornament_id')
        .join('karigar_jobs as j', 'j.id', 'r.job_id')
        .whereIn('r.job_id', jobIds)
        .andWhere('r.user_id', userId)
        .orderBy('r.received_date')
        .select('r.*', 'o.tag_no', 'o.category', 'j.job_no')
    : [];
  const entries = [
    ...jobs.map((j) => ({ date: j.issue_date, type: 'issue', ref: j.job_no, purity: j.purity, weight: j.issued_wt, fine_in: 0, fine_out: j.fine_issued, wastage: 0, labour: 0 })),
    ...receipts.map((r) => ({ date: r.received_date, type: 'receipt', ref: `${r.job_no} · ${r.tag_no}`, purity: r.purity, weight: r.net_wt, fine_in: r.fine_wt, fine_out: 0, wastage: r.wastage_fine, labour: r.labour_amount })),
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.type === 'issue' ? -1 : 1));
  let running = 0;
  for (const e of entries) {
    running = round3(running + e.fine_out - e.fine_in - e.wastage);
    e.balance = running;
  }
  return { karigar, jobs, receipts, entries, summary: karigarBalance(jobs, receipts), bill: labourBill(receipts) };
}
