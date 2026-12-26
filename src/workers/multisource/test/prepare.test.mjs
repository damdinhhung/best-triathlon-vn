import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { seconds, compare } from '../multisource-review.mjs';
import { buildPlan, candidate, sqlFor } from '../prepare-import.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../data/'+p,import.meta.url)));
const bundle=read('audit-2026-11-22--12-26.json'), approvals=read('approved-2026-12-26.json');
function mock(){
 const b={athletes:[],races:[],results:[]};
 for(const a of approvals){
  const r=bundle.records.find(x=>x.full_name===a.name);
  b.athletes.push({id:a.athlete_id,full_name:r.full_name,gender:r.gender,country_code:'VN',ironman_contact_id:a.contact_id});
  for(const h of r.history){
   let race=b.races.find(x=>x.race_name===h.race_name);
   if(!race){race={id:randomUUID(),race_name:h.race_name,race_year:Number(h.race_name.slice(0,4)),distance_type:'140.6',event_date:'2025-01-01'};b.races.push(race);}
   b.results.push({id:randomUUID(),athlete_id:a.athlete_id,race_id:race.id,status:'FINISHER',time_in_seconds:seconds(h.finish)});
  }
 }
 return b;
}
test('approved batch: 9 existing athletes, 2 new races, 4 held, 8 finish and 1 DNF',()=>{
 const b=mock(), p=buildPlan([bundle],b,approvals);
 assert.equal(p.races.length,2);assert.equal(p.results.length,9);assert.equal(p.held.length,4);
 assert.equal(p.results.filter(r=>r.row.status==='FINISHER').length,8);
 assert.equal(p.results.filter(r=>r.row.status==='DNF').length,1);
 assert.ok(p.results.every(r=>r.row.source_rank_id===null&&r.action==='insert'));
 assert.equal(p.results.find(r=>r.row.status==='DNF').row.time_in_seconds,null);
 assert.equal(new Set(p.results.map(r=>r.row.external_result_key)).size,9);
 const sql=sqlFor(p);assert.match(sql,/BEGIN;/);assert.match(sql,/COMMIT;/);
 assert.match(sql,/LOCK TABLE/);assert.doesNotMatch(sql,/\b(?:UPDATE|DELETE)\s+(?:public\.|FROM)/i);
});
test('changed approved result cannot be used',()=>{const x=structuredClone(bundle);x.records.find(r=>r.full_name===approvals[0].name).finish='10:21:21';assert.throws(()=>buildPlan([x],mock(),approvals),/đã thay đổi/);});
test('duplicate approvals fail',()=>assert.throws(()=>buildPlan([bundle],mock(),[approvals[0],approvals[0]]),/trùng/));
test('same name but different contact cannot be accepted',()=>{const b=mock();b.athletes[0].ironman_contact_id=randomUUID();assert.throws(()=>buildPlan([bundle],b,approvals));});
test('sex mismatch fails closed',()=>{const b=mock();b.athletes[0].gender='F';assert.throws(()=>buildPlan([bundle],b,approvals));});
test('potential race alias stops before SQL creation',()=>{const b=mock();b.races.push({id:randomUUID(),race_name:'2026 IM Busselton',race_year:2026,event_date:'2026-12-06',distance_type:'140.6'});assert.throws(()=>buildPlan([bundle],b,approvals),/khả năng/);});
test('re-run sees identical results as unchanged, conflicting result rejected',()=>{
 const b=mock(),p=buildPlan([bundle],b,approvals);
 for(const r of p.races){b.races.push({...r,id:randomUUID()});}
 for(const x of p.results){b.results.push({...x.row,id:randomUUID(),race_id:b.races.find(r=>r.external_race_key===x.race_key).id});}
 assert.ok(buildPlan([bundle],b,approvals).results.every(x=>x.action==='unchanged'));
 b.results.at(-1).swim_time='01:00:00';assert.throws(()=>buildPlan([bundle],b,approvals),/đã tồn tại/);
});
test('cross-source duplicate not accepted by preparation',()=>assert.throws(()=>buildPlan([bundle,{...bundle,source:'other'}],mock(),approvals),/trùng/));
test('generic future input uses explicit candidate fingerprint and never creates athlete',()=>{
 const b=mock(), r=structuredClone(bundle);r.records=[r.records.find(x=>x.full_name===approvals[0].name)];r.races=[r.races.find(x=>x.key===r.records[0].race_key)];r.source='future-reviewed-file';
 const a=candidate(compare([r],b).records[0]);assert.equal(buildPlan([r],b,[a]).results.length,1);
});
