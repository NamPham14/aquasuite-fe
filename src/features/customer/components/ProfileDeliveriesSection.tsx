import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  Clock,
  MapPin,
  Package,
  PackageCheck,
  RefreshCw,
  Truck,
  UserCheck,
  Warehouse,
} from 'lucide-react'
import { formatDateTime, formatVnd } from '../../../shared/lib/money.ts'
import type { DeliveryStatus } from '../../fulfillment/types/delivery.types.ts'
import { CustomerEditorialModal } from '../../servicedesk/components/CustomerEditorialModal.tsx'
import {
  useGetMyCustomerDeliveriesQuery,
  useGetMyCustomerDeliveryPhotoQuery,
} from '../api/customerTrackingApi.ts'
import type { CustomerDeliveryTracking } from '../types/tracking.types.ts'

const STATUS_META: Record<
  DeliveryStatus,
  { label: string; step: number; badgeClass: string }
> = {
  DRAFT: {
    label: 'Chờ xuất kho',
    step: 0,
    badgeClass: 'bg-[#FAF9F6] text-[#78736A] border-[#D6D1C7]',
  },
  DISPATCHED: {
    label: 'Đã xuất kho · Chờ điều phối',
    step: 1,
    badgeClass: 'bg-[#FAF9F6] text-[#8C6D46] border-[#C5B091]/70',
  },
  ASSIGNED: {
    label: 'Đã phân công shipper',
    step: 2,
    badgeClass: 'bg-[#FAF9F6] text-[#171614] border-[#171614]/35',
  },
  IN_TRANSIT: {
    label: 'Đang vận chuyển',
    step: 3,
    badgeClass: 'bg-[#171614] text-[#FAF9F6] border-[#171614]',
  },
  RESCHEDULED: {
    label: 'Hẹn giao lại',
    step: 2,
    badgeClass: 'bg-[#FAF9F6] text-[#8C6D46] border-[#8C6D46]/60',
  },
  DELIVERED: {
    label: 'Đã giao thành công',
    step: 4,
    badgeClass: 'bg-[#F3F8F5] text-[#14532D] border-[#14532D]/30',
  },
  FAILED: {
    label: 'Giao không thành công',
    step: 0,
    badgeClass: 'bg-[#FEF2F2] text-[#991B1B] border-[#991B1B]/30',
  },
  CANCELLED: {
    label: 'Đã hủy chuyến giao',
    step: 0,
    badgeClass: 'bg-[#F5F2EC] text-[#78736A] border-[#D6D1C7]',
  },
}

const PROGRESS_STEPS = [
  'Xuất kho',
  'Phân công',
  'Đang giao',
  'Hoàn tất bàn giao',
] as const

type DeliveryFilter = 'ALL' | 'ACTIVE' | 'DELIVERED' | 'EXCEPTION'

function formatDeliveryNote(note?: string | null): string | null {
  if (!note || !note.trim()) return null
  const lines = note
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const reasonIdx = line.lastIndexOf('reason:')
      if (reasonIdx >= 0) {
        return line.slice(reasonIdx + 'reason:'.length).trim()
      }
      return line
    })
  return lines.length > 0 ? lines.join(' · ') : null
}

function formatCompactDeliveryCode(code?: string | null): string {
  const trimmed = (code ?? '').trim()
  if (!trimmed) return '—'
  // Thu gọn mã dạng DL-<uuid> để dễ đọc trên card, vẫn giữ bản đầy đủ trong tooltip
  if (trimmed.length > 24 && trimmed.includes('-')) {
    return `${trimmed.slice(0, 11)}…${trimmed.slice(-4)}`
  }
  return trimmed
}

function formatWarehouseLabel(code?: string | null): string {
  const trimmed = (code ?? '').trim()
  if (!trimmed) return 'Showroom'
  if (trimmed === 'WH_MAIN') return 'Kho trung tâm'
  return trimmed
}

