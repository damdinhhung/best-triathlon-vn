// Điền races.location (suy ra từ tên giải, xem lib/race-locations.js) cho các giải chưa có địa điểm.
//   node src/workers/backfill-locations.js

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });
const { locationFor } = require('./lib/race-locations');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function run() {
  const { data: races, error } = await supabase.from('races').select('id, race_name, race_year').is('location', null);
  if (error) throw new Error(error.message);

  let filled = 0;
  const unknown = [];
  for (const race of races) {
    const location = locationFor(race.race_name, race.race_year);
    if (!location) { unknown.push(race.race_name); continue; }
    const { error: updError } = await supabase.from('races').update({ location }).eq('id', race.id);
    if (updError) unknown.push(`${race.race_name} (${updError.message})`);
    else filled++;
  }
  console.log(`Backfill location: ${filled}/${races.length} filled.`);
  if (unknown.length) console.log(`Chưa có quy tắc địa điểm: ${unknown.join(' | ')}`);
}

run().catch(err => {
  console.error(`FATAL ERROR: ${err.message}`);
  process.exit(1);
});
