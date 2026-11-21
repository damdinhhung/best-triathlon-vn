// Logic sync dùng chung cho cả sync-all-years.js (quét lịch sử thủ công)
// và weekly-sync.js (quét năm hiện tại, chạy tự động hàng tuần).

const COUNTRY = 'Vietnam';

function classifyDistance(raceName, res) {
  // Nếu API báo không có quãng đường bơi/đạp (chỉ chạy) thì đây không phải triathlon
  // (vd: City2Surf từng bị gán nhầm '140.6' vì tên không khớp từ khóa loại trừ nào bên dưới).
  // Chỉ áp dụng cho kết quả hoàn thành — DNS/DNF/DQ cũng không có quãng đường nhưng giải vẫn là triathlon.
  const finished = res && !res.wtc_dnf && !res.wtc_dns && !res.wtc_dq;
  if (finished && !res.wtc_swimdistancecompleted && !res.wtc_bikedistancecompleted) return 'other';
  if (raceName.toLowerCase().includes('marathon') || raceName.toLowerCase().includes('runs') || raceName.includes('5150') || raceName.toLowerCase().includes('sprint')) return 'other';
  if (raceName.includes('70.3')) return '70.3';
  return '140.6';
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Fetch JSON có timeout + retry. Khi bị rate limit, API trả về trang HTML thay vì JSON.
async function fetchJsonWithRetry(url, retries = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);
      const body = await response.text();
      if (body.trimStart().startsWith('<')) throw new Error(`API returned HTML (rate limited?). Status: ${response.status}`);
      return JSON.parse(body);
    } catch (err) {
      if (attempt >= retries) throw err;
      await delay(Math.pow(2, attempt) * 5000); // 10s, 20s
    }
  }
}

// Lấy toàn bộ bảng xếp hạng VN của một năm.
// Lưu ý: API đánh số trang từ 0 — bắt đầu từ page=1 sẽ mất trang đầu (nhóm VĐV điểm cao nhất).
async function fetchRanking(year) {
  const pageSize = 1000;
  let all = [];
  let totalCount = 0;
  for (let page = 0; ; page++) {
    const url = `https://labs-v2.competitor.com/api/ranks?seasonsname=${year}%20Overall&country=${COUNTRY}&agegroup=All&page=${page}&pageSize=${pageSize}`;
    const result = await fetchJsonWithRetry(url);
    const data = result.resultsJson?.data || [];
    totalCount = result.resultsJson?.totalCount || 0;
    all = all.concat(data);
    if (data.length === 0 || all.length >= totalCount) break;
  }
  return { athletes: all, totalCount };
}

function fetchSeasonResults(year, contactId) {
  return fetchJsonWithRetry(`https://labs-v2.competitor.com/api/seasonpoints?season=${year}%20Overall&contact=${contactId}`)
    .then(result => (result.resultsJson?.value || []).flatMap(season => season.wtc_seasonpoints_result || []));
}

function buildResultRow(athleteId, raceId, res) {
  return {
    athlete_id: athleteId,
    race_id: raceId,
    source_rank_id: res.wtc_seasonpointid || res.wtc_resultid,
    time_converted: res.wtc_finishtimeformatted,
    time_in_seconds: res.wtc_finishtime,
    status: res.wtc_dnf ? 'DNF' : (res.wtc_dns ? 'DNS' : (res.wtc_dq ? 'DQ' : 'FINISHER')),
    points: res.wtc_points,
    age_group: res['_wtc_agegroupid_value_formatted'],
    age_group_rank: res.wtc_finishrankgroup,
    gender_rank: res.wtc_finishrankgender,
    swim_time: res.wtc_swimtimeformatted,
    bike_time: res.wtc_biketimeformatted,
    run_time: res.wtc_runtimeformatted,
    t1_time: res.wtc_transition1timeformatted,
    t2_time: res.wtc_transitiontime2formatted,
    swim_rank: res.wtc_swimrankgroup,
    bike_rank: res.wtc_bikerankgroup,
    run_rank: res.wtc_runrankgroup,
    // seasonpoints thường không có số áo, kết quả toàn giải thì có — chỉ ghi khi có để không xóa BIB đã lưu
    ...(res.wtc_bibnumber != null && { bib: String(res.wtc_bibnumber) })
  };
}

