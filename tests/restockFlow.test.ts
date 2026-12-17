import assert from 'node:assert/strict'
import test from 'node:test'
import { register } from 'node:module'
import { JSDOM } from 'jsdom'
import { configureStore } from '@reduxjs/toolkit'
import { baseApi } from '../src/shared/api/baseApi.ts'

register('./loader.mjs', import.meta.url)
const { createElement: h, act } = await import('react')
const { Provider } = await import('react-redux')
const { MemoryRouter } = await import('react-router-dom')
const { PurchaseOrderCreatePage } = await import('../src/pages/management/PurchaseOrderCreatePage.tsx')

test('partial purchase requires consent and can be completed by assigning the remaining SKU', async t => {
  const dom = new JSDOM('<main></main>', { url: 'http://localhost' })
  Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })
  const { createRoot } = await import('react-dom/client')
  const root = createRoot(document.querySelector('main')!)
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer },
    middleware: g => g().concat(baseApi.middleware),
  })
  t.after(async () => {
    await act(async () => root.unmount())
    store.dispatch(baseApi.util.resetApiState())
    dom.window.close()
  })
  const supplier = { supplierId: 'a', supplierName: 'NCC A', supplierCode: 'A' }
  const line = (id: string) => ({
    sku: { variantId: id, sku: id, productName: id, supplierOptions: [{ ...supplier, lastSupplyPrice: 10 }] },
    quantity: 5,
  })
  let body, key
  t.mock.method(globalThis, 'fetch', async (request: Request) => {
    if (request.url.endsWith('/suppliers')) return Response.json({ data: [supplier] })
    if (request.url.endsWith('/restock-preview')) return Response.json({ data: {
      groups: [{ ...supplier, items: [line('v1')] }], unassignedItems: [line('v2')],
    } })
    assert.ok(request.url.endsWith('/batch'))
    key = request.headers.get('Idempotency-Key')
    body = await request.json()
    return Response.json({ data: [{ purchaseOrderId: 'po', poCode: 'PO-1' }] })
  })
  const state = { restock: true, quantityOverrides: { v1: 5, v2: 5 } }
  await act(async () => root.render(h(Provider, { store }, h(MemoryRouter, {
    initialEntries: [{ pathname: '/app/purchase-orders/new', state }],
  }, h(PurchaseOrderCreatePage)))))
  for (let i = 0; !document.querySelector('select') && i < 50; i++) {
    await act(async () => { await new Promise(r => setTimeout(r, 10)) })
  }
  const submit = document.querySelector<HTMLButtonElement>('button[type=submit]')!
  assert.equal(submit.disabled, false)
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false }
  Object.assign(globalThis, { HTMLElement: dom.window.HTMLElement })
  await act(async () => submit.click())
  assert.ok(document.querySelector('dialog')?.textContent?.includes('1 SKU chưa phân bổ'))
  assert.equal(body, undefined)
  const next = [...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Phân bổ tiếp')!
  await act(async () => next.click())
  const select = document.querySelector('select')!
  await act(async () => {
    select.value = 'a'
    select.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
  assert.equal(submit.disabled, false)
  await act(async () => { submit.click(); await new Promise(r => setTimeout(r, 25)) })
  assert.ok(key)
  assert.deepEqual(body, { groups: [{ supplierId: 'a', items: ['v2', 'v1'].map(variantId => ({
    variantId, quantity: 5, unitCost: 10,
  })) }] })
})
