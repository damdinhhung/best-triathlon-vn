// Điền races.event_date cho các giải chưa có ngày.
// API kết quả toàn giải không trả về ngày, nên lấy wtc_eventdate từ seasonpoints của một VĐV đã thi giải đó.
//   node src/workers/backfill-event-dates.js

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });
const { delay, fetchSeasonResults } = require('./lib/ironman-sync');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const LOG_FILE = path.join(__dirname, '../../..', 'SYNC_STATUS.md');
const MAX_ATHLETES_PER_RACE = 3;

function log(msg) {
  const timestamp = new Date().toISOString();
  const line = `- [${timestamp}] ${msg}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, line + '\n');
}

async function run() {
  log('========================================');
  const { data: races, error } = await supabase.from('races')
    .select('id, race_name, race_year, ironman_event_id')
    .is('event_date', null)
    .not('ironman_event_id', 'is', null);
  if (error) throw new Error(error.message);
  log(`Backfill event_date: ${races.length} races without date`);

  let filled = 0;
  const missing = [];
  for (const race of races) {
    const { data: results } = await supabase.from('results')
      .select('athletes!inner(ironman_contact_id)')
      .eq('race_id', race.id)
      .not('athletes.ironman_contact_id', 'is', null)
      .limit(MAX_ATHLETES_PER_RACE);

    let eventDate = null;
    for (const r of results || []) {
      try {
        const seasonResults = await fetchSeasonResults(race.race_year, r.athletes.ironman_contact_id);
        const match = seasonResults.find(res => (res['_wtc_eventid_value'] || '').toLowerCase() === race.ironman_event_id.toLowerCase());
        if (match?.wtc_eventdate) eventDate = match.wtc_eventdate.slice(0, 10);
      } catch (err) {
        log(`  ERROR ${race.race_name}: ${err.message}`);
      }
      await delay(1500 + Math.random() * 1000);
      if (eventDate) break;
    }

    if (eventDate) {
      const { error: updError } = await supabase.from('races').update({ event_date: eventDate }).eq('id', race.id);
      if (updError) { log(`  ERROR updating ${race.race_name}: ${updError.message}`); missing.push(race.race_name); }
      else filled++;
    } else {
      missing.push(race.race_name);
    }
    if ((filled + missing.length) % 50 === 0) log(`  ... ${filled + missing.length}/${races.length} races checked, ${filled} filled.`);
  }

  log(`Backfill DONE: ${filled} filled, ${missing.length} without date.`);
  if (missing.length) log(`  Không tìm được ngày: ${missing.join(' | ')}`);
}

run().catch(err => {
  log(`FATAL ERROR: ${err.message}`);
  process.exit(1);
});
