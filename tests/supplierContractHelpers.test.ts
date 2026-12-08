import test from 'node:test'
import assert from 'node:assert/strict'
import { formatContractPaymentSummary } from '../src/features/purchasing/types/supplierContract.types.ts'

test('formatContractPaymentSummary định dạng đúng 3 kiểu điều khoản thanh toán', () => {
  assert.equal(formatContractPaymentSummary('ON_DELIVERY', null, null), 'Trả ngay khi giao hàng')
  assert.equal(formatContractPaymentSummary('NET_DAYS', 30, null), 'Trả sau 30 ngày từ ngày nhập')
  assert.equal(
    formatContractPaymentSummary('SETTLE_BY_DATE', null, '2027-12-31'),
    'Chốt thanh toán đến 2027-12-31',
  )
})
