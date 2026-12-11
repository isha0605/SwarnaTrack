/** Girvi (gold pledge loans). */
export async function up(knex) {
  await knex.schema.createTable('girvi_loans', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.string('loan_no', 30).notNullable();
    t.integer('customer_id').unsigned().notNullable().references('customers.id');
    t.date('start_date').notNullable();
    t.decimal('principal', 14, 2).notNullable();
    t.decimal('interest_rate_pm', 5, 2).notNullable();
    t.decimal('valuation', 14, 2).notNullable();
    t.decimal('ltv_pct', 6, 2).notNullable();
    t.enu('status', ['active', 'released']).notNullable().defaultTo('active');
    t.date('released_on').nullable();
    t.string('notes', 255).nullable();
    t.timestamps(true, true);
    t.unique(['user_id', 'loan_no'], { indexName: 'uq_girvi_user_no' });
  });

  await knex.schema.createTable('girvi_items', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.integer('loan_id').unsigned().notNullable().references('girvi_loans.id').onDelete('CASCADE');
    t.string('description', 200).notNullable();
    t.enu('purity', ['24K', '22K', '18K', '14K']).notNullable();
    t.decimal('gross_wt', 10, 3).notNullable();
    t.decimal('net_wt', 10, 3).notNullable();
    t.decimal('rate', 12, 2).notNullable();
    t.decimal('value', 14, 2).notNullable();
  });

  await knex.schema.createTable('girvi_payments', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.integer('loan_id').unsigned().notNullable().references('girvi_loans.id').onDelete('CASCADE');
    t.date('paid_on').notNullable();
    t.decimal('amount', 14, 2).notNullable();
    t.decimal('interest_component', 14, 2).notNullable();
    t.decimal('principal_component', 14, 2).notNullable();
    t.enu('mode', ['cash', 'upi', 'bank']).notNullable().defaultTo('cash');
    t.timestamps(true, true);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('girvi_payments');
  await knex.schema.dropTableIfExists('girvi_items');
  await knex.schema.dropTableIfExists('girvi_loans');
}
