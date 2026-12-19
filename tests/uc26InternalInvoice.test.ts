import assert from 'node:assert/strict'
import { test } from 'node:test'
import { register } from 'node:module'
import { configureStore } from '@reduxjs/toolkit'
import { baseApi } from '../src/shared/api/baseApi.ts'
import { authReducer } from '../src/features/iam/model/authSlice.ts'
register('./loader.mjs', import.meta.url)
const React = await import('react')
const { renderToStaticMarkup } = await import('react-dom/server')
const { Provider } = await import('react-redux')
const { MemoryRouter } = await import('react-router-dom')
const { salesOrderApi } = await import('../src/features/sales/api/salesOrderApi.ts')
await import('../src/features/sales/api/salesCatalogApi.ts')
const { OrderInvoicesModal } = await import('../src/features/sales/components/OrderInvoicesModal.tsx')

test('hóa đơn thay thế nội bộ hiển thị riêng, giữ lịch sử và tổng tiền đã phát hành', async () => {
  const store = configureStore({ reducer: { [baseApi.reducerPath]: baseApi.reducer, auth: authReducer }, middleware: (g) => g().concat(baseApi.middleware) })
  const common = { orderId: 'order', orderCode: 'SO-1', customerId: 'customer', batchNo: 1, batchName: 'Đợt 1', issueDate: '2026-12-18', subtotal: 100, discountAmount: 0, taxAmount: 10, totalAmount: 110, createdBy: 'actor', createdAt: '2026-12-18', editable: false, lockedByModificationRequest: false, items: [] }
  await store.dispatch(salesOrderApi.util.upsertQueryData('getOrderInvoices', 'order', [
    { ...common, invoiceId: 'old', invoiceCode: 'OLD', invoiceType: 'STORE', status: 'CANCELLED' },
    { ...common, invoiceId: 'new', invoiceCode: 'NEW', invoiceType: 'INTERNAL_REPLACEMENT', originalInvoiceId: 'old', status: 'ISSUED' },
  ]))
  const html = renderToStaticMarkup(React.createElement(Provider, { store },
    React.createElement(MemoryRouter, null, React.createElement(OrderInvoicesModal, { isOpen: true, mode: 'issue', onClose: () => {}, orderId: 'order', orderCode: 'SO-1', orderType: 'RETAIL', orderStatus: 'PROCESSING', canManageInvoices: true }))))
  assert.match(html, /Đã thay thế nội bộ/)
  assert.match(html, /Thay thế nội bộ/)
  assert.match(html, /110/)
  store.dispatch(baseApi.util.resetApiState())
})
