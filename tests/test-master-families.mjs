import assert from 'node:assert/strict';
import { parseSearch } from '../src/lib/search/intent.ts';
import { BRAND_TO_FAMILY_SLUG } from '../src/lib/search/families/index.ts';

const vehicles = ['Toyota Corolla','Hyundai Elantra','Nissan Sunny','MG ZS','Skoda Octavia','Mitsubishi Lancer'].map(pair => {
  const [brand,model] = pair.split(' ');
  assert.ok(BRAND_TO_FAMILY_SLUG[brand.toLowerCase()]);
  return {brand,model};
});
const parse = text => parseSearch(text,vehicles);
for(const [text,brand,generation] of [
  ['فلتر هواء كورولا جمل','Toyota','E120'], ['تيل فرامل النترا جمل','Hyundai','HD'],
  ['بوجيهات لانسر بومة','Mitsubishi','CS'], ['فلتر زيت لانسر شارك','Mitsubishi','CY'],
  ['مساعدين اوكتافيا فانتازيا 2011','Skoda','A5'],
]) {
  const result = parse(text);
  assert.equal(result.brand, brand, text);
  assert.equal(result.generation, generation, text);
  assert.ok(!result.unresolvedVehicle,text);
}
assert.deepEqual(parse('فلتر زيت وفلتر هواء وتيل فرامل نيسان صني 2022').categories.sort(), ['air_filter','brake_pad','oil_filter']);
assert.equal(parse('فلتر زيت ام جي ZS').clarification,null);
assert.equal(parse('Toyota Corolla 2018 2ZR-FE 1.8L').engineCode,'2ZR-FE');
assert.ok(parse('فلتر زيت كورولا 2015 2022').unresolvedVehicle);
assert.ok(parse('فلتر زيت نيسان صني تويوتا كورولا').unresolvedVehicle);
console.log('PASS multi-part queries, mixed brands, generation, engine and year boundaries');
