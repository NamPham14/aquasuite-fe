import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_MONTH_RANGE_DAYS,
  cashGrowthPercent,
  presetRange,
  resolveRevenueView,
  revenueChartAxis,
  revenueGranularity,
  validateRange,
} from '../src/features/dashboard/lib/dashboardFormat.ts'

test('revenue picks calendar days, weeks and months at inclusive boundaries', () => {
  assert.equal(revenueGranularity({ from: '2026-01-01', to: '2026-01-31' }), 'DAY')
  assert.equal(revenueGranularity({ from: '2026-01-01', to: '2026-02-01' }), 'WEEK')
  assert.equal(revenueGranularity({ from: '2026-01-01', to: '2026-04-30' }), 'WEEK')
  assert.equal(revenueGranularity({ from: '2026-01-01', to: '2026-05-01' }), 'MONTH')
  const year = presetRange('year', new Date(2026, 11, 14))
  assert.equal(revenueGranularity(year), 'MONTH')
  assert.equal(validateRange(year, MAX_MONTH_RANGE_DAYS), null)
})

test('previous month is the entire calendar month, including January and leap-year rollover', () => {
  assert.deepEqual(presetRange('previousMonth', new Date(2026, 0, 14)), { from: '2025-12-01', to: '2025-12-31' })
  assert.deepEqual(presetRange('previousMonth', new Date(2024, 2, 1)), { from: '2024-02-01', to: '2024-02-29' })
})

test('cash comparison requires a positive previous total', () => {
  assert.equal(cashGrowthPercent(500, 0), null)
  assert.equal(cashGrowthPercent(500, -50), null)
  assert.equal(cashGrowthPercent(-50, 100), -150)
  assert.equal(cashGrowthPercent(125, 100), 25)
})

test('revenue axis includes zero and contains negative, positive and zero-only series', () => {
  for (const values of [[-85, 150], [-20, -10], [0], [75]]) {
    const axis = revenueChartAxis(values)
    assert.ok(axis.min <= Math.min(...values))
    assert.ok(axis.max >= Math.max(...values))
    assert.ok(axis.ticks.includes(0))
    assert.ok(axis.max > axis.min)
  }
})

test('explicit revenue view wins over accounting and owner role defaults', () => {
  assert.equal(resolveRevenueView(null, ['ROLE_ACCOUNTANT']), 'invoice')
  assert.equal(resolveRevenueView(null, ['ACCOUNTANT', 'ROLE_SHOP_OWNER']), 'sales')
  assert.equal(resolveRevenueView('invoice', ['SHOP_OWNER']), 'invoice')
  assert.equal(resolveRevenueView('sales', ['ACCOUNTANT']), 'sales')
  assert.equal(resolveRevenueView('unknown', ['ACCOUNTANT']), 'invoice')
  assert.equal(resolveRevenueView(null, []), 'sales')
})
