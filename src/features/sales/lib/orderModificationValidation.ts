import type { CreateOrderModificationItemPayload } from '../types/orderModificationRequest.types.ts'

export const EMPTY_ORDER_MESSAGE = 'Không thể bỏ hết hàng bằng yêu cầu đổi hoặc giảm hàng. Vui lòng giữ lại ít nhất một sản phẩm hoặc chọn hủy toàn bộ đơn.'

export function removesAllOrderItems(orderItems: { orderItemId: string; quantity: number }[], changes: CreateOrderModificationItemPayload[]): boolean {
  const removed = new Set(changes.filter((item) => item.changeAction === 'REMOVE').map((item) => item.orderItemId))
  return !orderItems.some((item) => item.quantity > 0 && !removed.has(item.orderItemId))
}

export function orderStatusLabel(status: string): string {
  const labels: Record<string, string> = { DRAFT: 'nháp', PENDING_CONFIRMATION: 'chờ xác nhận', PROCESSING: 'đang xử lý', COMPLETED: 'đã hoàn tất', CANCELLED: 'đã hủy', PENDING_CANCEL: 'đang chờ hủy' }
  return labels[status] ?? status
}
