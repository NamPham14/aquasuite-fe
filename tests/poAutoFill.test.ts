import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildAutoFillRows } from '../src/features/purchasing/lib/poAutoFill.ts'

test('buildAutoFillRows keeps suggestions when suggestedQty is null/undefined (defaults qty=1) and filters duplicates', () => {
  const result = buildAutoFillRows(
    [
      {
        variantId: 'var-1',
        sku: 'SKU-1',
        productName: 'Bồn cầu TOTO',
        unit: 'Bộ',
        onHandQty: 2,
        availableQty: 2,
        minimumQty: 5,
        incomingQty: 0,
        suggestedQty: undefined,
        lastSupplyPrice: 900000,
      },
      {
        variantId: 'var-2',
        sku: 'SKU-2',
        productName: 'Lavabo TOTO',
        unit: 'Cái',
        onHandQty: 1,
        availableQty: 1,
        minimumQty: 10,
        maximumQty: 20,
        incomingQty: 3,
        suggestedQty: 16,
      },
      {
        variantId: 'var-existing',
        sku: 'SKU-3',
        productName: 'Vòi sen đã có',
        unit: 'Bộ',
        onHandQty: 0,
        availableQty: 0,
        minimumQty: 5,
        incomingQty: 0,
        suggestedQty: 5,
      },
      {
        variantId: 'var-zero',
        sku: 'SKU-4',
        productName: 'Đủ hàng đang về',
        unit: 'Cái',
        onHandQty: 4,
        availableQty: 4,
        minimumQty: 5,
        incomingQty: 5,
        suggestedQty: 0,
      },
    ],
    ['var-existing']
  )

  assert.equal(result.newRows.length, 2)
  assert.equal(result.alreadyInListCount, 1)
  assert.deepEqual(result.newRows[0], {
    variantId: 'var-1',
    sku: 'SKU-1',
    productName: 'Bồn cầu TOTO',
    unit: 'Bộ',
    quantity: 1,
    unitCost: 900000,
    lastSupplyPrice: 900000,
  })
  assert.deepEqual(result.newRows[1], {
    variantId: 'var-2',
    sku: 'SKU-2',
    productName: 'Lavabo TOTO',
    unit: 'Cái',
    quantity: 16,
    unitCost: null,
    lastSupplyPrice: undefined,
  })
})

test('PurchaseOrderEditor uses buildAutoFillRows synchronously outside setItems updater (no React 19 stale addedCount)', () => {
  const source = readFileSync(
    new URL('../src/features/purchasing/components/PurchaseOrderEditor.tsx', import.meta.url),
    'utf8'
  )
  assert.ok(source.includes('buildAutoFillRows('))
  assert.equal(source.includes('addedCount++'), false)
})
