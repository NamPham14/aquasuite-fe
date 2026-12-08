import { StatusBadge, type StatusTone } from '../../../shared/ui/Badge'
import type { SupplierContractEffectiveStatus } from '../types/supplierContract.types'

const EFFECTIVE_STATUS_MAP: Record<
  SupplierContractEffectiveStatus,
  { label: string; tone: StatusTone }
> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  NOT_YET_EFFECTIVE: { label: 'Chưa hiệu lực', tone: 'warning' },
  EFFECTIVE: { label: 'Đang hiệu lực', tone: 'positive' },
  EXPIRED: { label: 'Hết hạn', tone: 'danger' },
  TERMINATED: { label: 'Đã chấm dứt', tone: 'danger' },
  ARCHIVED: { label: 'Đã lưu trữ', tone: 'neutral' },
}

export function SupplierContractStatusBadge({
  effectiveStatus,
}: {
  effectiveStatus: SupplierContractEffectiveStatus
}) {
  const cfg = EFFECTIVE_STATUS_MAP[effectiveStatus] ?? {
    label: effectiveStatus,
    tone: 'neutral' as StatusTone,
  }
  return <StatusBadge tone={cfg.tone}>{cfg.label}</StatusBadge>
}
