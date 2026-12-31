import assert from 'node:assert/strict';
import { parseSearch } from '../src/lib/search/intent.ts';
import {getFamilyOwnerReports, searchOwnerReports, isOutsideMasterFamilyProductionYear} from '../src/lib/search/families/index.ts';

const reports = getFamilyOwnerReports('vgv');
assert.ok(reports.length);
assert.equal(new Set(reports.map(r => r.id)).size, reports.length);
for (const report of reports) {
  assert.equal(report.family, 'vgv');
  assert.match(report.id, /^owner:/);
  assert.doesNotMatch(JSON.stringify(report), /01[0125][0-9]{8}|@/);
}
assert.deepEqual(getFamilyOwnerReports('toyota-lexus'), []);
const directory = [{brand:'VGV',model:'Bolden S6'}, {brand:'Jetour',model:'Dashing'}];
for (const text of ['VGV Bolden S6 2020', 'جيتور داشينج 2015']) {
  const intent = parseSearch(text, directory);
  assert.ok(isOutsideMasterFamilyProductionYear(intent), text);
  assert.deepEqual(searchOwnerReports(intent, text), []);
}
console.log('PASS owner reports, PII and impossible production years');
