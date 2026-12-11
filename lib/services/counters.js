/**
 * Gap-free document numbering. Must be called INSIDE a transaction: the counter
 * row is locked with SELECT ... FOR UPDATE, so two concurrent sales serialize
 * here, and a rolled-back sale also rolls back its number (no gaps).
 */
export async function nextSeq(trx, userId, docType, fy) {
  await trx.raw(
    'INSERT INTO doc_counters (user_id, doc_type, fy, last_seq) VALUES (?, ?, ?, 0) ON DUPLICATE KEY UPDATE last_seq = last_seq',
    [userId, docType, fy]
  );
  const row = await trx('doc_counters').where({ user_id: userId, doc_type: docType, fy }).forUpdate().first();
  const seq = Number(row.last_seq) + 1;
  await trx('doc_counters').where({ user_id: userId, doc_type: docType, fy }).update({ last_seq: seq });
  return seq;
}
