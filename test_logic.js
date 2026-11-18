const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function testLogic() {
  const athleteId = '96878416-351e-43a2-8518-d181ffad7ad9';
  const { data: results } = await supabase
    .from('results').select('*, races(race_name, race_year, distance_type, event_date)')
    .eq('athlete_id', athleteId);
  
  const filteredResults = (results || []).filter((r) => r.races?.distance_type !== 'other');
  
  filteredResults.sort((a, b) => {
    const dateA = new Date(a.races?.event_date || `${a.races?.race_year}-01-01`).getTime();
    const dateB = new Date(b.races?.event_date || `${b.races?.race_year}-01-01`).getTime();
    return dateB - dateA;
  });

  const finishers = filteredResults.filter((r) => r.status === 'FINISHER' && r.time_in_seconds > 0);
  
  const pb140 = finishers
    .filter((r) => r.races?.distance_type === '140.6')
    .sort((a, b) => a.time_in_seconds - b.time_in_seconds)[0];

  const pb703 = finishers
    .filter((r) => r.races?.distance_type === '70.3')
    .sort((a, b) => a.time_in_seconds - b.time_in_seconds)[0];

  console.log('PB 140.6:', pb140?.time_converted, pb140?.time_in_seconds);
  console.log('PB 70.3:', pb703?.time_converted, pb703?.time_in_seconds);
}

testLogic();
