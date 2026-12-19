import assert from 'node:assert/strict'
import test from 'node:test'
import { register } from 'node:module'
import { JSDOM } from 'jsdom'
import { configureStore } from '@reduxjs/toolkit'
import { baseApi } from '../src/shared/api/baseApi.ts'
register('./loader.mjs', import.meta.url)
const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/' })
Object.assign(globalThis, { window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true })
dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
dom.window.HTMLDialogElement.prototype.close = function () { this.open = false }
const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { Provider } = await import('react-redux')
const { MemoryRouter } = await import('react-router-dom')
const { salesOrderApi } = await import('../src/features/sales/api/salesOrderApi.ts')
const { salesCatalogApi } = await import('../src/features/sales/api/salesCatalogApi.ts')
const { CreateRequestDialog } = await import('../src/pages/management/OrderModificationRequestsPage.tsx')

test('chọn mã SKU hiển thị nhưng gửi UUID biến thể khi tạo yêu cầu đổi', async () => {
  const store = configureStore({ reducer: { api: baseApi.reducer }, middleware: g => g().concat(baseApi.middleware) })
  const root = createRoot(document.getElementById('root')!)
  const originalFetch = globalThis.fetch
  const newId = 'd9bcb5c8-651f-4376-a7d2-413d216e3b85'
  let submitted: any
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init)
    if (req.method === 'POST') { submitted = await req.json(); return Response.json({ data: { id: 'request' } }) }
    return Response.json({ data: [] })
  }
  const change = async (element: HTMLSelectElement, value: string) => act(async () => {
    element.value = value
    element.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
  try {
    await store.dispatch(salesOrderApi.util.upsertQueryData('getSalesOrders', { page: 1, size: 100 }, { items: [{ orderId: 'order', orderCode: 'SO-1', customerName: 'Khách', orderStatus: 'PROCESSING' }], totalPages: 1 } as never))
    await store.dispatch(salesOrderApi.util.upsertQueryData('getSalesOrderById', 'order', { items: [{ orderItemId: 'line', variantId: 'old-id', variantName: 'SKU cũ', quantity: 1 }] } as never))
    await store.dispatch(salesCatalogApi.util.upsertQueryData('getSalesCatalogItems', undefined, [
      { variantId: 'old-id', sku: 'OLD', name: 'SKU cũ', sellingPrice: 220000, availableStock: 10 },
      { variantId: newId, sku: 'ARTDNAC06', name: 'Mặt trầu 5 chấu', sellingPrice: 250000, availableStock: 0 },
    ] as never))
    await act(async () => root.render(React.createElement(Provider, { store } as never, React.createElement(MemoryRouter, null, React.createElement(CreateRequestDialog, { onClose() {}, onSuccess() {} })))))
    await change(document.querySelectorAll('select')[0], 'order')
    await change(document.querySelectorAll('select')[1], 'ITEM_CHANGE')
    await act(async () => { [...document.querySelectorAll('button')].find(b => b.textContent?.includes('Thêm dòng'))!.click() })
    await change(document.querySelectorAll('select')[2], 'line')
    await change(document.querySelectorAll('select')[3], 'SWAP')
    const picker = document.querySelectorAll('select')[4]
    assert.match(picker.textContent!, /ARTDNAC06.*Mặt trầu 5 chấu.*Còn 0/)
    assert.doesNotMatch(picker.textContent!, /SKU cũ/)
    await change(picker, newId)
    const reason = document.querySelector('textarea')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value')!.set!.call(reason, 'Khách yêu cầu đổi')
      reason.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    })
    await act(async () => { document.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); await new Promise(resolve => setTimeout(resolve, 60)) })
    assert.equal(submitted.items[0].requestedVariantId, newId)
    assert.notEqual(submitted.items[0].requestedVariantId, 'ARTDNAC06')
  } finally {
    await act(async () => root.unmount())
    store.dispatch(baseApi.util.resetApiState())
    globalThis.fetch = originalFetch
  }
})
