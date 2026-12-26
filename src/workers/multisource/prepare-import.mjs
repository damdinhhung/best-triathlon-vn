#!/usr/bin/env node
// Reads reviewed source files + a local backup; never opens .env, connects to DB or executes SQL.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { compare, readBackup, latestBackup, verifyControl, seconds, normalizeName, uuid } from './multisource-review.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const requireOk=(x,msg)=>{if(!x)throw new Error(msg);};
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sig=r=>[r.event_date.slice(0,10),r.distance_type,normalizeName(r.race_name)];
const contact=r=>uuid(r.ironman_contact_id)||uuid(r.contact_candidate);
const same=(a,b)=>String(a??'').toLowerCase()===String(b??'').toLowerCase();
const format=t=>{const n=seconds(t);return n===null?null:[Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');};
const safelyUrl=u=>{try{const p=new URL(u);return p.protocol==='https:'&&!p.username&&!p.password&&!p.search&&!p.hash?p.href:null;}catch{return null;}};
export function candidate(x){
  const r=x.record;
  // Lock all data and identity evidence that will be used, not just name/finish.
  return {source:r.source,race_key:x.race.key,contact_id:contact(r),athlete_id:x.athleteMatch.matches[0]?.id??null,
    name:r.full_name,race:x.race.race_name,status:r.status,finish:r.finish??null,
    fingerprint:hash([x.race,r,x.athleteMatch.matches[0]?.id??null])};
}
export function buildPlan(bundles,backup,approvals){
  requireOk(Array.isArray(approvals)&&approvals.length>0,'Danh sách duyệt trống.');
  const report=compare(bundles,backup), picked=[], races=new Map(), keys=new Set();
  for(const a of approvals){
    const xs=report.records.filter(x=>candidate(x).fingerprint===a.fingerprint);
    requireOk(xs.length===1,'Kết quả duyệt đã thay đổi, thiếu hoặc trùng: '+a.name);
    const x=xs[0],r=x.record, race=x.race, actual=candidate(x);
    requireOk(Object.keys(actual).every(k=>actual[k]===a[k]),'Thông tin duyệt không khớp: '+a.name);
    requireOk(x.athleteMatch.state==='contact_match'&&x.athleteMatch.historyMatches>0,'Thiếu xác minh hồ sơ: '+a.name);
    requireOk(x.state!=='cross_source_review'&&x.state!=='existing_result_conflict'&&x.raceMatch.state!=='conflict'&&!x.possibleExistingResults.length,'Mâu thuẫn hoặc trùng: '+a.name);
    requireOk(x.issues.every(i=>['Thiếu source_rank_id IRONMAN','Thiếu ironman_event_id IRONMAN'].includes(i)),'Dữ liệu lỗi: '+a.name+' '+x.issues.join('; '));
    // Alternative import deliberately does not assert official event/result UUIDs.
    requireOk(!r.source_rank_id&&!race.ironman_event_id&&!r.ironman_event_id,'Có mã chính thức: chuyển sang luồng đối chiếu IRONMAN riêng.');
    const athlete=backup.athletes.find(z=>z.id===a.athlete_id);
    requireOk(athlete&&uuid(athlete.id)&&uuid(athlete.ironman_contact_id)===contact(r)&&athlete.country_code==='VN'&&athlete.gender===r.gender,'Thông tin VĐV đổi: '+a.name);
    const rk='multisource:race:'+hash(sig(race));
    const existing=x.raceMatch.matches[0];
    const close=backup.races.filter(z=>z.external_race_key===rk||(z.distance_type===race.distance_type&&String(z.event_date??'').slice(0,10)===race.event_date.slice(0,10))||(normalizeName(z.race_name)===normalizeName(race.race_name)&&Number(z.race_year)===Number(race.event_date.slice(0,4))));
    // If multiple same-day races exist, a known exact match may be reused but a new race needs human reconciliation.
    requireOk(existing?close.filter(z=>z.external_race_key===rk).every(z=>z.id===existing.id):close.length===0,'Giải có khả năng đã tồn tại; đối chiếu thủ công: '+race.race_name);
    const raceUrl=(race.sources??[]).map(safelyUrl).find(Boolean);
    requireOk(raceUrl&&typeof race.location==='string'&&race.location.trim(),'Thiếu nguồn hoặc địa điểm: '+race.race_name);
    const rp={id:existing?.id??null,race_name:race.race_name,race_year:Number(race.event_date.slice(0,4)),brand:'Ironman',distance_type:race.distance_type,event_date:race.event_date.slice(0,10),location:race.location,external_race_key:rk,external_source_url:raceUrl};
    requireOk(!races.has(rk)||JSON.stringify(races.get(rk))===JSON.stringify(rp),'Thông tin giải không nhất quán.');
    races.set(rk,rp);
    const row={athlete_id:athlete.id,external_result_key:'multisource:result:'+hash([rk,contact(r)]),external_source_url:safelyUrl(r.contact_profile)??raceUrl,source_rank_id:null,
      time_converted:format(r.finish),time_in_seconds:seconds(r.finish),status:r.status,age_group:r.age_group,
      swim_time:format(r.swim),bike_time:format(r.bike),run_time:format(r.run),t1_time:format(r.t1),t2_time:format(r.t2),bib:r.bib==null?null:String(r.bib)};
    requireOk(!keys.has(row.external_result_key),'Kết quả trùng trong danh sách đã duyệt: '+a.name); keys.add(row.external_result_key);
    let action='insert';
    if(x.existingResults.length){
      const old=backup.results.find(y=>y.id===x.existingResults[0].id);
      requireOk(x.existingResults.length===1&&old.external_result_key===row.external_result_key&&Object.keys(row).every(k=>k.endsWith('_time')||k==='time_converted'?format(old[k])===format(row[k]):same(old[k],row[k])),'Kết quả đã tồn tại — không sửa hoặc ghi đè: '+a.name);
      action='unchanged';
    }
    picked.push({name:a.name,race_key:rk,contact_id:contact(r),expected_name:athlete.full_name,expected_gender:athlete.gender,row,action});
  }
  return {version:1,backupCounts:report.backupCounts,races:[...races.values()],results:picked,held:report.records.filter(x=>!approvals.some(a=>a.fingerprint===candidate(x).fingerprint)).map(x=>({name:x.record.full_name,race:x.race.race_name,reason:x.issues})),excluded:report.excluded};
}
// Dollar-quote delimiter cannot be supplied by source data.
export function sqlFor(plan){
  const data=JSON.stringify(plan);let tag='$batch_'+hash(data).slice(0,20)+'$';while(data.includes(tag))tag=tag.replace(/\$$/,'x$');
  let outer='$ms_'+hash([data,'outer']).slice(0,20)+'$';while(data.includes(outer))outer=outer.replace(/\$$/,'x$');
  return `-- Hưng: review schema, run a NEW npm run backup, then run this entire transaction.
-- No UPDATE or DELETE. Any conflict aborts the entire batch.
BEGIN;
SET LOCAL lock_timeout = '10s';
LOCK TABLE public.athletes, public.races, public.results IN SHARE ROW EXCLUSIVE MODE;
DO ${outer}
DECLARE
  batch jsonb := ${tag}${data}${tag}::jsonb;
  j jsonb; item jsonb; rr public.races%ROWTYPE; rt public.races%ROWTYPE;
  wanted public.results%ROWTYPE; old public.results%ROWTYPE; athlete public.athletes%ROWTYPE;
  num integer; added integer := 0; unchanged integer := 0;
BEGIN
  FOR j IN SELECT value FROM jsonb_array_elements(batch->'races') LOOP
    SELECT * INTO rr FROM jsonb_populate_record(NULL::public.races,j);
    IF rr.id IS NOT NULL THEN
      SELECT * INTO rt FROM public.races WHERE id=rr.id;
      IF NOT FOUND OR rt.race_name IS DISTINCT FROM rr.race_name OR rt.event_date IS DISTINCT FROM rr.event_date OR rt.distance_type IS DISTINCT FROM rr.distance_type THEN
        RAISE EXCEPTION 'Race changed: %', rr.race_name;
      END IF;
    ELSE
      SELECT * INTO rt FROM public.races WHERE external_race_key=rr.external_race_key;
      IF FOUND THEN
        IF rt.race_name IS DISTINCT FROM rr.race_name OR rt.event_date IS DISTINCT FROM rr.event_date OR rt.distance_type IS DISTINCT FROM rr.distance_type THEN RAISE EXCEPTION 'Race key conflict: %', rr.race_name; END IF;
      ELSE
        IF EXISTS (SELECT 1 FROM public.races WHERE (event_date=rr.event_date AND distance_type=rr.distance_type) OR (lower(race_name)=lower(rr.race_name) AND race_year=rr.race_year)) THEN RAISE EXCEPTION 'Potential duplicate race: %', rr.race_name; END IF;
        INSERT INTO public.races(race_name,race_year,brand,distance_type,event_date,location,ironman_event_id,external_race_key,external_source_url)
        VALUES(rr.race_name,rr.race_year,rr.brand,rr.distance_type,rr.event_date,rr.location,NULL,rr.external_race_key,rr.external_source_url) RETURNING * INTO rt;
      END IF;
    END IF;
    FOR item IN SELECT value FROM jsonb_array_elements(batch->'results') WHERE value->>'race_key'=rr.external_race_key LOOP
      SELECT * INTO wanted FROM jsonb_populate_record(NULL::public.results,item->'row');
      wanted.race_id := rt.id;
      SELECT * INTO athlete FROM public.athletes WHERE id=wanted.athlete_id;
      IF NOT FOUND OR upper(athlete.ironman_contact_id::text) IS DISTINCT FROM item->>'contact_id' OR athlete.full_name IS DISTINCT FROM item->>'expected_name' OR athlete.gender::text IS DISTINCT FROM item->>'expected_gender' OR athlete.country_code IS DISTINCT FROM 'VN' THEN
        RAISE EXCEPTION 'Athlete changed: %', item->>'name';
      END IF;
      SELECT count(*) INTO num FROM public.results WHERE (athlete_id=wanted.athlete_id AND race_id=wanted.race_id) OR external_result_key=wanted.external_result_key;
      IF num>0 THEN
        IF num<>1 THEN RAISE EXCEPTION 'Duplicate result: %', item->>'name'; END IF;
        SELECT * INTO old FROM public.results WHERE (athlete_id=wanted.athlete_id AND race_id=wanted.race_id) OR external_result_key=wanted.external_result_key;
        IF old.athlete_id IS DISTINCT FROM wanted.athlete_id OR old.race_id IS DISTINCT FROM wanted.race_id OR old.external_result_key IS DISTINCT FROM wanted.external_result_key OR old.external_source_url IS DISTINCT FROM wanted.external_source_url OR old.source_rank_id IS NOT NULL OR old.time_converted IS DISTINCT FROM wanted.time_converted OR old.time_in_seconds IS DISTINCT FROM wanted.time_in_seconds OR old.status IS DISTINCT FROM wanted.status OR old.age_group IS DISTINCT FROM wanted.age_group OR old.swim_time IS DISTINCT FROM wanted.swim_time OR old.bike_time IS DISTINCT FROM wanted.bike_time OR old.run_time IS DISTINCT FROM wanted.run_time OR old.t1_time IS DISTINCT FROM wanted.t1_time OR old.t2_time IS DISTINCT FROM wanted.t2_time OR old.bib IS DISTINCT FROM wanted.bib THEN RAISE EXCEPTION 'Existing result conflict: %', item->>'name'; END IF;
        unchanged := unchanged+1;
      ELSE
        INSERT INTO public.results(athlete_id,race_id,source_rank_id,time_converted,time_in_seconds,status,age_group,swim_time,bike_time,run_time,t1_time,t2_time,bib,external_result_key,external_source_url,points,age_group_rank,gender_rank,swim_rank,bike_rank,run_rank)
        VALUES(wanted.athlete_id,wanted.race_id,NULL,wanted.time_converted,wanted.time_in_seconds,wanted.status,wanted.age_group,wanted.swim_time,wanted.bike_time,wanted.run_time,wanted.t1_time,wanted.t2_time,wanted.bib,wanted.external_result_key,wanted.external_source_url,NULL,NULL,NULL,NULL,NULL,NULL);
        added := added+1;
      END IF;
    END LOOP;
  END LOOP;
  RAISE NOTICE 'Inserted %, unchanged %', added, unchanged;
END;
${outer};
COMMIT;
`;
}
function cli(){
  const argv=process.argv.slice(2);const opt={inputs:[]};for(let i=0;i<argv.length;i++){const k=argv[i];requireOk(['--backup','--input','--approvals','--output'].includes(k)&&argv[i+1], 'Tham số không hợp lệ: '+k);const v=argv[++i];if(k==='--input')opt.inputs.push(v);else opt[k.slice(2)]=v;}
  const bdir=path.resolve(opt.backup??latestBackup(process.cwd()));const b=readBackup(bdir);
  const control=verifyControl(b,read(path.join(here,'data/control-malaysia-2026.json')));requireOk(control.sourcePass&&control.backupPass,'Đối chứng Malaysia không khớp.');
  const bundles=opt.inputs.length?opt.inputs.map(read):[read(path.join(here,'data/audit-2026-11-22--12-26.json'))];
  const report=compare(bundles,b);
  const out=path.resolve(opt.output??path.join(bdir,'multisource-prepare-'+new Date().toISOString().replace(/[:.]/g,'-')));
  const approvals=opt.approvals?read(opt.approvals):opt.inputs.length?null:read(path.join(here,'data/approved-2026-12-26.json'));
  const plan=approvals?buildPlan(bundles,b,approvals):null;
  fs.mkdirSync(out,{mode:0o700});const write=(name,contents)=>fs.writeFileSync(path.join(out,name),contents,{flag:'wx',mode:0o600});
  write('review.json',JSON.stringify(report,null,2));
  write('approval-candidates.json',JSON.stringify(report.records.filter(x=>x.athleteMatch.state==='contact_match').map(candidate),null,2));
  if(plan){write('plan.json',JSON.stringify(plan,null,2));write('import-reviewed.sql',sqlFor(plan));write('schema-PROPOSAL.sql',fs.readFileSync(path.join(here,'schema-proposal.sql')));console.table(plan.results.map(x=>({VDV:x.name,finish:x.row.time_converted??x.row.status,action:x.action})));console.log('Giải:',plan.races.length,'Kết quả:',plan.results.length,'Giữ lại:',plan.held.length,'VĐV mới: 0');}
  console.log('Đã tạo '+out+' — CHỈ XEM TRƯỚC. Không kết nối/ghi Supabase.');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){try{cli();}catch(e){console.error('DỪNG:',e.message);process.exitCode=1;}}
