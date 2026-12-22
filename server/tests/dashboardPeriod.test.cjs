const test = require('node:test');
const assert = require('node:assert/strict');
const { dashboardPeriod, dates, compare } = require('../modules/admin/helpers/dashboardPeriod');
const now = new Date('2024-02-29T17:00:00Z');

test('Vietnam calendar rolls over at 17:00 UTC, including leap day', () => {
  assert.deepEqual(dashboardPeriod({ days: '7' }, now), {
    timezone: 'Asia/Ho_Chi_Minh', from: '2024-02-24', to: '2024-03-01', days: 7,
    previous_from: '2024-02-17', previous_to: '2024-02-23', includes_today: true,
  });
  assert.equal(dashboardPeriod({}, now).days, 30);
  assert.equal(dashboardPeriod({}, new Date(now - 1)).to, '2024-02-29');
  assert.equal(dates(dashboardPeriod({ days: '90' }, now)).length, 90);
  const leap = dashboardPeriod({ from: '2024-02-29', to: '2024-02-29' }, now);
  assert.deepEqual(dates(leap), ['2024-02-29']);
  assert.equal(leap.previous_from, '2024-02-28');
  assert.equal(leap.includes_today, false);
});

test('dashboard refuses bad, repeated, future, oversized and mixed query parameters', () => {
  for (const query of [{ days: '8' }, { days: ['7', '30'] }, { user_id: 'test' },
    { from: '2024-02-01' }, { to: '2024-02-01' }, { days: '7', from: '2024-01-02', to: '2024-01-02' },
    ...['2023-02-29', '2024-02-30', '2024-2-01', '2024-03-02', '2023-01-01'].map(from => ({ from, to: '2024-03-01' })),
    { from: '2024-02-01', to: '2024-01-31' }, { from: '2024-02-01', to: '2024-03-02' }]) {
    assert.throws(() => dashboardPeriod(query, now), { statusCode: 400 });
  }
});

test('trend handles zero and negative changes without infinity', () => {
  assert.deepEqual(compare(1, 3), { current: 1, previous: 3, change: -2, change_percent: -66.67 });
  assert.equal(compare(0, 0).change_percent, 0);
  assert.equal(compare(1, 0).change_percent, null);
  assert.equal(compare(0, 3).change_percent, -100);
});
