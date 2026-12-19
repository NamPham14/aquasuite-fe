import assert from 'node:assert/strict'
import { test } from 'node:test'
import { register } from 'node:module'
import { JSDOM } from 'jsdom'
import { configureStore } from '@reduxjs/toolkit'
import { baseApi } from '../src/shared/api/baseApi.ts'
import { authReducer, setCredentials } from '../src/features/iam/model/authSlice.ts'
register('./loader.mjs', import.meta.url)
const React = await import('react')
const { renderToStaticMarkup } = await import('react-dom/server')
const { Provider } = await import('react-redux')
const { MemoryRouter } = await import('react-router-dom')
const { VoucherFormModal } = await import('../src/pages/management/PaymentVouchersPage.tsx')

const prefill = {
  mode: 'create', voucherBook: 'SQ-2026', voucherCategory: 'SUPPLIER_PAYMENT', payeeType: 'SUPPLIER',
  supplierId: 's1', sourceGoodsReceiptId: 'g1', sourceGrnCode: 'GRN-1', sourcePoCode: 'PO-1',
  cashAccountId: 'c1', paymentMethod: 'CASH', isPnlCounted: false, voucherDate: '2026-12-19',
  amount: '280000', paymentDiscountAmount: '0', recipientName: 'Supplier', recipientAddress: '',
  recipientBankName: '', recipientBankAccount: '', reason: 'Goods receipt', attachedDocCount: '0', attachedDocRefs: '',
}

function render(isShopOwner: boolean, goodsReceipt: boolean) {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer, auth: authReducer },
    middleware: (defaults) => defaults().concat(baseApi.middleware) })
  store.dispatch(setCredentials({ user: { id: 'u', username: 'u', email: 'u@example.test',
    roles: [isShopOwner ? 'SHOP_OWNER' : 'ACCOUNTANT'] }, accessToken: 'test', generation: store.getState().auth.sessionGeneration }))
  const data = goodsReceipt ? prefill : { ...prefill, sourceGoodsReceiptId: undefined, sourceGrnCode: undefined }
  const html = renderToStaticMarkup(React.createElement(Provider, { store },
    React.createElement(MemoryRouter, null, React.createElement(VoucherFormModal, {
      prefill: data as never, activeCashAccounts: [], isShopOwner, onClose() {}, onSaved() {},
    }))))
  store.dispatch(baseApi.util.resetApiState())
  return html
}

test('owner and accountant see one-step confirmation and locked amount for a goods receipt', () => {
  for (const isShopOwner of [true, false]) {
    const html = render(isShopOwner, true)
    assert.match(html, /Xác nhận chi/)
    assert.doesNotMatch(html, /Trình duyệt ngay sau khi tạo|Duyệt &amp; Xác nhận chi ngay/)
    assert.match(html, /id="vf-amount"[^>]*disabled=""/)
  }
})

test('other vouchers keep the existing approval controls', () => {
  const html = render(true, false)
  assert.match(html, /Trình duyệt ngay sau khi tạo/)
  assert.match(html, /Duyệt &amp; Xác nhận chi ngay/)
})

test('submitting the goods receipt form sends only the atomic payment request', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/' })
  Object.assign(globalThis, { window: dom.window, document: dom.window.document,
    HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true })
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false }
  const { createRoot } = await import('react-dom/client')
  const originalFetch = globalThis.fetch
  const calls: string[] = []
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init)
    if (req.method === 'POST') {
      calls.push(new URL(req.url).pathname)
      return Response.json({ data: { voucherId: 'v1', status: 'PAID' } })
    }
    return Response.json({ message: 'unavailable' }, { status: 404 })
  }
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer, auth: authReducer },
    middleware: (defaults) => defaults().concat(baseApi.middleware) })
  store.dispatch(setCredentials({ user: { id: 'u', username: 'u', email: 'u@example.test', roles: ['ACCOUNTANT'] },
    accessToken: 'test', generation: store.getState().auth.sessionGeneration }))
  const root = createRoot(document.getElementById('root')!)
  let saved = ''
  try {
    await React.act(async () => root.render(React.createElement(Provider, { store },
      React.createElement(MemoryRouter, null, React.createElement(VoucherFormModal, {
        prefill: prefill as never, activeCashAccounts: [], isShopOwner: false, onClose() {},
        onSaved(voucher) { saved = voucher.status },
      })))))
    await React.act(async () => { await new Promise(resolve => setTimeout(resolve, 80)) })
    await React.act(async () => {
      document.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }))
      await new Promise(resolve => setTimeout(resolve, 80))
    })
    assert.deepEqual(calls, ['/api/v1/finance/payment-vouchers/goods-receipt/confirm-paid'])
    assert.equal(saved, 'PAID')
  } finally {
    await React.act(async () => root.unmount())
    store.dispatch(baseApi.util.resetApiState())
    globalThis.fetch = originalFetch
    dom.window.close()
  }
})
