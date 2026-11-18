const { Client } = require('pg');
require('dotenv').config({ path: '.env.local' });

const connectionString = process.env.DATABASE_URL;

const sql = `
  INSERT INTO ironman_danang_2026 (name, country, gender, swim_time, bike_time, run_time, t1_time, t2_time, total_time, race_type)
  SELECT 
    a.full_name, a.country_code, a.gender, 
    r.swim_time, r.bike_time, r.run_time, r.t1_time, r.t2_time, r.time_converted, 
    rc.distance_type
  FROM results r
  JOIN athletes a ON r.athlete_id = a.id
  JOIN races rc ON r.race_id = rc.id
  WHERE rc.race_name IN ('2026 IRONMAN Vietnam', '2026 IRONMAN 70.3 Da Nang');
`;

async function insertData() {
  const client = new Client({ connectionString });
  try {
    console.log('Connecting to Supabase...');
    await client.connect();
    console.log('Executing INSERT query...');
    const res = await client.query(sql);
    console.log(`Success! Inserted ${res.rowCount} rows into ironman_danang_2026.`);
  } catch (err) {
    console.error('Error inserting data:', err);
  } finally {
    await client.end();
  }
}

insertData();
