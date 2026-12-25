const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function checkPB() {
  const { data: athletes } = await supabase
    .from('athletes')
    .select('*')
    .ilike('full_name', '%NGHIA NGUYEN%');

  console.log('Athletes found:', athletes);
  if (!athletes || athletes.length === 0) return;

  const athleteId = athletes[0].id;
  const { data: results } = await supabase
    .from('results')
    .select('*, races(race_name, race_year, distance_type, event_date)')
    .eq('athlete_id', athleteId);

  console.log('\nResults for athlete:');
  for (const r of results) {
    console.log(`Race: ${r.races.race_name} | Distance: ${r.races.distance_type} | Time: ${r.time_converted} | Seconds: ${r.time_in_seconds} | Status: ${r.status}`);
  }
}
checkPB();
