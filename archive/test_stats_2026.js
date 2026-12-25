const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data: races, error } = await supabase
    .from('races')
    .select('id, race_name, distance_type')
    .in('race_name', ['2026 IRONMAN Vietnam', '2026 IRONMAN 70.3 Da Nang']);

  for (const race of races) {
    console.log(`\nStats for: ${race.race_name} (Distance: ${race.distance_type})`);
    
    let allResults = [];
    let page = 0;
    while(true) {
        const { data: results, error: resErr } = await supabase
            .from('results')
            .select('status')
            .eq('race_id', race.id)
            .range(page*1000, (page+1)*1000 - 1);
        
        if (resErr) {
            console.error('Error fetching results:', resErr);
            break;
        }
        if (results.length === 0) break;
        allResults = allResults.concat(results);
        if (results.length < 1000) break;
        page++;
    }

    const stats = {};
    for (const r of allResults) {
        const s = (r.status || 'UNKNOWN').toUpperCase();
        stats[s] = (stats[s] || 0) + 1;
    }
    console.log(stats);
  }
}
run();
