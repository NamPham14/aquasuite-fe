import assert from 'node:assert/strict'
import test from 'node:test'
import { register } from 'node:module'
import type { Delivery } from '../src/features/fulfillment/types/delivery.types.ts'

register('./loader.mjs', import.meta.url)
const React = await import('react')
const { renderToStaticMarkup } = await import('react-dom/server')
const { MemoryRouter } = await import('react-router-dom')
const { JSDOM } = await import('jsdom')
const { DeliveryOrderGroups } = await import('../src/features/fulfillment/components/DeliveryOrderGroups.tsx')

function render(rows: Delivery[], canViewOrder = true) {
  return new JSDOM(renderToStaticMarkup(React.createElement(MemoryRouter, null,
    React.createElement(DeliveryOrderGroups, {
      rows,
      canViewOrder,
      renderDeliveries: (deliveries: Delivery[]) => React.createElement('ul', null,
        deliveries.map(row => React.createElement('li', { key: row.deliveryId }, row.deliveryCode))),
    }),
  ))).window.document
}

test('non-adjacent deliveries from the same order appear under one expanded order group', () => {
  const rows = [
    { deliveryId: 'd1', deliveryCode: 'DEL-1', orderId: 'order-a', deliveryStatus: 'ASSIGNED' },
    { deliveryId: 'd2', deliveryCode: 'DEL-2', orderId: 'order-b', deliveryStatus: 'DELIVERED' },
    { deliveryId: 'd3', deliveryCode: 'DEL-3', orderId: 'order-a', deliveryStatus: 'ASSIGNED' },
  ] as Delivery[]
  const doc = render(rows)
  const groups = doc.querySelectorAll('tr[data-order-id]')
  assert.equal(groups.length, 2)
  assert.equal(groups[0].querySelector('button')?.getAttribute('aria-expanded'), 'true')
  assert.equal(groups[0].nextElementSibling?.getAttribute('hidden'), null)
  assert.equal(groups[0].nextElementSibling?.querySelector('td')?.getAttribute('colspan'), '3')
  assert.deepEqual(Array.from(groups[0].nextElementSibling!.querySelectorAll('li'), row => row.textContent), ['DEL-1', 'DEL-3'])
  assert.deepEqual(Array.from(groups[1].nextElementSibling!.querySelectorAll('li'), row => row.textContent), ['DEL-2'])
  assert.equal(groups[0].querySelector('a')?.getAttribute('href'), '/app/orders/order-a')
  assert.match(doc.body.textContent!, /trang khác/)
  assert.equal(rows[1].deliveryId, 'd2')
})

test('an empty delivery page displays the empty state without order groups', () => {
  const doc = render([])
  assert.equal(doc.querySelectorAll('tr[data-order-id]').length, 0)
  assert.match(doc.querySelector('[role="status"]')?.textContent ?? '', /Không có đợt giao/)
})

test('parent toggle collapses only its child row and exposes matching accessibility controls', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/' })
  const previousAct = Object.getOwnPropertyDescriptor(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
  Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, configurable: true })
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true })
  Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true })
  const { createRoot } = await import('react-dom/client')
  const root = createRoot(dom.window.document.getElementById('root')!)
  try {
    await React.act(async () => root.render(React.createElement(MemoryRouter, null,
      React.createElement(DeliveryOrderGroups, {
        rows: [
          { deliveryId: 'd1', deliveryCode: 'DEL-1', orderId: 'order-a', deliveryStatus: 'ASSIGNED' },
          { deliveryId: 'd2', deliveryCode: 'DEL-2', orderId: 'order-b', deliveryStatus: 'DELIVERED' },
        ] as Delivery[],
        renderDeliveries: rows => React.createElement('p', null, rows[0].deliveryCode),
      }),
    )))
    const parents = dom.window.document.querySelectorAll('tr[data-order-id]')
    const toggle = parents[0].querySelector('button')!
    const child = parents[0].nextElementSibling as HTMLElement
    assert.equal(toggle.getAttribute('aria-controls'), child.id)
    await React.act(async () => toggle.click())
    assert.equal(toggle.getAttribute('aria-expanded'), 'false')
    assert.equal(child.hidden, true)
    assert.equal((parents[1].nextElementSibling as HTMLElement).hidden, false)
    await React.act(async () => toggle.click())
    assert.equal(child.hidden, false)
  } finally {
    await React.act(async () => root.unmount())
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow)
    else Reflect.deleteProperty(globalThis, 'window')
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument)
    else Reflect.deleteProperty(globalThis, 'document')
    if (previousAct) Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', previousAct)
    else Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
    dom.window.close()
  }
})


test('shipper groups retain delivery children without linking to management order details', () => {
  const doc = render([{ deliveryId: 'd1', deliveryCode: 'DEL-1', orderId: 'order-a', deliveryStatus: 'ASSIGNED' }] as Delivery[], false)
  assert.equal(doc.querySelector('a[href="/app/orders/order-a"]'), null)
  assert.equal(doc.querySelectorAll('tr[data-order-id]').length, 1)
  assert.match(doc.querySelector('li')?.textContent ?? '', /DEL-1/)
  assert.ok(doc.querySelector('[title="ID đơn hàng"]')?.classList.contains('whitespace-nowrap'))
})
