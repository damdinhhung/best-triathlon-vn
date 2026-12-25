const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });

const connectionString = process.env.DATABASE_URL;

const sql = `
  CREATE TABLE IF NOT EXISTS ironman_danang_2026 (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    country TEXT,
    gender TEXT,
    swim_time TEXT,
    bike_time TEXT,
    run_time TEXT,
    t1_time TEXT,
    t2_time TEXT,
    total_time TEXT,
    race_type TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
`;

async function createTable() {
  const client = new Client({ connectionString });
  try {
    console.log('Connecting to Supabase...');
    await client.connect();
    console.log('Executing SQL to create table ironman_danang_2026...');
    await client.query(sql);
    console.log('Table ironman_danang_2026 created successfully!');
  } catch (err) {
    console.error('Error creating table:', err);
  } finally {
    await client.end();
  }
}

createTable();
