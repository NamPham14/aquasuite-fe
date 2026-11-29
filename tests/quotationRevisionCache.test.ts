import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { configureStore } from '@reduxjs/toolkit'
import { baseApi } from '../src/shared/api/baseApi.ts'
import { quotationApi } from '../src/features/sales/api/quotationApi.ts'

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

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

test('getRevisionHistory automatically refetches and updates status after markLost and createRevision', async () => {
  const rev1Id = '11111111-1111-4111-8111-111111111111'
  const rev2Id = '22222222-2222-4222-8222-222222222222'
  const rev3Id = '33333333-3333-4333-8333-333333333333'
  const quotationCode = 'QT-202611-0002'

  const dbRevisions = [
    {
      quotationId: rev2Id,
      quotationCode,
      revisionNo: 2,
      status: 'SENT',
      quotationDate: '2026-11-04',
      validUntil: '2026-12-04',
      totalAmount: 103950000,
      customerName: 'Công ty Cổ phần Xây dựng Hòa Bình',
      projectName: '123123',
      createdByName: 'Admin',
    },
    {
      quotationId: rev1Id,
      quotationCode,
      revisionNo: 1,
      status: 'LOST',
      quotationDate: '2026-11-03',
      validUntil: '2026-12-03',
      totalAmount: 67650000,
      customerName: 'Công ty Cổ phần Xây dựng Hòa Bình',
      projectName: '123123',
      createdByName: 'Admin',
    },
  ]

  let revisionHistoryFetchCount = 0

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input)
    const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()

    if (method === 'GET' && rawUrl.endsWith(`/sales/quotations/code/${quotationCode}/revisions`)) {
      revisionHistoryFetchCount += 1
      return jsonResponse(dbRevisions.map((item) => ({ ...item })))
    }

    if (method === 'POST' && rawUrl.endsWith(`/sales/quotations/${rev2Id}/lost`)) {
      dbRevisions[0] = { ...dbRevisions[0], status: 'LOST' }
      return jsonResponse({ quotationId: rev2Id, quotationCode, revisionNo: 2, status: 'LOST' })
    }

    if (method === 'POST' && rawUrl.endsWith(`/sales/quotations/${rev2Id}/revisions`)) {
      dbRevisions.unshift({
        quotationId: rev3Id,
        quotationCode,
        revisionNo: 3,
        status: 'DRAFT',
        quotationDate: '2026-11-05',
        validUntil: '2026-12-05',
        totalAmount: 103950000,
        customerName: 'Công ty Cổ phần Xây dựng Hòa Bình',
        projectName: '123123',
        createdByName: 'Admin',
      })
      return jsonResponse({ quotationId: rev3Id, quotationCode, revisionNo: 3, status: 'DRAFT' }, 201)
    }

    throw new Error(`Unexpected fetch: ${method} ${rawUrl}`)
  }) as typeof fetch

  const store = createStore()
  const sub = store.dispatch(quotationApi.endpoints.getRevisionHistory.initiate(quotationCode))

  try {
    await sub
    const initial = quotationApi.endpoints.getRevisionHistory.select(quotationCode)(store.getState())
    assert.equal(revisionHistoryFetchCount, 1)
    assert.equal(initial.data?.[0]?.revisionNo, 2)
    assert.equal(initial.data?.[0]?.status, 'SENT')

    await store
      .dispatch(
        quotationApi.endpoints.markLost.initiate({
          id: rev2Id,
          body: { lostReason: 'Khách hủy dự án' },
        })
      )
      .unwrap()

    // Wait for RTK Query tag invalidation refetch triggered by active subscription
    await new Promise((resolve) => setTimeout(resolve, 25))

    const afterMarkLost = quotationApi.endpoints.getRevisionHistory.select(quotationCode)(store.getState())
    assert.equal(revisionHistoryFetchCount, 2)
    assert.equal(afterMarkLost.data?.[0]?.quotationId, rev2Id)
    assert.equal(afterMarkLost.data?.[0]?.status, 'LOST')

    await store.dispatch(quotationApi.endpoints.createRevision.initiate(rev2Id)).unwrap()
    await new Promise((resolve) => setTimeout(resolve, 25))

    const afterCreateRevision = quotationApi.endpoints.getRevisionHistory.select(quotationCode)(store.getState())
    assert.equal(revisionHistoryFetchCount, 3)
    assert.equal(afterCreateRevision.data?.length, 3)
    assert.equal(afterCreateRevision.data?.[0]?.revisionNo, 3)
    assert.equal(afterCreateRevision.data?.[0]?.status, 'DRAFT')
  } finally {
    sub.unsubscribe()
    store.dispatch(baseApi.util.resetApiState())
  }
})
