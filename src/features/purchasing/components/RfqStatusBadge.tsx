import { StatusBadge, type StatusTone } from '../../../shared/ui/Badge'
import type { RfqStatus } from '../types/rfq.types'

const STATUS_CONFIG: Record<RfqStatus, { label: string; tone: StatusTone }> = {
  DRAFT: { label: 'Bản nháp', tone: 'neutral' },
  SENT: { label: 'Đã gửi NCC', tone: 'warning' },
  QUOTED: { label: 'Đã có báo giá', tone: 'accent' },
  CLOSED: { label: 'Đã đóng', tone: 'positive' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
}

export function RfqStatusBadge({ status }: { status: RfqStatus }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, tone: 'neutral' as StatusTone }
  return <StatusBadge tone={cfg.tone}>{cfg.label}</StatusBadge>
}
