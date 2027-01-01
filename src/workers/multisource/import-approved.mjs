#!/usr/bin/env node
// Nhập plan.json đã duyệt (từ npm run sync:prepare) bằng khóa Supabase trong .env.local.
// Mặc định chỉ kiểm tra. Thêm --apply mới ghi. Chỉ INSERT, không sửa hoặc xóa dòng cũ.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TIMES = ['time_converted', 'swim_time', 'bike_time', 'run_time', 't1_time', 't2_time'];
const same = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();
const day = x => String(x ?? '').slice(0, 10);
const stop = msg => { throw new Error(msg); };

// So kế hoạch với dữ liệu thật vừa đọc. Có một điểm không khớp thì dừng cả đợt.
export function checkPlan(plan, live) {
  if (plan?.version !== 1 || !plan.races?.length || !plan.results?.length) stop('plan.json không hợp lệ hoặc trống.');
  const raceIds = new Map(), newRaces = [], newResults = [], unchanged = [];
  for (const r of plan.races) {
    const known = live.races.find(z => r.id ? z.id === r.id : z.external_race_key === r.external_race_key);
    if (known) {
      if (known.race_name !== r.race_name || day(known.event_date) !== r.event_date || known.distance_type !== r.distance_type) stop('Giải trong DB đã thay đổi: ' + r.race_name);
      raceIds.set(r.external_race_key, known.id);
      continue;
    }
    if (r.id) stop('Không còn thấy giải trong DB: ' + r.race_name);
    if (live.races.some(z => (day(z.event_date) === r.event_date && z.distance_type === r.distance_type) || (same(z.race_name, r.race_name) && Number(z.race_year) === r.race_year))) stop('Giải có thể đã tồn tại: ' + r.race_name);
    const { id: _id, ...row } = r;
    newRaces.push(row);
  }
  const seen = new Set();
  for (const x of plan.results) {
    if (!plan.races.some(r => r.external_race_key === x.race_key)) stop('Kết quả không thuộc giải nào trong kế hoạch: ' + x.name);
    const a = live.athletes.find(z => z.id === x.row.athlete_id);
    if (!a || a.profile_merged_with || !same(a.ironman_contact_id, x.contact_id) || a.full_name !== x.expected_name || a.gender !== x.expected_gender || a.country_code !== 'VN') stop('Hồ sơ VĐV đã thay đổi: ' + x.name);
    const pair = x.race_key + x.row.athlete_id;
    if (seen.has(pair)) stop('Kết quả trùng trong kế hoạch: ' + x.name);
    seen.add(pair);
    const raceId = raceIds.get(x.race_key);
    const old = live.results.filter(z => z.external_result_key === x.row.external_result_key || (raceId && z.race_id === raceId && z.athlete_id === x.row.athlete_id));
    if (!old.length) { newResults.push(x); continue; }
    if (old.length > 1 || old[0].race_id !== raceId || !Object.keys(x.row).every(k => same(old[0][k], x.row[k]))) stop('Kết quả đã có nhưng khác nội dung, không ghi đè: ' + x.name);
    unchanged.push(x);
  }
  return { raceIds, newRaces, newResults, unchanged };
}

function latestPlan(root) {
  const base = path.join(root, 'backups'), found = [];
  for (const b of fs.existsSync(base) ? fs.readdirSync(base) : []) {
    const dir = path.join(base, b);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const p of fs.readdirSync(dir)) {
      const file = path.join(dir, p, 'plan.json');
      if (p.startsWith('multisource-prepare-') && fs.existsSync(file)) found.push({ file, at: fs.statSync(file).mtimeMs });
    }
  }
  return found.sort((a, b) => b.at - a.at)[0]?.file ?? stop('Chưa có plan.json. Chạy npm run sync:prepare trước.');
}

async function readAll(db, table, columns) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(columns).order('id').range(from, from + 999);
    if (error) stop(`Không đọc được bảng ${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function cli() {
  const argv = process.argv.slice(2);
  let apply = false, file = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--apply') apply = true;
    else if (argv[i] === '--plan' && argv[i + 1]) file = path.resolve(argv[++i]);
    else stop('Tham số không hợp lệ: ' + argv[i]);
  }
  file ??= latestPlan(process.cwd());
  const plan = JSON.parse(fs.readFileSync(file, 'utf8'));
  const { default: dotenv } = await import('dotenv');
  dotenv.config({ path: '.env.local', quiet: true });
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const live = {
    athletes: await readAll(db, 'athletes', 'id,full_name,gender,country_code,ironman_contact_id,profile_merged_with'),
    races: await readAll(db, 'races', '*'),
    results: await readAll(db, 'results', 'id,athlete_id,race_id,source_rank_id,external_result_key,external_source_url,time_in_seconds,status,age_group,bib,' + TIMES.join(',')),
  };
  const todo = checkPlan(plan, live);
  console.log('Kế hoạch:', file);
  console.table(plan.results.map(x => ({
    'Giải': plan.races.find(r => r.external_race_key === x.race_key).race_name, 'VĐV': x.name,
    'Kết quả': x.row.time_converted ?? x.row.status, 'Việc': todo.unchanged.includes(x) ? 'đã có' : 'thêm mới',
  })));
  console.log(`Giải mới: ${todo.newRaces.length}. Kết quả mới: ${todo.newResults.length}. Đã có: ${todo.unchanged.length}.`);
  if (!apply) return console.log('CHỈ KIỂM TRA, chưa ghi gì. Người phụ trách đồng ý rồi mới chạy: npm run sync:import:apply');
  if (todo.newRaces.length) {
    const { data, error } = await db.from('races').insert(todo.newRaces).select('id,external_race_key');
    if (error) stop('Không ghi được giải, chưa có gì thay đổi: ' + error.message);
    for (const r of data) todo.raceIds.set(r.external_race_key, r.id);
  }
  if (todo.newResults.length) {
    const { error } = await db.from('results').insert(todo.newResults.map(x => ({ ...x.row, race_id: todo.raceIds.get(x.race_key) })));
    if (error) stop('Đã có giải nhưng chưa ghi được kết quả nào. Sửa lỗi rồi chạy lại lệnh này, giải không bị trùng: ' + error.message);
  }
  console.log(`XONG: thêm ${todo.newRaces.length} giải, ${todo.newResults.length} kết quả. Tiếp theo: npm run purge rồi kiểm tra site.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  cli().catch(e => { console.error('DỪNG:', e.message); process.exitCode = 1; });
}
