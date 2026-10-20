// Cập nhật tăng dần cho năm hiện tại: chỉ thêm VĐV / giải / thành tích CHƯA có trong DB.
//   node src/workers/sync-delta.js          → quét từng VĐV VN, ghi kế hoạch ra sync-delta-plan.json (KHÔNG ghi DB)
//   node src/workers/sync-delta.js --apply  → ghi kế hoạch đã duyệt vào DB (không gọi lại API Ironman)
// Danh sách VĐV = bảng xếp hạng VN của năm + VĐV đã có thành tích năm đó trong DB (phòng khi bảng xếp hạng thiếu).

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local' });
const { classifyDistance, delay, fetchRanking, fetchSeasonResults, buildResultRow } = require('./lib/ironman-sync');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const YEAR = Number(process.env.SYNC_YEAR) || new Date().getFullYear();
const LOG_FILE = path.join(__dirname, '../../..', 'SYNC_STATUS.md');
const PLAN_FILE = path.join(__dirname, '../..', 'sync-delta-plan.json');

function log(msg) {
  const timestamp = new Date().toISOString();
  const line = `- [${timestamp}] ${msg}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, line + '\n');
}

// Supabase giới hạn 1000 row mỗi lần select → phân trang
async function fetchAll(buildQuery) {
  let rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await buildQuery().range(from, from + 999);
    if (error) throw new Error(error.message);
    rows = rows.concat(data);
    if (data.length < 1000) return rows;
  }
}

async function getCounts() {
  const { count: athletes } = await supabase.from('athletes').select('*', { count: 'exact', head: true });
  const { count: races } = await supabase.from('races').select('*', { count: 'exact', head: true });
  const { count: results } = await supabase.from('results').select('*', { count: 'exact', head: true });
  return { athletes, races, results };
}

async function scan() {
  log('========================================');
  log(`Delta sync SCAN for ${YEAR} (dry-run, không ghi DB)`);

  const { athletes: ranking, totalCount } = await fetchRanking(YEAR);
  log(`Ranking ${YEAR}: ${ranking.length}/${totalCount} rows.`);

  const dbAthletes = await fetchAll(() => supabase.from('athletes').select('id, full_name, ironman_contact_id').not('ironman_contact_id', 'is', null));
  const dbRaces = await fetchAll(() => supabase.from('races').select('id, race_year, ironman_event_id'));
  const dbResults = await fetchAll(() => supabase.from('results').select('athlete_id, race_id, source_rank_id'));

  const athleteByContact = new Map(dbAthletes.map(a => [a.ironman_contact_id.toLowerCase(), a]));
  const raceByEvent = new Map(dbRaces.filter(r => r.ironman_event_id).map(r => [r.ironman_event_id.toLowerCase(), r]));
  const knownSourceIds = new Set(dbResults.filter(r => r.source_rank_id).map(r => r.source_rank_id.toLowerCase()));

  // Danh sách VĐV cần quét
  const targets = new Map();
  for (const item of ranking) {
    const key = item.ContactId.toLowerCase();
    if (targets.has(key)) continue;
    const db = athleteByContact.get(key);
    targets.set(key, {
      contact_id: db ? db.ironman_contact_id : item.ContactId,
      athlete_id: db ? db.id : null,
      full_name: db ? db.full_name : item.athlete,
      country_code: item.CountryISO2,
      gender: item.Gender
    });
  }
  const raceIdsOfYear = new Set(dbRaces.filter(r => r.race_year === YEAR).map(r => r.id));
  const athletesWithYearResults = new Set(dbResults.filter(r => raceIdsOfYear.has(r.race_id)).map(r => r.athlete_id));
  let dbOnly = 0;
  for (const a of dbAthletes) {
    const key = a.ironman_contact_id.toLowerCase();
    if (athletesWithYearResults.has(a.id) && !targets.has(key)) {
      targets.set(key, { contact_id: a.ironman_contact_id, athlete_id: a.id, full_name: a.full_name });
      dbOnly++;
    }
  }
  const list = [...targets.values()];
  log(`Athletes to scan: ${list.length} (ranking ${list.length - dbOnly} + DB-only ${dbOnly}), new athletes in ranking: ${list.filter(t => !t.athlete_id).length}`);

  const newResults = [];
  const failed = [];

  async function scanAthlete(target) {
    const raceResults = await fetchSeasonResults(YEAR, target.contact_id);
    for (const res of raceResults) {
      const eventId = res['_wtc_eventid_value'];
      const row = buildResultRow(null, null, res);
      if (!eventId || !row.source_rank_id) continue;
      if (knownSourceIds.has(row.source_rank_id.toLowerCase())) continue;
      const raceName = res['_wtc_eventid_value_formatted'] || `${YEAR} Unknown Race`;
      newResults.push({
        athlete: target,
        race: {
          ironman_event_id: eventId,
          race_name: raceName,
          event_date: res.wtc_eventdate || null,
          distance_type: classifyDistance(raceName, res),
          in_db: raceByEvent.has(eventId.toLowerCase())
        },
        row
      });
    }
  }

  let processed = 0;
  for (const target of list) {
    try {
      await scanAthlete(target);
    } catch (err) {
      failed.push(target);
      log(`  ERROR scanning ${target.full_name}: ${err.message}`);
    }
    processed++;
    if (processed % 50 === 0) log(`  ... ${processed}/${list.length} scanned, ${newResults.length} new results so far.`);
    await delay(2000 + Math.random() * 2000);
  }

  // Thử lại một lần cho các VĐV lỗi
  const stillFailed = [];
  for (const target of failed) {
    await delay(10000);
    try {
      await scanAthlete(target);
      log(`  Retry OK: ${target.full_name}`);
    } catch (err) {
      stillFailed.push(target.full_name);
      log(`  Retry FAILED: ${target.full_name}: ${err.message}`);
    }
  }

  const plan = { year: YEAR, scannedAt: new Date().toISOString(), scanned: list.length, failed: stillFailed, newResults };
  fs.writeFileSync(PLAN_FILE, JSON.stringify(plan, null, 2));

  const newAthletes = new Set(newResults.filter(r => !r.athlete.athlete_id).map(r => r.athlete.contact_id));
  const newRaces = new Set(newResults.filter(r => !r.race.in_db).map(r => r.race.ironman_event_id));
  log(`SCAN DONE: ${newResults.length} new results, ${newRaces.size} new races, ${newAthletes.size} new athletes, ${stillFailed.length} failed.`);
  log(`Plan saved to ${path.basename(PLAN_FILE)} — review rồi chạy lại với --apply.`);
}

async function apply() {
  const plan = JSON.parse(fs.readFileSync(PLAN_FILE, 'utf8'));
  log('========================================');
  log(`Delta sync APPLY for ${plan.year}: ${plan.newResults.length} results from plan scanned at ${plan.scannedAt}`);
  const before = await getCounts();

  const athleteIds = new Map();
  const raceIds = new Map();
  let inserted = 0;
  let failedRows = 0;

  for (const { athlete, race, row } of plan.newResults) {
    // VĐV
    let athleteId = athlete.athlete_id || athleteIds.get(athlete.contact_id);
    if (!athleteId) {
      const { data, error } = await supabase.from('athletes').upsert({
        full_name: athlete.full_name,
        ironman_contact_id: athlete.contact_id,
        country_code: athlete.country_code,
        gender: athlete.gender
      }, { onConflict: 'ironman_contact_id' }).select('id').single();
      if (error) { log(`  ERROR upserting athlete ${athlete.full_name}: ${error.message}`); failedRows++; continue; }
      athleteId = data.id;
      athleteIds.set(athlete.contact_id, athleteId);
      log(`  🆕 Athlete: ${athlete.full_name}`);
    }

    // Giải
    let raceId = raceIds.get(race.ironman_event_id);
    if (!raceId) {
      const { data: existing } = await supabase.from('races').select('id').eq('ironman_event_id', race.ironman_event_id).maybeSingle();
      if (existing) {
        raceId = existing.id;
      } else {
        const { data, error } = await supabase.from('races').insert({
          race_name: race.race_name,
          race_year: plan.year,
          brand: 'Ironman',
          ironman_event_id: race.ironman_event_id,
          distance_type: race.distance_type
        }).select('id').single();
        if (error) { log(`  ERROR inserting race ${race.race_name}: ${error.message}`); failedRows++; continue; }
        raceId = data.id;
        log(`  🆕 Race: ${race.race_name} (${race.distance_type})`);
      }
      raceIds.set(race.ironman_event_id, raceId);
    }

    // Thành tích — xóa bản ghi cũ không có source_rank_id (dữ liệu import từ file JSON cũ) như lib vẫn làm
    await supabase.from('results').delete()
      .eq('athlete_id', athleteId)
      .eq('race_id', raceId)
      .is('source_rank_id', null);
    const { error } = await supabase.from('results').upsert({ ...row, athlete_id: athleteId, race_id: raceId }, { onConflict: 'source_rank_id' });
    if (error) { log(`  ERROR result ${athlete.full_name} @ ${race.race_name}: ${error.message}`); failedRows++; continue; }
    inserted++;
  }

  const after = await getCounts();
  log(`APPLY DONE: ${inserted} results written, ${failedRows} errors.`);
  log(`  athletes ${before.athletes} → ${after.athletes} | races ${before.races} → ${after.races} | results ${before.results} → ${after.results}`);
}

(process.argv.includes('--apply') ? apply() : scan()).catch(err => {
  log(`FATAL ERROR: ${err.message}`);
  process.exit(1);
});
