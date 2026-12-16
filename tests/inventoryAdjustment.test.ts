import test from 'node:test'
import assert from 'node:assert/strict'
import { getStockAdjustment } from '../src/features/inventory/schemas/stockAdjustment.ts'

test('damaged stock: 120 minus 1 sends a signed delta, not the final quantity', () => {
  assert.deepEqual(getStockAdjustment('decrease', '1', 120, 13), {
    ok: true, deltaQty: -1, onHandAfter: 119, belowReserved: false,
  })
})

test('supports increases and Vietnamese decimal input without rounding drift', () => {
  assert.deepEqual(getStockAdjustment('increase', '0,2', 0.1, 0), {
    ok: true, deltaQty: 0.2, onHandAfter: 0.3, belowReserved: false,
  })
})

test('rejects invalid deltas, negative physical stock and database overflow', () => {
  for (const input of ['', '0', '-1', '1.001', '1e2', '10000000000']) {
    assert.equal(getStockAdjustment('decrease', input, 120, 0).ok, false, input)
  }
  assert.equal(getStockAdjustment('decrease', '121', 120, 0).ok, false)
  assert.equal(getStockAdjustment('increase', '0.01', 9999999999.99, 0).ok, false)
})

test('warns instead of releasing reserved stock when count falls below holds', () => {
  assert.deepEqual(getStockAdjustment('decrease', '1', 13, 13), {
    ok: true, deltaQty: -1, onHandAfter: 12, belowReserved: true,
  })
})
