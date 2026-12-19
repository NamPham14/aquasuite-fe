import assert from 'node:assert/strict'
import test from 'node:test'
import { register } from 'node:module'

register('./loader.mjs', import.meta.url)

const { getOnlineOrderNotice } = await import(
  '../src/features/sales/lib/onlineOrderPresentation.ts'
)

test('đơn COD bị hủy không còn lời nhắn thanh toán COD', () => {
  const notice = getOnlineOrderNotice('CANCELLED', 'CASH', 'UNPAID', 'SO-CANCEL-01')

  assert.equal(notice.title, 'Đơn hàng đã được hủy')
  assert.equal(notice.tone, 'danger')
  assert.match(notice.message, /không phát sinh yêu cầu thanh toán tiền mặt/)
  assert.doesNotMatch(notice.message, /thanh toán tiền mặt khi nhận hàng/)
})

test('đơn COD đang chờ giao chỉ yêu cầu thanh toán khi nhận hàng', () => {
  const notice = getOnlineOrderNotice('PROCESSING', 'CASH', 'UNPAID', 'SO-COD-01')

  assert.equal(notice.title, 'Đơn hàng COD đang chờ giao')
  assert.match(notice.message, /thanh toán tiền mặt.*khi nhận hàng/)
})

test('đơn COD đã hoàn tất không còn trạng thái đặt hàng thành công', () => {
  const notice = getOnlineOrderNotice('COMPLETED', 'CASH', 'PAID', 'SO-COD-02')

  assert.equal(notice.title, 'Đơn hàng đã hoàn tất')
  assert.doesNotMatch(notice.title, /thành công/)
})

test('đơn PayOS đã hủy không còn yêu cầu thanh toán mới', () => {
  const notice = getOnlineOrderNotice('CANCELLED', 'BANK_TRANSFER', 'UNPAID', 'SO-PAY-01')

  assert.equal(notice.title, 'Đơn hàng đã được hủy')
  assert.match(notice.message, /không phát sinh yêu cầu thanh toán tiền mặt/)
  assert.doesNotMatch(notice.message, /hoàn tất thanh toán PayOS/)
})

test('đơn PayOS đã thanh toán giữ thông báo thanh toán thành công', () => {
  const notice = getOnlineOrderNotice('PENDING_CONFIRMATION', 'BANK_TRANSFER', 'PAID', 'SO-PAY-02')

  assert.equal(notice.title, 'Thanh toán PayOS thành công')
  assert.equal(notice.tone, 'success')
})
