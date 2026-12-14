import { StatusBadge } from '../../../shared/ui/Badge'
import type { SupplierStatus } from '../types/supplier.types'

export function SupplierStatusBadge({ status }: { status: SupplierStatus }) {
  return (
    <StatusBadge tone={status === 'ACTIVE' ? 'positive' : 'neutral'}>
      {status === 'ACTIVE' ? 'Đang hợp tác' : 'Ngừng hợp tác'}
    </StatusBadge>
  )
}
