import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MAX_MONTH_RANGE_DAYS,
  cleanQueryParams,
  compareWithPrevious,
  formatMoneyShort,
  formatSharePercent,
  formatTrendAxisLabel,
  niceAxis,
  parseContentDispositionFileName,
  presetRange,
  rangeDays,
  validateRange,
} from '../src/features/dashboard/lib/dashboardFormat.ts'

test('presetRange computes today, last 7 days, month, quarter and year-to-date', () => {
  const today = new Date(2026, 10, 29)
  assert.deepEqual(presetRange('today', today), { from: '2026-11-29', to: '2026-11-29' })
  assert.deepEqual(presetRange('7d', today), { from: '2026-11-23', to: '2026-11-29' })
  assert.deepEqual(presetRange('month', today), { from: '2026-11-01', to: '2026-11-29' })
  assert.deepEqual(presetRange('quarter', today), { from: '2026-10-01', to: '2026-11-29' })
  assert.deepEqual(presetRange('year', today), { from: '2026-01-01', to: '2026-11-29' })
  assert.deepEqual(presetRange('7d', new Date(2026, 2, 3)), { from: '2026-02-25', to: '2026-03-03' })
})

test('validateRange mirrors backend limits (366 days default, 731 days for MONTH)', () => {
  assert.equal(rangeDays({ from: '2026-11-01', to: '2026-11-29' }), 29)
  assert.equal(validateRange({ from: '2026-11-01', to: '2026-11-29' }), null)
  assert.match(validateRange({ from: '2026-11-10', to: '2026-11-01' }) ?? '', /trước hoặc bằng/)
  assert.equal(validateRange({ from: '2025-01-01', to: '2026-01-01' }), null)
  assert.match(validateRange({ from: '2025-01-01', to: '2026-01-02' }) ?? '', /366/)
  assert.equal(validateRange({ from: '2025-01-01', to: '2026-12-31' }, MAX_MONTH_RANGE_DAYS), null)
  assert.match(validateRange({ from: '2024-01-01', to: '2026-01-02' }, MAX_MONTH_RANGE_DAYS) ?? '', /731/)
  assert.match(validateRange({ from: '', to: '2026-01-02' }) ?? '', /Chọn đủ/)
})

test('compareWithPrevious handles growth, decline, flat and missing previous period', () => {
  assert.deepEqual(compareWithPrevious(120, 100), { tone: 'up', percent: 20 })
  assert.deepEqual(compareWithPrevious(80, 100), { tone: 'down', percent: -20 })
  assert.equal(compareWithPrevious(100.2, 100).tone, 'flat')
  assert.deepEqual(compareWithPrevious(50, 0), { tone: 'none', percent: null })
  assert.deepEqual(compareWithPrevious(0, 0), { tone: 'flat', percent: null })
})

test('formatMoneyShort, formatSharePercent, formatTrendAxisLabel and niceAxis produce readable labels', () => {
  assert.equal(formatMoneyShort(1_250_000_000), '1,25 tỷ')
  assert.equal(formatMoneyShort(860_400_000), '860,4 tr')
  assert.equal(formatMoneyShort(950_000), '950.000')
  assert.equal(formatSharePercent(28.57), '28,57%')
  assert.equal(formatSharePercent(null), '—')
  assert.equal(formatTrendAxisLabel('2026-04', '2026-04-01', 'MONTH'), '04/2026')
  assert.equal(formatTrendAxisLabel('2026-04-15', '2026-04-15', 'DAY'), '15/04')
  assert.equal(formatTrendAxisLabel('2026-W16', '2026-04-13', 'WEEK'), '13/04')
  assert.deepEqual(niceAxis(0), { top: 1, step: 1 })
  const axis = niceAxis(137_000_000)
  assert.ok(axis.top >= 137_000_000 && axis.top / axis.step <= 5)
})

test('parseContentDispositionFileName handles UTF-8, quoted filename and fallback', () => {
  assert.equal(
    parseContentDispositionFileName('attachment; filename="bao-cao-doanh-thu-2026.xlsx"', 'fallback.xlsx'),
    'bao-cao-doanh-thu-2026.xlsx',
  )
  assert.equal(
    parseContentDispositionFileName("attachment; filename*=UTF-8''dinh-gia-ton-kho-2026.pdf", 'fallback.pdf'),
    'dinh-gia-ton-kho-2026.pdf',
  )
  assert.equal(parseContentDispositionFileName(null, 'fallback.xlsx'), 'fallback.xlsx')
})

test('cleanQueryParams strips undefined, null and empty strings while preserving false and 0', () => {
  assert.deepEqual(
    cleanQueryParams({
      from: '2026-04-01',
      channel: '',
      brandId: undefined,
      categoryId: null,
      onlyInStock: false,
      page: 0,
    }),
    {
      from: '2026-04-01',
      onlyInStock: false,
      page: 0,
    },
  )
})
