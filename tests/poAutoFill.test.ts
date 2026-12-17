import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { afterEach, test } from 'node:test'
import { configureStore } from '@reduxjs/toolkit'
import { baseApi } from '../src/shared/api/baseApi.ts'
import { purchaseOrderApi } from '../src/features/purchasing/api/purchaseOrderApi.ts'
import {
  buildAutoFillRows,
  buildRestockPrefillRows,
  parsePrefillVariantIds,
  resolveLastSupplyPriceForSupplier,
} from '../src/features/purchasing/lib/poAutoFill.ts'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

function createStore() {
  return configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  })
}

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

test('parsePrefillVariantIds supports repeated params, comma-separated values, variantId alias and deduplicates', () => {
  const params = new URLSearchParams('variantIds=var-1,var-2&variantIds=var-2&variantId=var-3&variantId= ')
  assert.deepEqual(parsePrefillVariantIds(params), ['var-1', 'var-2', 'var-3'])
})

test('buildRestockPrefillRows maps restock prefill payload and preserves stock/incoming warnings', () => {
  const rows = buildRestockPrefillRows({
    preferredSupplierId: 'sup-1',
    candidateSuppliers: [
      {
        supplierId: 'sup-1',
        supplierCode: 'SUP-01',
        supplierName: 'Inax',
        matchedSkuCount: 1,
        suppliesAllSelected: true,
      },
    ],
    items: [
      {
        variantId: 'var-1',
        sku: 'SKU-INAX-01',
        productName: 'Vòi lavabo',
        unit: 'cái',
        active: true,
        onHandQty: 5,
        reservedQty: 0,
        availableQty: 5,
        minimumQty: 10,
        maximumQty: 30,
        incomingQty: 10,
        suggestedQty: 15,
        alreadyCoveredByIncoming: false,
        lastSupplyPrice: 900000,
        supplierOptions: [
          {
            supplierId: 'sup-1',
            supplierCode: 'SUP-01',
            supplierName: 'Inax',
            lastSupplyPrice: 900000,
          },
          {
            supplierId: 'sup-2',
            supplierCode: 'SUP-02',
            supplierName: 'TOTO',
            lastSupplyPrice: 950000,
          },
        ],
      },
    ],
  })

  assert.equal(rows.length, 1)
  assert.equal(rows[0].quantity, 15)
  assert.equal(rows[0].fromInventoryPrefill, true)
  assert.equal(rows[0].incomingQty, 10)
  assert.equal(resolveLastSupplyPriceForSupplier(rows[0].supplierOptions, 'sup-2'), 950000)
  assert.equal(resolveLastSupplyPriceForSupplier(rows[0].supplierOptions, 'sup-unknown'), null)
})

test('getRestockPrefill calls GET /purchasing/purchase-orders/restock-prefill with variantIds and unwraps data', async () => {
  const store = createStore()
  const requests: { url: string; method: string }[] = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(input, init)
    requests.push({ url: req.url, method: req.method })
    return new Response(
      JSON.stringify({
        data: {
          preferredSupplierId: 'sup-1',
          candidateSuppliers: [],
          items: [
            {
              variantId: 'var-1',
              sku: 'SKU-1',
              productName: 'SP 1',
              unit: 'cái',
              active: true,
              onHandQty: 0,
              reservedQty: 0,
              availableQty: 0,
              minimumQty: 5,
              maximumQty: 20,
              incomingQty: 0,
              suggestedQty: 20,
              alreadyCoveredByIncoming: false,
              supplierOptions: [],
            },
          ],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  }) as typeof fetch

  const res = await store
    .dispatch(purchaseOrderApi.endpoints.getRestockPrefill.initiate(['var-1', 'var-2']))
    .unwrap()

  assert.equal(requests.length, 1)
  assert.equal(requests[0].method, 'GET')
  assert.match(requests[0].url, /\/purchasing\/purchase-orders\/restock-prefill\?/)
  assert.match(requests[0].url, /variantIds=var-1/)
  assert.match(requests[0].url, /variantIds=var-2/)
  assert.equal(res.preferredSupplierId, 'sup-1')
  assert.equal(res.items[0].suggestedQty, 20)
})

test('getSupplierItems forwards optional keyword query parameter', async () => {
  const store = createStore()
  const requests: { url: string; method: string }[] = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(input, init)
    requests.push({ url: req.url, method: req.method })
    return new Response(JSON.stringify({ data: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  await store
    .dispatch(
      purchaseOrderApi.endpoints.getSupplierItems.initiate({
        supplierId: 'sup-1',
        all: true,
        keyword: 'inax',
      })
    )
    .unwrap()

  assert.match(requests[0].url, /\/purchasing\/purchase-orders\/supplier-items\?/)
  assert.match(requests[0].url, /supplierId=sup-1/)
  assert.match(requests[0].url, /all=true/)
  assert.match(requests[0].url, /keyword=inax/)
})

test('Inventory row and detail share the same variant selection before supplier grouping', () => {
  const inventoryPage = readFileSync(
    new URL('../src/pages/management/InventoryPage.tsx', import.meta.url),
    'utf8'
  )
  const detailDialog = readFileSync(
    new URL('../src/features/inventory/components/InventoryDetailDialog.tsx', import.meta.url),
    'utf8'
  )
  assert.ok(inventoryPage.includes('onOrder={handleOpenCreatePoForVariant}'))
  assert.ok(inventoryPage.includes('initialVariantId={initialVariantId}'))
  assert.ok(detailDialog.includes('onOrder(item.variantId)'))
})
