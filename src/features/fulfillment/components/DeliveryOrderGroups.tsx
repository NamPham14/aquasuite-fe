import { Fragment, useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronRight, Package } from 'lucide-react'
import type { Delivery } from '../types/delivery.types'
import { EmptyState } from '../../../shared/ui/FeedbackStates'
import { Button } from '../../../shared/ui/Button'
import { DeliveryBadge } from './DeliveryUi'

export function DeliveryOrderGroups({ rows, renderDeliveries, canViewOrder = true }: {
  canViewOrder?: boolean
  rows: Delivery[]
  renderDeliveries: (deliveries: Delivery[]) => ReactNode
}) {
  const tableId = useId()
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const toggle = (orderId: string) => setCollapsed(previous => {
    const next = new Set(previous)
    if (next.has(orderId)) next.delete(orderId)
    else next.add(orderId)
    return next
  })
  const groups = new Map<string, Delivery[]>()
  for (const row of rows) {
    const group = groups.get(row.orderId) ?? []
    group.push(row)
    groups.set(row.orderId, group)
  }

  if (!groups.size) return <EmptyState title="Không có đợt giao phù hợp." />

  return <div>
    <p className="border-b border-aqs-divider bg-aqs-surface-subtle px-5 py-3 text-xs text-aqs-ink-muted">
      {groups.size} đơn hàng · {rows.length} lượt giao trong trang này. Một đơn có thể có thêm lượt giao ở trang khác hoặc ngoài bộ lọc hiện tại.
    </p>
    <div className="sm:overflow-x-auto" role="region" aria-labelledby="delivery-list-title" tabIndex={0}>
      <table aria-labelledby="delivery-list-title" className="block min-w-full border-collapse sm:table text-[13px] text-aqs-ink-muted">
        <thead className="hidden sm:table-header-group bg-aqs-surface text-aqs-ink-faint">
          <tr className="border-b border-aqs-border">
            {['Đơn hàng', 'Tổng quan lượt giao', 'Thao tác'].map((label, index) =>
              <th key={label} scope="col" className={`h-[42px] whitespace-nowrap px-4 text-xs font-semibold ${index === 2 ? 'text-right' : 'text-left'}`}>{label}</th>,
            )}
          </tr>
        </thead>
        <tbody className="block sm:table-row-group divide-y divide-aqs-divider">
          {Array.from(groups, ([orderId, deliveries], index) => {
            const expanded = !collapsed.has(orderId)
            const contentId = `${tableId}-${index}`
            const statuses = [...new Set(deliveries.map(row => row.deliveryStatus))]
            const Chevron = expanded ? ChevronDown : ChevronRight
            return <Fragment key={orderId}>
              <tr data-order-id={orderId} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center sm:table-row transition-colors duration-150 ${expanded ? 'bg-aqs-accent-soft/40' : 'hover:bg-aqs-surface-subtle'}`}>
                <td className="col-span-2 min-w-0 overflow-x-auto px-2 py-3 align-middle sm:min-w-72 sm:px-4 sm:py-3.5">
                  <button type="button" aria-expanded={expanded} aria-controls={contentId} onClick={() => toggle(orderId)} className="group flex items-center gap-2 text-left sm:gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-focus">
                    <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${expanded ? 'border-aqs-accent bg-aqs-accent-soft text-aqs-accent' : 'border-aqs-border bg-aqs-surface text-aqs-ink-muted'}`}><Chevron className="h-3.5 w-3.5" aria-hidden="true" /></span>
                    <span><span className="flex items-center gap-1.5 whitespace-nowrap font-semibold text-aqs-ink"><Package className="h-3.5 w-3.5 shrink-0 text-aqs-ink-faint" aria-hidden="true" />Đơn hàng</span><span className="mt-0.5 block whitespace-nowrap font-mono text-[11px]" title="ID đơn hàng">{orderId}</span><span className="block text-[11px] font-medium text-aqs-accent">{deliveries.length} lượt giao</span></span>
                  </button>
                </td>
                <td className="px-4 py-3.5 align-middle"><div className="flex sm:min-w-40 flex-wrap items-center gap-1.5">{statuses.map(status => <span key={status} className="inline-flex items-center gap-1"><span className="text-xs font-semibold tabular-nums">{deliveries.filter(row => row.deliveryStatus === status).length}</span><DeliveryBadge status={status} /></span>)}</div></td>
                <td className="px-4 py-3.5 text-right align-middle"><div className="flex flex-wrap items-center justify-end gap-2">{canViewOrder && <Link to={`/app/orders/${orderId}`} className="text-xs font-semibold text-aqs-accent hover:underline">Xem đơn hàng</Link>}<Button size="sm" variant="secondary" aria-expanded={expanded} aria-controls={contentId} onClick={() => toggle(orderId)}><Chevron className="h-3.5 w-3.5" aria-hidden="true" />{expanded ? 'Thu gọn' : `Xem ${deliveries.length} lượt`}</Button></div></td>
              </tr>
              <tr id={contentId} hidden={!expanded} className={expanded ? "block bg-aqs-surface-subtle/80 sm:table-row" : "hidden"}>
                <td colSpan={3} className="block px-4 py-3.5 sm:table-cell sm:pl-12"><div className="overflow-hidden rounded-lg border border-aqs-border bg-aqs-surface shadow-xs">{renderDeliveries(deliveries)}</div></td>
              </tr>
            </Fragment>
          })}
        </tbody>
      </table>
    </div>
  </div>
}
