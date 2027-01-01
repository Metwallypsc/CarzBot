import assert from 'node:assert/strict';
import { browseCars, engineLabels } from '../src/lib/catalog.ts';
const car = {
  brand: 'Toyota',
  model: 'Corolla (E210)',
  arabic: 'كورولا',
  first: 2019,
  last: 2026,
  engines: [],
  generation: '',
};
const cars = [car, { ...car, brand: 'Lexus', model: 'ES', arabic: 'إي إس' }];
assert.deepEqual(browseCars(cars, 'تويوتا كورولا', '', '2022', 'name'), [car]);
assert.deepEqual(browseCars(cars, 'Toytoa', '', '', 'name'), [car]);
assert.equal(browseCars(cars, '', 'Lexus', '', 'name').length, 1);
assert.equal(browseCars(cars, '', 'Toyota', '2018', 'name').length, 0);
assert.equal(browseCars(cars, 'E220', '', '', 'name').length, 0);
assert.deepEqual(engineLabels(["{'code': 'ABC', 'notes': 'hidden'}", 'ABC', '{malformed']), ['ABC']);
console.log('PASS bilingual catalog, year boundaries, typo handling and historical engine codes');
