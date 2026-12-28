import test from 'node:test';
import assert from 'node:assert/strict';
import { checkPlan } from '../import-approved.mjs';

const race = { id: null, race_name: '2026 IRONMAN Test', race_year: 2026, brand: 'Ironman', distance_type: '140.6', event_date: '2026-12-06', location: 'X', external_race_key: 'rk', external_source_url: 'https://e.test/' };
const row = { athlete_id: 'a1', external_result_key: 'k1', source_rank_id: null, time_converted: '10:00:00', time_in_seconds: 36000, status: 'FINISHER', bib: '7' };
const plan = () => ({ version: 1, races: [{ ...race }], results: [{ name: 'A', race_key: 'rk', contact_id: 'C1', expected_name: 'A', expected_gender: 'M', row: { ...row }, action: 'insert' }] });
const live = () => ({ athletes: [{ id: 'a1', full_name: 'A', gender: 'M', country_code: 'VN', ironman_contact_id: 'C1' }], races: [], results: [] });

test('thêm mới', () => { const t = checkPlan(plan(), live()); assert.equal(t.newRaces.length, 1); assert.equal(t.newResults.length, 1); assert.ok(!('id' in t.newRaces[0])); });
test('chạy lại không trùng', () => { const l = live(); l.races = [{ ...race, id: 'r1' }]; l.results = [{ ...row, id: 'x', race_id: 'r1' }]; const t = checkPlan(plan(), l); assert.equal(t.newRaces.length + t.newResults.length, 0); assert.equal(t.unchanged.length, 1); });
test('có giải nhưng thiếu kết quả thì ghi tiếp', () => { const l = live(); l.races = [{ ...race, id: 'r1' }]; const t = checkPlan(plan(), l); assert.equal(t.newRaces.length, 0); assert.equal(t.newResults.length, 1); });
test('không ghi đè kết quả khác', () => { const l = live(); l.races = [{ ...race, id: 'r1' }]; l.results = [{ ...row, id: 'x', race_id: 'r1', status: 'DNF' }]; assert.throws(() => checkPlan(plan(), l), /không ghi đè/); });
test('dừng khi VĐV đổi', () => { const l = live(); l.athletes[0].full_name = 'B'; assert.throws(() => checkPlan(plan(), l), /VĐV đã thay đổi/); });
test('dừng khi giải có thể trùng', () => { const l = live(); l.races = [{ ...race, id: 'r9', external_race_key: null, race_name: 'Khác' }]; assert.throws(() => checkPlan(plan(), l), /có thể đã tồn tại/); });
