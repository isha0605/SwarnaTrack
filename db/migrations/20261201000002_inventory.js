/** Ornament inventory, bullion lots and supplier payments. */
export async function up(knex) {
  await knex.schema.createTable('bullion_lots', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.string('lot_no', 40).notNullable();
    t.string('supplier_name', 160).notNullable();
    t.enu('purity', ['24K', '22K', '18K', '14K']).notNullable();
    t.decimal('total_wt', 12, 3).notNullable();
    t.decimal('remaining_wt', 12, 3).notNullable();
    t.decimal('cost_per_gram', 12, 2).notNullable();
    t.decimal('total_cost', 14, 2).notNullable();
    t.decimal('paid_amount', 14, 2).notNullable().defaultTo(0);
    t.enu('payment_status', ['unpaid', 'partial', 'paid']).notNullable().defaultTo('unpaid');
    t.date('purchase_date').notNullable();
    t.date('due_date').nullable();
    t.string('notes', 255).nullable();
    t.timestamps(true, true);
    t.unique(['user_id', 'lot_no'], { indexName: 'uq_lot_user_lotno' });
  });
  // Stock can never go negative, whatever the application does.
  await knex.raw(
    'ALTER TABLE bullion_lots ADD CONSTRAINT chk_lot_remaining CHECK (remaining_wt >= 0 AND remaining_wt <= total_wt)'
  );

  await knex.schema.createTable('supplier_payments', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.integer('lot_id').unsigned().notNullable().references('bullion_lots.id').onDelete('CASCADE');
    t.decimal('amount', 14, 2).notNullable();
    t.date('paid_on').notNullable();
    t.enu('mode', ['cash', 'bank', 'upi', 'cheque', 'metal']).notNullable().defaultTo('bank');
    t.string('reference', 80).nullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('karigars', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.string('name', 160).notNullable();
    t.string('phone', 20).nullable();
    t.string('address', 255).nullable();
    t.string('gstin', 15).nullable();
    t.string('speciality', 120).nullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('karigar_jobs', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.integer('karigar_id').unsigned().notNullable().references('karigars.id').onDelete('CASCADE');
    t.integer('lot_id').unsigned().notNullable().references('bullion_lots.id');
    t.string('job_no', 40).notNullable();
    t.date('issue_date').notNullable();
    t.date('due_date').nullable();
    t.enu('purity', ['24K', '22K', '18K', '14K']).notNullable();
    t.decimal('issued_wt', 12, 3).notNullable();
    t.decimal('fine_issued', 12, 3).notNullable();
    t.decimal('labour_rate', 10, 2).notNullable();
    t.decimal('wastage_pct', 5, 2).notNullable().defaultTo(0);
    t.enu('status', ['open', 'closed']).notNullable().defaultTo('open');
    t.string('description', 255).nullable();
    t.timestamps(true, true);
    t.unique(['user_id', 'job_no'], { indexName: 'uq_job_user_jobno' });
  });

  await knex.schema.createTable('ornaments', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.string('tag_no', 30).notNullable();
    t.string('huid', 6).notNullable();
    t.string('name', 160).nullable();
    t.string('category', 40).notNullable();
    t.enu('purity', ['24K', '22K', '18K', '14K']).notNullable();
    t.decimal('gross_wt', 10, 3).notNullable();
    t.decimal('stone_wt', 10, 3).notNullable().defaultTo(0);
    t.decimal('net_wt', 10, 3).notNullable();
    t.enu('making_type', ['per_gram', 'percent', 'fixed']).notNullable();
    t.decimal('making_value', 12, 2).notNullable().defaultTo(0);
    t.decimal('stone_value', 12, 2).notNullable().defaultTo(0);
    t.enu('status', ['in_stock', 'on_memo', 'sold']).notNullable().defaultTo('in_stock');
    t.enu('source', ['purchase', 'karigar', 'opening']).notNullable().defaultTo('purchase');
    t.integer('karigar_job_id').unsigned().nullable().references('karigar_jobs.id');
    t.timestamps(true, true);
    t.unique(['user_id', 'tag_no'], { indexName: 'uq_orn_user_tag' });
    // HUID is a national BIS identifier; uniqueness is enforced per shop so one
    // shop cannot learn which HUIDs another shop holds.
    t.unique(['user_id', 'huid'], { indexName: 'uq_orn_user_huid' });
    t.index(['user_id', 'status', 'purity', 'category']);
  });
  await knex.raw(
    'ALTER TABLE ornaments ADD CONSTRAINT chk_orn_weights CHECK (gross_wt > 0 AND stone_wt >= 0 AND net_wt > 0 AND net_wt = gross_wt - stone_wt)'
  );

  await knex.schema.createTable('karigar_receipts', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.integer('job_id').unsigned().notNullable().references('karigar_jobs.id').onDelete('CASCADE');
    t.integer('ornament_id').unsigned().notNullable().references('ornaments.id');
    t.date('received_date').notNullable();
    t.decimal('net_wt', 10, 3).notNullable();
    t.enu('purity', ['24K', '22K', '18K', '14K']).notNullable();
    t.decimal('fine_wt', 10, 3).notNullable();
    t.decimal('wastage_fine', 10, 3).notNullable();
    t.decimal('labour_amount', 12, 2).notNullable();
    t.timestamps(true, true);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('karigar_receipts');
  await knex.schema.dropTableIfExists('ornaments');
  await knex.schema.dropTableIfExists('karigar_jobs');
  await knex.schema.dropTableIfExists('karigars');
  await knex.schema.dropTableIfExists('supplier_payments');
  await knex.schema.dropTableIfExists('bullion_lots');
}