async function syncAthletesForYear(supabase, log, year) {
  log(`PASS 1: Fetching athlete list for ${year}...`);
  let newAthletes = 0;
  let ranking;
  try {
    ranking = await fetchRanking(year);
  } catch (err) {
    log(`ERROR fetching ranking for ${year}: ${err.message}`);
    return 0;
  }

  for (const item of ranking.athletes) {
    const { data } = await supabase.from('athletes').upsert({
      full_name: item.athlete,
      ironman_contact_id: item.ContactId,
      country_code: item.CountryISO2,
      gender: item.Gender
    }, { onConflict: 'ironman_contact_id' }).select();
    if (data && data.length > 0) newAthletes++;
  }

  log(`PASS 1 DONE for ${year}: ${ranking.totalCount} athletes found, ${newAthletes} upserted.`);
  return ranking.totalCount;
}

async function syncDetailedResultsForYear(supabase, log, year) {
  log(`PASS 2: Deep Sync detailed results for ${year}...`);

  // Lấy danh sách VĐV có ContactId (vượt qua giới hạn 1000 row của Supabase bằng phân trang)
  let allAthletes = [];
  let from = 0;
  let to = 999;
  let hasMore = true;

  while (hasMore) {
    const { data: athletesChunk, error } = await supabase
      .from('athletes')
      .select('id, full_name, ironman_contact_id')
      .not('ironman_contact_id', 'is', null)
      .range(from, to);

    if (error) {
      log(`Error fetching athletes: ${error.message}`);
      break;
    }

    if (athletesChunk && athletesChunk.length > 0) {
      allAthletes = allAthletes.concat(athletesChunk);
      from += 1000;
      to += 1000;
    } else {
      hasMore = false;
    }
  }

  log(`PASS 2: Deep Sync detailed results for ${year}... (Total athletes to check: ${allAthletes.length})`);

  let processed = 0;
  let errors = 0;
  let resultsInserted = 0;

  for (const athlete of allAthletes) {
    try {
      const raceResults = await fetchSeasonResults(year, athlete.ironman_contact_id);

      for (const res of raceResults) {
        const raceName = res['_wtc_eventid_value_formatted'] || `${year} Unknown Race`;
        const eventId = res['_wtc_eventid_value'];
        if (!eventId) continue;

        // Ensure Race exists
        let raceId;
        const { data: existingRace } = await supabase.from('races').select('id').eq('ironman_event_id', eventId).maybeSingle();

        if (existingRace) {
          raceId = existingRace.id;
        } else {
          const distanceType = classifyDistance(raceName, res);
          const { data: newRace } = await supabase.from('races').insert({
            race_name: raceName,
            race_year: year,
            brand: 'Ironman',
            ironman_event_id: eventId,
            distance_type: distanceType,
            event_date: res.wtc_eventdate ? res.wtc_eventdate.slice(0, 10) : null
          }).select().single();
          raceId = newRace?.id;
        }
        if (!raceId) continue;

        // Upsert Result
        const row = buildResultRow(athlete.id, raceId, res);
        if (!row.source_rank_id) continue;

        // Xóa kết quả cũ nếu có (bản ghi từ file JSON cũ ko có source_rank_id)
        await supabase.from('results').delete()
          .eq('athlete_id', athlete.id)
          .eq('race_id', raceId)
          .is('source_rank_id', null);

        const { error: resError } = await supabase.from('results').upsert(row, { onConflict: 'source_rank_id' });

        if (!resError) resultsInserted++;
      }
      processed++;
      if (processed % 10 === 0) {
        log(`  ... ${year}: ${processed}/${allAthletes.length} athletes processed, ${resultsInserted} results so far.`);
      }
      // Throttle: nghỉ 2-3 giây ngẫu nhiên để tránh bị chặn hoàn toàn khi quét diện rộng
      await delay(2000 + Math.random() * 2000);
    } catch (err) {
      errors++;
      if (errors <= 5) {
        log(`  ERROR syncing ${athlete.full_name} for ${year}: ${err.message}`);
      }
    }
  }

  log(`PASS 2 DONE for ${year}: ${processed} athletes processed, ${resultsInserted} results inserted, ${errors} errors.`);
  return { processed, errors, resultsInserted };
}

module.exports = {
  COUNTRY, classifyDistance, delay, fetchJsonWithRetry, fetchRanking, fetchSeasonResults, buildResultRow,
  syncAthletesForYear, syncDetailedResultsForYear
};
