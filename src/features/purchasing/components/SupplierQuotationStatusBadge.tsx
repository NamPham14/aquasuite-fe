import { StatusBadge, type StatusTone } from '../../../shared/ui/Badge'
import type { SupplierQuotationStatus } from '../types/supplierQuotation.types'

const STATUS_MAP: Record<SupplierQuotationStatus, { label: string; tone: StatusTone }> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  ACTIVE: { label: 'Đang hiệu lực', tone: 'accent' },
  ACCEPTED: { label: 'Đã chốt', tone: 'positive' },
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'neutral' },
}

export function SupplierQuotationStatusBadge({
  status,
  expired,
}: {
  status: SupplierQuotationStatus
  expired?: boolean
}) {
  if (expired && (status === 'ACTIVE' || status === 'ACCEPTED')) {
    return <StatusBadge tone="danger">Hết hạn</StatusBadge>
  }
  const cfg = STATUS_MAP[status] ?? { label: status, tone: 'neutral' as StatusTone }
  return <StatusBadge tone={cfg.tone}>{cfg.label}</StatusBadge>
}