function formatRecipientInfo(
  recipientName?: string | null,
  recipientPhone?: string | null,
  deliveryAddress?: string | null,
): { name: string; phone: string; address: string } {
  const rawName = (recipientName ?? '').trim()
  const rawPhone = (recipientPhone ?? '').trim()
  const rawAddr = (deliveryAddress ?? '').trim()

  const embedded = rawAddr.match(/^(.+?)\s*\((\d{8,13})\)\s*[-–]\s*(.+)$/)
  if (embedded) {
    const addrName = embedded[1].trim()
    const addrPhone = embedded[2].trim()
    const cleanAddr = embedded[3].trim()
    const isPlaceholderName =
      !rawName ||
      rawName.toLowerCase().includes('khách hàng mẫu') ||
      rawName.toLowerCase() === addrName.toLowerCase()
    return {
      name: isPlaceholderName ? addrName : rawName,
      phone: rawPhone || addrPhone,
      address: cleanAddr,
    }
  }

  return {
    name: rawName || 'Khách nhận hàng',
    phone: rawPhone,
    address: rawAddr,
  }
}

function formatDeliveryLineProduct(
  productName?: string | null,
  variantName?: string | null,
): { name: string; variant: string | null } {
  const base = (productName ?? '').trim() || 'Thiết bị AquaSuite'
  const rawVariant = (variantName ?? '').trim()
  if (!rawVariant || rawVariant.toLowerCase() === base.toLowerCase()) {
    return { name: base, variant: null }
  }
  if (rawVariant.toLowerCase().startsWith(base.toLowerCase())) {
    let suffix = rawVariant
      .slice(base.length)
      .replace(/^[\s·\-–:]+/, '')
      .trim()
    if (suffix.startsWith('(') && suffix.endsWith(')')) {
      suffix = suffix.slice(1, -1).trim()
    }
    return { name: base, variant: suffix || null }
  }
  return { name: base, variant: rawVariant }
}

function getUnassignedShipperCopy(status: DeliveryStatus): string {
  if (status === 'DELIVERED') return 'Đội giao nhận Showroom'
  if (status === 'FAILED' || status === 'CANCELLED') return 'Chưa ghi nhận nhân sự'
  return 'Đang sắp xếp nhân sự giao hàng'
}

