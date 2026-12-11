/** Approval memos, sales (with old-gold exchange) and sale payments. */
export async function up(knex) {
  await knex.schema.createTable('memos', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.string('memo_no', 30).notNullable();
    t.integer('customer_id').unsigned().notNullable().references('customers.id');
    t.date('issue_date').notNullable();
    t.date('due_date').notNullable();
    t.enu('status', ['active', 'returned', 'converted']).notNullable().defaultTo('active');
    t.string('notes', 255).nullable();
    t.timestamps(true, true);
    t.unique(['user_id', 'memo_no'], { indexName: 'uq_memo_user_no' });
  });

  await knex.schema.createTable('sales', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.integer('customer_id').unsigned().notNullable().references('customers.id');
    t.integer('memo_id').unsigned().nullable().references('memos.id');
    t.date('sale_date').notNullable();
    t.enu('payment_mode', ['cash', 'online']).notNullable();
    t.string('fy', 7).notNullable();
    t.integer('invoice_seq').unsigned().notNullable();
    t.string('invoice_no', 40).notNullable();
    t.boolean('is_interstate').notNullable().defaultTo(false);
    t.string('place_of_supply', 60).notNullable();
    t.decimal('gold_value', 14, 2).notNullable();
    t.decimal('making_total', 14, 2).notNullable();
    t.decimal('stone_total', 14, 2).notNullable();
    t.decimal('taxable_value', 14, 2).notNullable();
    t.decimal('gst_rate', 5, 2).notNullable();
    t.decimal('cgst', 14, 2).notNullable().defaultTo(0);
    t.decimal('sgst', 14, 2).notNullable().defaultTo(0);
    t.decimal('igst', 14, 2).notNullable().defaultTo(0);
    t.decimal('invoice_total', 14, 2).notNullable();
    t.decimal('old_gold_value', 14, 2).notNullable().defaultTo(0);
    t.decimal('round_off', 6, 2).notNullable().defaultTo(0);
    t.decimal('net_payable', 14, 2).notNullable();
    t.decimal('paid_amount', 14, 2).notNullable().defaultTo(0);
    t.enu('payment_status', ['unpaid', 'partial', 'paid']).notNullable().defaultTo('unpaid');
    t.string('notes', 255).nullable();
    t.timestamps(true, true);
    // Gap-free numbering: one sequence per shop, payment mode and financial year
    t.unique(['user_id', 'payment_mode', 'fy', 'invoice_seq'], { indexName: 'uq_sale_invoice_seq' });
    t.unique(['user_id', 'invoice_no'], { indexName: 'uq_sale_invoice_no' });
    t.index(['user_id', 'sale_date']);
  });

  await knex.schema.createTable('sale_items', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.integer('sale_id').unsigned().notNullable().references('sales.id').onDelete('CASCADE');
    t.enu('item_type', ['ornament', 'bullion']).notNullable();
    t.integer('ornament_id').unsigned().nullable().references('ornaments.id');
    t.integer('lot_id').unsigned().nullable().references('bullion_lots.id');
    t.string('description', 200).notNullable();
    t.string('hsn', 8).notNullable();
    t.string('huid', 6).nullable();
    t.enu('purity', ['24K', '22K', '18K', '14K']).notNullable();
    t.decimal('gross_wt', 12, 3).notNullable();
    t.decimal('net_wt', 12, 3).notNullable();
    t.decimal('rate', 12, 2).notNullable();
    t.decimal('gold_value', 14, 2).notNullable();
    t.string('making_type', 10).nullable();
    t.decimal('making_value', 12, 2).notNullable().defaultTo(0);
    t.decimal('making_charge', 14, 2).notNullable().defaultTo(0);
    t.decimal('stone_value', 14, 2).notNullable().defaultTo(0);
    t.decimal('line_total', 14, 2).notNullable();
  });

  await knex.schema.createTable('sale_old_gold', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.integer('sale_id').unsigned().notNullable().references('sales.id').onDelete('CASCADE');
    t.string('description', 200).notNullable();
    t.decimal('gross_wt', 12, 3).notNullable();
    t.decimal('touch_pct', 6, 2).notNullable();
    t.decimal('fine_wt', 12, 3).notNullable();
    t.decimal('rate', 12, 2).notNullable();
    t.decimal('value', 14, 2).notNullable();
  });

  await knex.schema.createTable('sale_payments', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.integer('sale_id').unsigned().notNullable().references('sales.id').onDelete('CASCADE');
    t.decimal('amount', 14, 2).notNullable();
    t.date('paid_on').notNullable();
    t.enu('mode', ['cash', 'card', 'upi', 'bank', 'cheque']).notNullable().defaultTo('cash');
    t.string('reference', 80).nullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('memo_items', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.integer('memo_id').unsigned().notNullable().references('memos.id').onDelete('CASCADE');
    t.integer('ornament_id').unsigned().notNullable().references('ornaments.id');
    t.enu('status', ['on_memo', 'returned', 'converted']).notNullable().defaultTo('on_memo');
    t.integer('sale_id').unsigned().nullable().references('sales.id');
    t.date('closed_on').nullable();
    t.timestamps(true, true);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('memo_items');
  await knex.schema.dropTableIfExists('sale_payments');
  await knex.schema.dropTableIfExists('sale_old_gold');
  await knex.schema.dropTableIfExists('sale_items');
  await knex.schema.dropTableIfExists('sales');
  await knex.schema.dropTableIfExists('memos');
}
