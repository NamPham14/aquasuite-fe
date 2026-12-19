import assert from 'node:assert/strict'
import { test } from 'node:test'
import { configureStore } from '@reduxjs/toolkit'
import { baseApi } from '../src/shared/api/baseApi.ts'
import { authReducer, setCredentials } from '../src/features/iam/model/authSlice.ts'
import { paymentVoucherApi } from '../src/features/finance/api/paymentVoucherApi.ts'

test('goods receipt payment sends one request and returns the paid voucher', async () => {
  const original = globalThis.fetch
  const requests: Request[] = []
  globalThis.fetch = async (input) => {
    const request = input instanceof Request ? input : new Request(input)
    requests.push(request.clone())
    return new Response(JSON.stringify({ success: true, data: { voucherId: 'v1', status: 'PAID' } }), {
      headers: { 'Content-Type': 'application/json' },
    })
  }
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer, auth: authReducer },
    middleware: (defaults) => defaults().concat(baseApi.middleware),
  })
  store.dispatch(setCredentials({ user: { id: 'u1', username: 'u1', email: 'u@example.test', roles: ['ACCOUNTANT'] },
    accessToken: 'test-token', generation: store.getState().auth.sessionGeneration }))
  try {
    const result = await store.dispatch(paymentVoucherApi.endpoints.createPaidGoodsReceiptVoucher.initiate({
      idempotencyKey: '00000000-0000-4000-8000-000000000001', sourceGoodsReceiptId: 'gr1',
      voucherCategory: 'SUPPLIER_PAYMENT', payeeType: 'SUPPLIER', supplierId: 's1',
      cashAccountId: 'cash1', paymentMethod: 'CASH', amount: 280000,
      recipientName: 'Supplier', reason: 'Goods receipt payment',
    })).unwrap()
    assert.equal(result.status, 'PAID')
    assert.equal(requests.length, 1)
    assert.equal(requests[0].method, 'POST')
    assert.match(requests[0].url, /\/finance\/payment-vouchers\/goods-receipt\/confirm-paid$/)
    const body = await requests[0].json() as { sourceGoodsReceiptId: string; amount: number }
    assert.equal(body.sourceGoodsReceiptId, 'gr1')
    assert.equal(body.amount, 280000)
  } finally {
    globalThis.fetch = original
    store.dispatch(baseApi.util.resetApiState())
  }
})
