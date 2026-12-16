import test from 'node:test';
import assert from 'node:assert/strict';
import { monthlyCapacity, monthKey } from '../lib/battery.js';

test('KST month-end grouping, session median and missing months',()=>{
  const boundary=Date.parse('2026-12-31T15:00:00Z');
  assert.equal(monthKey(boundary-1),'2026-12');
  assert.equal(monthKey(boundary),'2027-01');
  const rows=[];
  function add(at,energy) {
    rows.push({at:at-3600000,charging:'Charging',battery:20,energy:0,km:12},
      {at,charging:'Complete',battery:70,energy,km:12});
  }
  add(boundary,35);
  add(boundary+86400000,40);
  add(Date.parse('2027-03-02T10:00Z'),36);
  assert.deepEqual(monthlyCapacity(rows),[
    {month:'2027-01',median:75,count:2},
    {month:'2027-03',median:72,count:1}
  ]);
});
