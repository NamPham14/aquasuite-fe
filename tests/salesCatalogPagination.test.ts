import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { configureStore } from '@reduxjs/toolkit'
import { baseApi } from '../src/shared/api/baseApi.ts'
import { salesCatalogApi } from '../src/features/sales/api/salesCatalogApi.ts'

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

test('getSalesCatalogPage calls /sales/catalog-items/paged with size=12 and converts 0-based page to 1-based', async () => {
  let requestedUrl = ''
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requestedUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          items: [
            {
              variantId: 'v-1',
              sku: 'SKU-1',
              name: 'Bồn cầu TOTO',
              brand: null,
              category: 'Bồn cầu',
              sellingPrice: 5000000,
              availableStock: 10,
              unit: 'Cái',
              isCombo: false,
            },
          ],
          page: 1,
          size: 12,
          totalElements: 15,
          totalPages: 2,
          totalRegularCount: 15,
          totalComboCount: 3,
          categories: [{ name: 'Bồn cầu', count: 15 }],
          brands: ['TOTO'],
          featuredItems: [],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }) as typeof fetch

  const store = createStore()
  const res = await store
    .dispatch(
      salesCatalogApi.endpoints.getSalesCatalogPage.initiate({
        tab: 'PRODUCT',
        keyword: 'TOTO',
        page: 2,
        size: 12,
      }),
    )
    .unwrap()

  assert.match(requestedUrl, /\/sales\/catalog-items\/paged\?/)
  assert.match(requestedUrl, /page=1/)
  assert.match(requestedUrl, /size=12/)
  assert.equal(res.page, 2)
  assert.equal(res.totalElements, 15)
  assert.equal(res.totalPages, 2)
  assert.equal(res.items.length, 1)
})

test('getSalesCatalogItemDetail calls /sales/catalog-items/detail/:idOrSku and unwraps data', async () => {
  let requestedUrl = ''
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requestedUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          item: {
            variantId: 'v-1',
            sku: 'SKU-1',
            name: 'Bồn cầu TOTO',
            brand: 'TOTO',
            category: 'Bồn cầu',
            sellingPrice: 5000000,
            availableStock: 10,
            unit: 'Cái',
            isCombo: false,
          },
          componentItems: [],
          relatedItems: [],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }) as typeof fetch

  const store = createStore()
  const res = await store
    .dispatch(salesCatalogApi.endpoints.getSalesCatalogItemDetail.initiate('SKU-1'))
    .unwrap()

  assert.match(requestedUrl, /\/sales\/catalog-items\/detail\/SKU-1/)
  assert.equal(res.item.sku, 'SKU-1')
})
