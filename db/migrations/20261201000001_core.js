/** Users, daily gold rates, customers and the shared document counter. */
export async function up(knex) {
  await knex.schema.createTable('users', (t) => {
    t.increments('id').primary();
    t.string('name', 120).notNullable();
    t.string('email', 190).notNullable().unique();
    t.string('password_hash', 100).notNullable();
    t.string('shop_name', 160).nullable();
    t.timestamps(true, true);
  });

  await knex.schema.createTable('gold_rates', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.date('rate_date').notNullable();
    t.enu('purity', ['24K', '22K', '18K', '14K']).notNullable();
    t.decimal('rate_per_gram', 12, 2).notNullable();
    t.timestamps(true, true);
    t.unique(['user_id', 'rate_date', 'purity'], { indexName: 'uq_rate_user_date_purity' });
  });

  await knex.schema.createTable('customers', (t) => {
    t.increments('id').primary();
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.string('name', 160).notNullable();
    t.string('phone', 20).notNullable();
    t.string('address', 255).nullable();
    t.string('state', 60).notNullable();
    t.string('gstin', 15).nullable();
    t.string('pan', 10).nullable();
    // Only the last 4 digits of Aadhaar are ever stored (UIDAI masking rule)
    t.string('aadhaar_last4', 4).nullable();
    t.enu('customer_type', ['retail', 'retailer']).notNullable().defaultTo('retail');
    t.timestamps(true, true);
    t.index(['user_id', 'name']);
  });

  // Gap-free per-user counters (invoice numbers, memo numbers, loan numbers ...)
  await knex.schema.createTable('doc_counters', (t) => {
    t.integer('user_id').unsigned().notNullable().references('users.id').onDelete('CASCADE');
    t.string('doc_type', 20).notNullable();
    t.string('fy', 7).notNullable();
    t.integer('last_seq').unsigned().notNullable().defaultTo(0);
    t.primary(['user_id', 'doc_type', 'fy']);
  });
}

export async function down(knex) {
  await knex.schema.dropTableIfExists('doc_counters');
  await knex.schema.dropTableIfExists('customers');
  await knex.schema.dropTableIfExists('gold_rates');
  await knex.schema.dropTableIfExists('users');
}
