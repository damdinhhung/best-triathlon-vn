// Sao lưu athletes, races, results ra backups/<thời điểm>/*.json. Chỉ đọc DB.
//   npm run backup        (npm run sync:apply tự chạy bước này trước khi ghi)

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env.local', quiet: true });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const PAGE = 1000; // Supabase trả tối đa 1000 dòng mỗi lần

async function dump(table) {
  const { count, error: countError } = await supabase.from(table).select('*', { count: 'exact', head: true });
  if (countError || count === null) throw new Error(`${table}: ${countError?.message || 'không đọc được bảng, kiểm tra lại khóa Supabase trong .env.local'}`);
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select('*').order('id').range(from, from + PAGE - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) break;
  }
  if (rows.length !== count) throw new Error(`${table}: tải ${rows.length}/${count} dòng, bản sao lưu không đủ`);
  return rows;
}

async function run() {
  const stamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
  const dir = path.join(__dirname, '../../backups', stamp);
  const dumps = {};
  for (const table of ['athletes', 'races', 'results']) dumps[table] = await dump(table);

  fs.mkdirSync(dir, { recursive: true });
  for (const [table, rows] of Object.entries(dumps)) {
    fs.writeFileSync(path.join(dir, `${table}.json`), JSON.stringify(rows));
    console.log(`${table}: ${rows.length} dòng`);
  }
  console.log(`Đã sao lưu vào ${path.relative(process.cwd(), dir)}`);
}

run().catch(err => {
  console.error(`SAO LƯU LỖI: ${err.message}`);
  process.exit(1);
});