function CustomerProofPhoto({
  deliveryId,
  photoId,
  index,
  onPreview,
}: {
  deliveryId: string
  photoId: string
  index: number
  onPreview: (url: string, index: number) => void
}) {
  const {
    data: objectUrl,
    isLoading,
    isError,
    refetch,
  } = useGetMyCustomerDeliveryPhotoQuery({ id: deliveryId, photoId })

  if (isLoading) {
    return (
      <div className="h-32 border border-[#E6E2DA] bg-[#FAF9F6] flex items-center justify-center text-[11px] text-[#78736A]">
        Đang tải ảnh {index + 1}…
      </div>
    )
  }

  if (isError || !objectUrl) {
    return (
      <div className="h-32 border border-[#E6E2DA] bg-[#FAF9F6] p-3 flex flex-col items-center justify-center gap-1.5 text-[11px] text-[#991B1B]">
        <span>Lỗi tải ảnh {index + 1}</span>
        <button
          type="button"
          onClick={() => void refetch()}
          className="underline text-[#171614] cursor-pointer"
        >
          Thử lại
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={() => onPreview(objectUrl, index)}
      aria-label={`Xem ảnh bàn giao ${index + 1}`}
      className="group border border-[#E6E2DA] bg-[#FAF9F6] hover:border-[#171614] transition-colors cursor-pointer text-left overflow-hidden"
    >
      <div className="h-28 w-full bg-white border-b border-[#E6E2DA] overflow-hidden">
        <img
          src={objectUrl}
          alt={`Ảnh bàn giao ${index + 1}`}
          className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
        />
      </div>
      <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.12em] text-[#6B6760] group-hover:text-[#171614]">
        <span>Ảnh bàn giao #{index + 1}</span>
        <ArrowUpRight className="h-3 w-3 shrink-0 text-[#8C6D46]" aria-hidden="true" />
      </div>
    </button>
  )
}

function getDeliverySummaryMeta(item: CustomerDeliveryTracking) {
  const { delivery } = item
  const meta = STATUS_META[delivery.deliveryStatus] ?? {
    label: delivery.deliveryStatus,
    step: 0,
    badgeClass: 'bg-[#FAF9F6] text-[#171614] border-[#E6E2DA]',
  }
  const cleanNote = formatDeliveryNote(delivery.note)
  const isException =
    delivery.deliveryStatus === 'FAILED' || delivery.deliveryStatus === 'CANCELLED'
  const hasCod = Boolean(delivery.codRequired && (delivery.codAmount ?? 0) > 0)
  const recipient = formatRecipientInfo(
    delivery.recipientName,
    delivery.recipientPhone,
    delivery.deliveryAddress,
  )
  const compactCode = formatCompactDeliveryCode(delivery.deliveryCode)
  return { meta, cleanNote, isException, hasCod, recipient, compactCode }
}

function DeliveryListRow({
  item,
  onSelect,
}: {
  item: CustomerDeliveryTracking
  onSelect: () => void
}) {
  const { delivery, orderCode, shipperName, items, photos } = item
  const { meta, isException, hasCod, recipient, compactCode } =
    getDeliverySummaryMeta(item)

  const leadItem = items[0]
    ? formatDeliveryLineProduct(items[0].productName, items[0].variantName)
    : null
  const totalQuantity = items.reduce((sum, line) => sum + line.quantity, 0)

  const timeHighlight = delivery.deliveredAt
    ? {
        label: `Bàn giao ${formatDateTime(delivery.deliveredAt)}`,
        className: 'text-[#14532D] font-medium',
      }
    : delivery.scheduledDate
      ? {
          label: `Dự kiến ${formatDateTime(delivery.scheduledDate)}`,
          className: 'text-[#57534E]',
        }
      : {
          label: `Cập nhật ${formatDateTime(delivery.updatedAt)}`,
          className: 'text-[#78736A]',
        }

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group w-full text-left px-5 py-4 bg-white hover:bg-[#FAF9F6] transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <span className="min-w-0 flex-1 space-y-1.5 block">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          {orderCode ? (
            <span className="font-mono font-semibold tracking-wide text-[#171614]">
              Đơn {orderCode}
            </span>
          ) : (
            <span
              title={delivery.deliveryCode}
              className="font-mono font-semibold tracking-wide text-[#171614]"
            >
              {compactCode}
            </span>
          )}
          {delivery.batchNo != null && (
            <>
              <span className="text-[#D6D1C7]" aria-hidden="true">
                &bull;
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6D46]">
                Đợt {delivery.batchNo}
              </span>
            </>
          )}
          {orderCode && (
            <>
              <span className="text-[#D6D1C7]" aria-hidden="true">
                &bull;
              </span>
              <span
                title={delivery.deliveryCode}
                className="font-mono text-[11px] text-[#78736A]"
              >
                Chuyến {compactCode}
              </span>
            </>
          )}
        </span>

        {leadItem ? (
          <span className="flex items-center gap-2 text-xs text-[#171614] min-w-0">
            <Package className="h-3.5 w-3.5 text-[#8C6D46] shrink-0" aria-hidden="true" />
            <span className="font-medium truncate">
              {leadItem.name}
              {items.length > 1 ? ` (+${items.length - 1} thiết bị khác)` : ''}
            </span>
            <span className="font-mono text-[11px] text-[#78736A] shrink-0">
              &times;{totalQuantity}
            </span>
          </span>
        ) : (
          <span className="block text-xs text-[#78736A]">
            Chưa có danh sách thiết bị chi tiết
          </span>
        )}

        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[#78736A]">
          <span className="text-[#57534E]">{recipient.name}</span>
          <span className="text-[#D6D1C7]" aria-hidden="true">
            &bull;
          </span>
          <span>{shipperName || formatWarehouseLabel(delivery.warehouseCode)}</span>
          <span className="text-[#D6D1C7]" aria-hidden="true">
            &bull;
          </span>
          <span className={`tabular-nums ${timeHighlight.className}`}>
            {timeHighlight.label}
          </span>
          {photos.length > 0 && (
            <>
              <span className="text-[#D6D1C7]" aria-hidden="true">
                &bull;
              </span>
              <span className="inline-flex items-center gap-1 text-[#57534E]">
                <Camera className="h-3 w-3 text-[#8C6D46]" aria-hidden="true" />
                <span>{photos.length} ảnh</span>
              </span>
            </>
          )}
          {hasCod && (
            <>
              <span className="text-[#D6D1C7]" aria-hidden="true">
                &bull;
              </span>
              <span className="font-semibold text-[#8C6D46] tabular-nums">
                COD {formatVnd(delivery.codAmount)}
              </span>
            </>
          )}
          {!isException && (
            <>
              <span className="text-[#D6D1C7]" aria-hidden="true">
                &bull;
              </span>
              <span className="tabular-nums">Tiến độ {meta.step}/4</span>
            </>
          )}
        </span>
      </span>

      <span className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
        <span
          className={`px-2.5 py-0.5 border text-[10px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
        <span className="inline-flex items-center gap-1.5 border border-[#D6D1C7] bg-[#FAF9F6] group-hover:border-[#171614] group-hover:bg-[#171614] group-hover:text-[#FAF9F6] px-3 h-8 text-[10px] uppercase tracking-[0.14em] font-semibold text-[#171614] transition-colors whitespace-nowrap">
          <span>Xem chi tiết</span>
          <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
        </span>
      </span>
    </button>
  )
}

function DeliveryDetailContent({
  item,
  onPreviewPhoto,
}: {
  item: CustomerDeliveryTracking
  onPreviewPhoto: (url: string, index: number) => void
}) {
  const { delivery, shipperName, shipperPhone, items, photos } = item
  const { meta, cleanNote, isException, hasCod, recipient } =
    getDeliverySummaryMeta(item)
  const stepTimestamps: (string | null | undefined)[] = [
    meta.step >= 1 ? delivery.dispatchDate || delivery.confirmedAt : null,
    meta.step >= 2 ? delivery.assignedAt : null,
    meta.step >= 3 ? delivery.startedAt : null,
    meta.step >= 4 ? delivery.deliveredAt : null,
  ]

  return (
    <div className="p-6 space-y-5">
      {/* Tóm tắt trạng thái & mã đầy đủ */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E6E2DA]">
        <div className="space-y-1 min-w-0">
          <p className="font-mono text-[11px] text-[#57534E] break-all">
            Mã chuyến giao: <span className="text-[#171614] font-semibold">{delivery.deliveryCode}</span>
          </p>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[#78736A]">
            <span className="inline-flex items-center gap-1">
              <Warehouse className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{formatWarehouseLabel(delivery.warehouseCode)}</span>
            </span>
            <span className="text-[#D6D1C7]" aria-hidden="true">
              &bull;
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Cập nhật {formatDateTime(delivery.updatedAt)}</span>
            </span>
          </div>
        </div>

        <span
          className={`px-2.5 py-0.5 border text-[10px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap shrink-0 ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      {/* Thanh tiến trình kết nối liên tục theo mốc thời gian */}
      {isException ? (
        <div className="flex items-start gap-2.5 border border-[#991B1B]/25 bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold uppercase tracking-[0.12em]">
              {meta.label}
            </p>
            {cleanNote && <p className="mt-0.5 text-[#7F1D1D]">{cleanNote}</p>}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-0 border border-[#E6E2DA] bg-[#FAF9F6] px-4 py-3.5">
          {PROGRESS_STEPS.map((label, idx) => {
            const stepNum = idx + 1
            const reached = meta.step >= stepNum
            const active = meta.step === stepNum && meta.step < 4
            const isFinalCompleted = stepNum === 4 && meta.step === 4
            const leftReached = idx > 0 && meta.step >= stepNum
            const rightReached = idx < PROGRESS_STEPS.length - 1 && meta.step >= stepNum + 1
            const stepTime = stepTimestamps[idx]

            const nodeClass = isFinalCompleted
              ? 'bg-[#14532D] text-[#FAF9F6] border-[#14532D]'
              : reached && !active
                ? 'bg-[#171614] text-[#FAF9F6] border-[#171614]'
                : active
                  ? 'bg-white text-[#8C6D46] border-[#8C6D46] ring-2 ring-[#8C6D46]/15'
                  : 'bg-white text-[#9C978E] border-[#D6D1C7]'

            return (
              <div key={label} className="flex items-center sm:flex-col sm:items-stretch gap-2.5 sm:gap-0">
                <div className="flex items-center sm:w-full shrink-0">
                  <span
                    aria-hidden="true"
                    className={`hidden sm:block flex-1 h-[1.5px] ${
                      idx === 0
                        ? 'bg-transparent'
                        : leftReached
                          ? 'bg-[#171614]'
                          : 'bg-[#E0DAD0]'
                    }`}
                  />
                  <span
                    className={`w-6 h-6 shrink-0 flex items-center justify-center border text-[11px] font-semibold transition-colors ${nodeClass}`}
                  >
                    {reached && !active ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      stepNum
                    )}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`hidden sm:block flex-1 h-[1.5px] ${
                      idx === PROGRESS_STEPS.length - 1
                        ? 'bg-transparent'
                        : rightReached
                          ? 'bg-[#171614]'
                          : 'bg-[#E0DAD0]'
                    }`}
                  />
                </div>

                <div className="sm:text-center sm:mt-2 sm:px-1 min-w-0">
                  <p
                    className={`text-[11px] leading-tight ${
                      isFinalCompleted
                        ? 'text-[#14532D] font-semibold'
                        : reached
                          ? 'text-[#171614] font-semibold'
                          : 'text-[#8A857C]'
                    }`}
                  >
                    {label}
                  </p>
                  {stepTime && (
                    <p className="text-[10px] text-[#78736A] tabular-nums mt-0.5">
                      {formatDateTime(stepTime)}
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* 3 khối thông tin có vách ngăn mảnh */}
      <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E6E2DA] divide-y md:divide-y-0 md:divide-x divide-[#E6E2DA] bg-[#FAF9F6]/40 text-xs">
        <div className="p-3.5 space-y-1.5 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#78736A] flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#8C6D46] shrink-0" aria-hidden="true" />
            <span>Địa chỉ nhận hàng</span>
          </p>
          <p className="font-semibold text-[#171614] break-words">
            {recipient.name}
            {recipient.phone ? (
              <span className="font-mono font-normal text-[#57534E]">
                {' '}
                &middot; {recipient.phone}
              </span>
            ) : null}
          </p>
          <p className="text-[#57534E] leading-relaxed break-words">
            {recipient.address}
          </p>
        </div>

        <div className="p-3.5 space-y-1.5 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#78736A] flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5 text-[#8C6D46] shrink-0" aria-hidden="true" />
            <span>Nhân viên giao vận</span>
          </p>
          {shipperName ? (
            <>
              <p className="font-semibold text-[#171614]">{shipperName}</p>
              <p className="text-[#57534E] font-mono">
                {shipperPhone || 'Liên hệ qua hotline Showroom'}
              </p>
            </>
          ) : (
            <p className="text-[#57534E]">
              {getUnassignedShipperCopy(delivery.deliveryStatus)}
            </p>
          )}
        </div>

        <div className="p-3.5 space-y-1.5 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#78736A] flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#8C6D46] shrink-0" aria-hidden="true" />
            <span>{hasCod ? 'Lịch hẹn & Thu hộ COD' : 'Lịch hẹn & Bàn giao'}</span>
          </p>
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-[#57534E]">
              <span>Dự kiến</span>
              <span className="text-[#171614] font-medium tabular-nums">
                {delivery.scheduledDate
                  ? formatDateTime(delivery.scheduledDate)
                  : 'Theo lịch hẹn'}
              </span>
            </div>
            {delivery.deliveredAt && (
              <div className="flex items-center justify-between gap-2 text-[#57534E]">
                <span>Bàn giao</span>
                <span className="text-[#14532D] font-semibold tabular-nums">
                  {formatDateTime(delivery.deliveredAt)}
                </span>
              </div>
            )}
            {hasCod && (
              <div className="flex items-center justify-between gap-2 text-[#57534E] pt-0.5 border-t border-[#E6E2DA]">
                <span>Thu hộ COD</span>
                <span className="text-[#8C6D46] font-semibold tabular-nums">
                  {formatVnd(delivery.codAmount)}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Ghi chú hẹn lại nếu không phải exception */}
      {!isException && cleanNote && (
        <p className="text-xs text-[#57534E] bg-[#FAF9F6] border border-[#E6E2DA] px-3.5 py-2.5">
          <span className="font-semibold text-[#171614]">Ghi chú giao nhận:</span> {cleanNote}
        </p>
      )}

      {/* Bảng thiết bị */}
      {items.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#78736A]">
            Thiết bị trong chuyến giao ({items.length})
          </p>
          <div className="border border-[#E6E2DA] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF9F6] text-[10px] uppercase tracking-[0.14em] text-[#78736A] border-b border-[#E6E2DA]">
                <tr>
                  <th className="py-2.5 px-3.5 font-semibold whitespace-nowrap">SKU</th>
                  <th className="py-2.5 px-3.5 font-semibold">Sản phẩm</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right whitespace-nowrap">SL</th>
                  <th className="py-2.5 px-3.5 font-semibold whitespace-nowrap">Serial</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EDE6]">
                {items.map((line) => {
                  const display = formatDeliveryLineProduct(line.productName, line.variantName)
                  return (
                    <tr key={line.deliveryItemId}>
                      <td className="py-2.5 px-3.5 font-mono text-[11px] text-[#57534E] whitespace-nowrap w-1">
                        {line.sku || '—'}
                      </td>
                      <td className="py-2.5 px-3.5 text-[#171614]">
                        <span className="font-medium">{display.name}</span>
                        {display.variant && (
                          <span className="block text-[11px] text-[#78736A] mt-0.5">
                            {display.variant}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-semibold tabular-nums whitespace-nowrap">
                        {line.quantity}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-[11px] text-[#6B6760] min-w-[84px]">
                        {line.serialNumbers && line.serialNumbers.length > 0
                          ? line.serialNumbers.join(', ')
                          : 'Theo lô'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Ảnh bàn giao */}
      {photos.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-[0.16em] text-[#78736A] flex items-center gap-1.5">
            <Camera className="h-3.5 w-3.5 text-[#8C6D46]" aria-hidden="true" />
            <span>Hình ảnh xác nhận bàn giao ({photos.length})</span>
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {photos.map((photo, index) => (
              <CustomerProofPhoto
                key={photo.photoId}
                deliveryId={delivery.deliveryId}
                photoId={photo.photoId}
                index={index}
                onPreview={onPreviewPhoto}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Tab Theo dõi Quá trình Giao hàng dành cho Khách hàng (/profile?tab=deliveries).
 */
export function ProfileDeliveriesSection({
  initialOrderCode = '',
}: {
  initialOrderCode?: string
}) {
  const {
    data: deliveries = [],
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetMyCustomerDeliveriesQuery()

  const [filter, setFilter] = useState<DeliveryFilter>('ALL')
  const [orderSearch, setOrderSearch] = useState(initialOrderCode)
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(null)
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; index: number } | null>(
    null,
  )

  const selectedDelivery = useMemo(
    () =>
      deliveries.find((entry) => entry.delivery.deliveryId === selectedDeliveryId) ??
      null,
    [deliveries, selectedDeliveryId],
  )

  const counts = useMemo(() => {
    const active = deliveries.filter((d) =>
      ['DISPATCHED', 'ASSIGNED', 'IN_TRANSIT', 'RESCHEDULED'].includes(
        d.delivery.deliveryStatus,
      ),
    ).length
    const delivered = deliveries.filter(
      (d) => d.delivery.deliveryStatus === 'DELIVERED',
    ).length
    return { total: deliveries.length, active, delivered }
  }, [deliveries])

  const filtered = useMemo(() => {
    const kw = orderSearch.trim().toLowerCase()
    return deliveries.filter((entry) => {
      const st = entry.delivery.deliveryStatus
      if (
        filter === 'ACTIVE' &&
        !['DISPATCHED', 'ASSIGNED', 'IN_TRANSIT', 'RESCHEDULED'].includes(st)
      ) {
        return false
      }
      if (filter === 'DELIVERED' && st !== 'DELIVERED') return false
      if (filter === 'EXCEPTION' && st !== 'FAILED' && st !== 'CANCELLED') {
        return false
      }
      if (!kw) return true
      return (
        entry.delivery.deliveryCode.toLowerCase().includes(kw) ||
        (entry.orderCode ?? '').toLowerCase().includes(kw)
      )
    })
  }, [deliveries, filter, orderSearch])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border border-[#E6E2DA] bg-white p-6 sm:p-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#78736A]">
            Logistics &amp; Handover
          </p>
          <h2 className="font-editorial text-2xl font-normal text-[#171614] mt-1">
            Theo dõi quá trình giao hàng
          </h2>
          <p className="text-xs text-[#6B6760] mt-1">
            Cập nhật trực tiếp trạng thái xuất kho, nhân viên giao vận và ảnh xác nhận bàn giao cho mọi đơn hàng.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="h-9 px-3.5 inline-flex items-center gap-2 border border-[#D6D1C7] bg-[#FAF9F6] text-[11px] uppercase tracking-[0.14em] font-semibold text-[#171614] hover:border-[#171614] transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Làm mới</span>
        </button>
      </div>

      {/* KPI Bar */}
      <div className="bg-[#171614] text-[#FAF9F6] border border-[#171614] p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#A8A298]">
            Tổng chuyến giao
          </p>
          <p className="font-editorial text-2xl text-white mt-1 tabular-nums">
            {counts.total}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#C5B091]">
            Đang điều phối / Vận chuyển
          </p>
          <p className="font-editorial text-2xl text-white mt-1 tabular-nums">
            {counts.active}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[#A8A298]">
            Đã bàn giao thành công
          </p>
          <p className="font-editorial text-2xl text-white mt-1 tabular-nums">
            {counts.delivered}
          </p>
        </div>
      </div>

      {/* Bộ lọc */}
      <div className="border border-[#E6E2DA] bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'ALL', label: 'Tất cả' },
              { key: 'ACTIVE', label: 'Đang xử lý giao' },
              { key: 'DELIVERED', label: 'Đã bàn giao' },
              { key: 'EXCEPTION', label: 'Cần lưu ý / Hủy' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => setFilter(btn.key)}
              className={`h-8 px-3 border text-[11px] uppercase tracking-[0.12em] font-semibold transition-colors cursor-pointer ${
                filter === btn.key
                  ? 'border-[#171614] bg-[#171614] text-[#FAF9F6]'
                  : 'border-[#E6E2DA] bg-[#FAF9F6] text-[#57534E] hover:border-[#171614]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={orderSearch}
          onChange={(e) => setOrderSearch(e.target.value)}
          placeholder="Tìm theo mã đơn hoặc mã giao..."
          aria-label="Lọc chuyến giao theo mã"
          className="h-9 w-full sm:w-64 border border-[#D6D1C7] bg-[#FAF9F6] px-3 text-xs text-[#171614] focus:outline-none focus:border-[#171614]"
        />
      </div>

      {/* Nội dung */}
      {isLoading ? (
        <div className="border border-[#E6E2DA] bg-white p-8 space-y-3 animate-pulse">
          <div className="h-5 w-48 bg-[#EFECE6]" />
          <div className="h-24 bg-[#FAF9F6]" />
        </div>
      ) : isError ? (
        <div className="border border-[#991B1B]/30 bg-white p-8 text-center space-y-3">
          <p className="text-sm text-[#991B1B]">
            Không tải được tiến trình giao hàng. Vui lòng thử lại.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="h-9 px-4 border border-[#171614] bg-[#171614] text-[#FAF9F6] text-[11px] uppercase tracking-[0.14em] font-semibold cursor-pointer"
          >
            Tải lại
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-[#E6E2DA] bg-white p-12 text-center space-y-3">
          {deliveries.length === 0 ? (
            <Truck className="h-9 w-9 mx-auto text-[#8C6D46] stroke-[1.3]" aria-hidden="true" />
          ) : (
            <PackageCheck className="h-9 w-9 mx-auto text-[#8C6D46] stroke-[1.3]" aria-hidden="true" />
          )}
          <p className="font-editorial text-xl text-[#171614]">
            {deliveries.length === 0
              ? 'Chưa có chuyến giao hàng nào được xuất kho'
              : 'Không có chuyến giao phù hợp bộ lọc'}
          </p>
          <p className="text-xs text-[#78736A] max-w-md mx-auto leading-relaxed">
            {deliveries.length === 0
              ? 'Khi đơn hàng được xác nhận và xuất kho điều phối giao vận, từng bước hành trình của shipper sẽ hiển thị tại đây.'
              : 'Thử xóa từ khóa hoặc chuyển sang tab Tất cả để xem toàn bộ lịch sử giao hàng.'}
          </p>
        </div>
      ) : (
        <div className="border border-[#E6E2DA] bg-white">
          <div className="px-5 py-2.5 bg-[#FAF9F6] border-b border-[#E6E2DA] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#78736A]">
            <span>
              Hiển thị <strong className="text-[#171614] tabular-nums">{filtered.length}</strong>{' '}
              chuyến giao hàng
            </span>
            <span>Chọn một chuyến để xem hành trình và ảnh bàn giao chi tiết</span>
          </div>
          <div className="divide-y divide-[#E6E2DA]">
            {filtered.map((item) => (
              <DeliveryListRow
                key={item.delivery.deliveryId}
                item={item}
                onSelect={() => setSelectedDeliveryId(item.delivery.deliveryId)}
              />
            ))}
          </div>
        </div>
      )}

      {selectedDelivery && (
        <CustomerEditorialModal
          eyebrow={
            selectedDelivery.delivery.batchNo != null
              ? `Hành trình giao nhận · Đợt ${selectedDelivery.delivery.batchNo}`
              : 'Hành trình giao nhận'
          }
          title={
            selectedDelivery.orderCode
              ? `Đơn hàng ${selectedDelivery.orderCode}`
              : `Chuyến giao ${formatCompactDeliveryCode(selectedDelivery.delivery.deliveryCode)}`
          }
          onClose={() => {
            setPreviewPhoto(null)
            setSelectedDeliveryId(null)
          }}
          maxWidthClass="w-[min(95vw,880px)]"
        >
          <DeliveryDetailContent
            item={selectedDelivery}
            onPreviewPhoto={(url, index) => setPreviewPhoto({ url, index })}
          />
        </CustomerEditorialModal>
      )}

      {previewPhoto && (
        <CustomerEditorialModal
          eyebrow="Bằng chứng bàn giao"
          title={`Ảnh xác nhận giao hàng #${previewPhoto.index + 1}`}
          onClose={() => setPreviewPhoto(null)}
          maxWidthClass="w-[min(95vw,760px)]"
        >
          <div className="p-6 bg-[#FAF9F6]">
            <img
              src={previewPhoto.url}
              alt={`Ảnh bàn giao ${previewPhoto.index + 1} phóng lớn`}
              className="max-h-[75vh] w-full object-contain border border-[#E6E2DA] bg-white"
            />
          </div>
        </CustomerEditorialModal>
      )}
    </div>
  )
}
