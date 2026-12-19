import { test } from 'node:test'
import assert from 'node:assert/strict'
import { removesAllOrderItems, orderStatusLabel } from '../src/features/sales/lib/orderModificationValidation.ts'

test('chặn bỏ toàn bộ dòng, vẫn cho giảm hoặc đổi SKU', () => {
  const order = [{ orderItemId: 'a', quantity: 2 }, { orderItemId: 'b', quantity: 1 }]
  assert.equal(removesAllOrderItems(order, [{ orderItemId: 'a', changeAction: 'REMOVE' }, { orderItemId: 'b', changeAction: 'REMOVE' }]), true)
  assert.equal(removesAllOrderItems(order, [{ orderItemId: 'a', changeAction: 'REMOVE' }, { orderItemId: 'b', changeAction: 'SWAP' }]), false)
  assert.equal(removesAllOrderItems(order, [{ orderItemId: 'a', changeAction: 'REMOVE' }, { orderItemId: 'b', changeAction: 'REDUCE', requestedQuantity: 0.5 }]), false)
})

test('hiển thị rõ trạng thái đơn bằng tiếng Việt', () => {
  assert.equal(orderStatusLabel('COMPLETED'), 'đã hoàn tất')
  assert.equal(orderStatusLabel('CANCELLED'), 'đã hủy')
})
