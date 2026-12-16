import { StatusBadge, type StatusTone } from '../../../shared/ui/Badge'
import { getOrderStatusLabel, type OrderStatus } from '../types/salesOrder.types'

const STATUS_TONE: Record<OrderStatus, StatusTone> = {
  DRAFT: 'warning',
  PENDING_CONFIRMATION: 'warning',
  PROCESSING: 'accent',
  COMPLETED: 'positive',
  CANCELLED: 'danger',
}

interface OrderStatusBadgeProps {
  status: OrderStatus | string
  isInStorePickup?: boolean
  className?: string
}

export function OrderStatusBadge({
  status,
  isInStorePickup = false,
  className = '',
}: OrderStatusBadgeProps) {
  const tone = STATUS_TONE[status as OrderStatus] ?? 'neutral'
  const label = getOrderStatusLabel(status, isInStorePickup)

  return (
    <StatusBadge tone={tone} className={className}>
      {label}
    </StatusBadge>
  )
}
