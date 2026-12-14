import assert from "node:assert/strict";
import {parseSearch,scopeMatches} from "../lib/search/intent.ts";

const names = [{brand:"Jetour",model:"Dashing"},{brand:"VGV",model:"U75 PLUS"},{brand:"MG",model:"ONE"}];
const query = q => parseSearch(q,names);
const clarification = query("فلتر جيتور داشينج ٢٠٢٤");
assert.ok(clarification.chooseFilter);
assert.equal(clarification.year,2024);
assert.equal(clarification.model,"dashing");
assert.equal(query("air fliter Jetour Dashing 2024").category,"air_filter");
assert.equal(query("filter بنزين جيتور داشينج").category,"fuel_filter");
assert.equal(query("فلتر تكييف جيتور داشينج").category,"cabin_filter");
assert.equal(query("oil filter Jetour Dashing").category,"oil_filter");
const comparison = query("VGV U75 Plus 2022 vs MG1 2025");
assert.equal(comparison.year,2022);
assert.equal(comparison.compareWith?.year,2025);
assert.equal(scopeMatches({...names[1],model_year:2023},comparison),false);
assert.equal(scopeMatches(names[1],comparison),false);
assert.ok(scopeMatches({...names[1],model_year:2022},comparison));
console.log("PASS bilingual filter clarification, category, comparison and year isolation");
for (const full of ['VGV U75 PLUS','في جي في يو 75 بلس']) {
  const registry = [{brand:'VGV',model:full}, ...names];
  for (const q of ['VGV U75 Plus 2022','VGV U75+ 2022','في جي في يو 75 بلس ٢٠٢٢','VGV U75 Plus 2022 vs MG1 2025']) {
    const intent = parseSearch(q,registry);
    assert.equal(intent.model,'u75 plus',q);
    assert.ok(scopeMatches({...names[1],production_from:'2021-06'},intent),q);
    assert.ok(scopeMatches({...registry[0],production_from:'2021-06'},intent),q);
    assert.ok(!scopeMatches({brand:'VGV',model:'U75',production_from:'2021-06'},intent),q);
  }
}
console.log('PASS bilingual make-prefixed registry names without matching adjacent models');
