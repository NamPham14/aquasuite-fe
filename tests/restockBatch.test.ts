import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatPrice, parsePrice, assignSupplier, draftLines, groupLines } from '../src/features/purchasing/lib/restockBatch.ts'

const line = (variantId: string) => ({
  quantity: 5,
  sku: {
    variantId, sku: variantId, productName: 'Ống', unit: 'm', active: true, onHandQty: 0,
    reservedQty: 0, availableQty: 0, minimumQty: 1, incomingQty: 0, suggestedQty: 3,
    alreadyCoveredByIncoming: false,
    supplierOptions: [
      { supplierId: 'a', supplierCode: 'A', supplierName: 'A', lastSupplyPrice: 10 },
      { supplierId: 'b', supplierCode: 'B', supplierName: 'B', lastSupplyPrice: 20 },
    ],
  },
})

test('moving a line preserves entered quantity, replaces price and merges supplier groups', () => {
  const rows = draftLines({
    unassignedItems: [line('1')],
    groups: [{ supplierId: 'a', supplierName: 'A', items: [line('2')] }],
  })
  assert.equal(groupLines(rows).get('')?.length, 1)
  assert.equal(rows[0].unitCost, null)
  rows[0] = assignSupplier(rows[0], 'a')
  assert.equal(groupLines(rows).get('a')?.length, 2)
  assert.equal(rows[0].unitCost, 10)
  rows[0] = assignSupplier(rows[0], 'b')
  assert.equal(rows[0].quantity, 5)
  assert.equal(rows[0].unitCost, 20)
  assert.equal(groupLines(rows).size, 2)
  assert.equal(assignSupplier(rows[0], 'new').unitCost, null)
})

test('Vietnamese price input preserves decimals, empty and zero', () => {
  assert.equal(formatPrice(1000000), '1.000.000')
  assert.equal(parsePrice('1.347.774,14'), 1347774.14)
  assert.equal(parsePrice('0'), 0)
  assert.equal(parsePrice(''), null)
  assert.ok(Number.isNaN(parsePrice('100.50')))
})
