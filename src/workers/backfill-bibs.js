// Điền results.bib (số áo) cho các thành tích chưa có BIB.
// Với mỗi giải có ironman_event_id: tải kết quả toàn giải (1 request), ghép theo wtc_resultid = source_rank_id.
//   node src/workers/backfill-bibs.js

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });
const { delay, fetchJsonWithRetry } = require('./lib/ironman-sync');

const LOG_FILE = path.join(__dirname, '../../..', 'SYNC_STATUS.md');

function log(msg) {
  const timestamp = new Date().toISOString();
  const line = `- [${timestamp}] ${msg}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, line + '\n');
}

async function run() {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  log('========================================');

  const { rows: races } = await db.query(`
    SELECT r.id, r.race_name, r.ironman_event_id
    FROM races r
    WHERE r.ironman_event_id IS NOT NULL
      AND EXISTS (SELECT 1 FROM results x WHERE x.race_id = r.id AND x.bib IS NULL AND x.source_rank_id IS NOT NULL)
    ORDER BY r.event_date DESC NULLS LAST`);
  log(`Backfill BIB: ${races.length} races with results missing BIB`);

  let updated = 0;
  let checked = 0;
  const failed = [];
  for (const race of races) {
    try {
      const result = await fetchJsonWithRetry(`https://labs-v2.competitor.com/api/results?wtc_eventid=${race.ironman_event_id}`);
      const rows = (result.resultsJson?.value || []).filter(r => r.wtc_resultid && r.wtc_bibnumber != null);
      if (rows.length) {
        const res = await db.query(`
          UPDATE results x SET bib = v.bib
          FROM unnest($1::text[], $2::text[]) AS v(source_id, bib)
          WHERE x.race_id = $3 AND x.bib IS NULL AND lower(x.source_rank_id) = lower(v.source_id)`,
          [rows.map(r => r.wtc_resultid), rows.map(r => String(r.wtc_bibnumber)), race.id]);
        updated += res.rowCount;
      }
    } catch (err) {
      failed.push(race.race_name);
      log(`  ERROR ${race.race_name}: ${err.message}`);
    }
    checked++;
    if (checked % 50 === 0) log(`  ... ${checked}/${races.length} races, ${updated} BIBs filled.`);
    await delay(1500 + Math.random() * 1000);
  }

  const { rows: [left] } = await db.query('SELECT count(*) FILTER (WHERE bib IS NULL) AS missing, count(*) AS total FROM results');
  log(`Backfill BIB DONE: ${updated} filled, ${failed.length} races failed; results without BIB: ${left.missing}/${left.total}.`);
  await db.end();
}

run().catch(err => {
  log(`FATAL ERROR: ${err.message}`);
  process.exit(1);
});
