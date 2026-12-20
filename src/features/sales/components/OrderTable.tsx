import { Edit3, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ManagementTableSkeleton } from '../../../shared/ui/ManagementTable'
import { CodeChip } from '../../../shared/ui/Badge'
import {
  getOrderStatusLabel,
  isOrderInStorePickup,
  type OrderStatus,
  type PaymentStatus,
  type SalesOrderSummaryResponse,
} from '../types/salesOrder.types'

const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; className: string; border: string; dotColor: string }
> = {
  DRAFT: {
    label: 'Chờ duyệt công nợ',
    className: 'bg-amber-50 text-amber-800',
    border: 'border-amber-300',
    dotColor: 'bg-amber-500',
  },
  PENDING_CONFIRMATION: {
    label: 'Chờ xác nhận',
    className: 'bg-amber-50 text-amber-800',
    border: 'border-amber-300',
    dotColor: 'bg-amber-500',
  },
  PROCESSING: {
    label: 'Chờ giao hàng',
    className: 'bg-sky-50 text-sky-700',
    border: 'border-sky-200',
    dotColor: 'bg-sky-500',
  },
  COMPLETED: {
    label: 'Đã nhận hàng',
    className: 'bg-emerald-50 text-emerald-700',
    border: 'border-emerald-200',
    dotColor: 'bg-emerald-500',
  },
  CANCELLED: {
    label: 'Đã hủy',
    className: 'bg-rose-50 text-rose-700',
    border: 'border-rose-200',
    dotColor: 'bg-rose-500',
  },
}

const PAYMENT_STATUS_CONFIG: Record<
  PaymentStatus,
  { label: string; className: string; border: string; dotColor: string }
> = {
  UNPAID: {
    label: 'Chưa thanh toán',
    className: 'bg-amber-50 text-amber-700',
    border: 'border-amber-200',
    dotColor: 'bg-amber-500',
  },
  PARTIALLY_PAID: {
    label: 'Thanh toán một phần',
    className: 'bg-sky-50 text-sky-700',
    border: 'border-sky-200',
    dotColor: 'bg-sky-500',
  },
  PAID: {
    label: 'Đã thanh toán',
    className: 'bg-emerald-50 text-emerald-700',
    border: 'border-emerald-200',
    dotColor: 'bg-emerald-500',
  },
}

const CHANNEL_LABEL: Record<string, { label: string; cls: string }> = {
  ONLINE: { label: 'Trực tuyến', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  COUNTER: { label: 'Tại quầy', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  POS: { label: 'Tại quầy', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  DIRECT_SALES: { label: 'Dự án', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
}

interface OrderTableProps {
  orders: SalesOrderSummaryResponse[]
  isLoading?: boolean
}

export function OrderTable({ orders, isLoading = false }: OrderTableProps) {
  const formatMoney = (val: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val)

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-'
    try {
      const d = new Date(dateStr)
      return d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return dateStr
    }
  }

  if (isLoading) {
    return <ManagementTableSkeleton columns={7} rows={5} />
  }

  if (!orders || orders.length === 0) {
    return (
      <div className="p-12 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-aqs-surface-subtle text-aqs-ink-faint">
          <ShoppingBag className="h-6 w-6" />
        </div>
        <h4 className="text-sm font-semibold text-aqs-ink">Không tìm thấy đơn hàng nào</h4>
        <p className="mx-auto mt-1 max-w-sm text-xs text-aqs-ink-muted">
          Không có đơn hàng nào khớp với bộ lọc hiện tại hoặc hệ thống chưa phát sinh đơn hàng.
        </p>
      </div>
    )
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[880px] table-fixed text-xs text-aqs-ink-muted">
        <thead className="border-b border-aqs-border bg-aqs-surface-subtle text-xs font-semibold text-aqs-ink-muted">
          <tr>
            <th className="w-[16%] px-4 py-3 text-left">Mã & Ngày tạo</th>
            <th className="w-[11%] px-2 py-3 text-center">Loại đơn</th>
            <th className="w-[21%] px-4 py-3 text-left">Khách hàng & Kênh</th>
            <th className="w-[14%] px-4 py-3 text-right">Tổng tiền</th>
            <th className="w-[14%] px-2 py-3 text-center">Trạng thái đơn</th>
            <th className="w-[15%] px-2 py-3 text-center">Thanh toán</th>
            <th className="w-[9%] px-2 py-3 text-center">Thao tác</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-aqs-divider">
            {orders.map((order) => {
              const isProject = order.orderType === 'PROJECT'
              const isInStorePickup = isOrderInStorePickup(order)
              const baseOrderStatusConfig = ORDER_STATUS_CONFIG[order.orderStatus] ?? {
                label: order.orderStatus,
                className: 'bg-slate-50 text-slate-700',
                border: 'border-slate-200',
                dotColor: 'bg-slate-400',
              }
              const showFailedDelivery = order.orderStatus === 'PROCESSING' && !isInStorePickup && order.hasFailedDelivery
              const orderStatusConfig = showFailedDelivery ? {
                ...ORDER_STATUS_CONFIG.CANCELLED,
                label: 'Giao thất bại',
              } : {
                ...baseOrderStatusConfig,
                label: getOrderStatusLabel(order.orderStatus, isInStorePickup),
              }
              const paymentStatusConfig = PAYMENT_STATUS_CONFIG[order.paymentStatus] ?? {
                label: order.paymentStatus,
                className: 'bg-slate-50 text-slate-700',
                border: 'border-slate-200',
                dotColor: 'bg-slate-400',
              }

              return (
                <tr key={order.orderId} className="hover:bg-slate-50/70 transition-colors">
                  {/* Cột 1: Mã & Ngày tạo */}
                  <td className="px-4 py-3.5 align-middle text-left">
                    <Link to={`/app/orders/${order.orderId}`} className="inline-block hover:opacity-85">
                      <CodeChip>{order.orderCode}</CodeChip>
                    </Link>
                    <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span>{formatDate(order.orderDate || order.createdAt)}</span>
                      {order.quotationCode && (
                        <Link
                          to={order.quotationId ? `/app/quotations/${order.quotationId}` : '/app/quotations'}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-sky-50 border border-sky-200 text-sky-700 font-bold text-[10px] hover:bg-sky-100"
                          title="Bấm để xem Báo giá gốc"
                        >
                          <span>BG: {order.quotationCode}</span>
                        </Link>
                      )}
                    </div>
                  </td>

                  {/* Cột 2: Loại đơn hàng (Căn giữa cân đối tuyệt đối) */}
                  <td className="px-2 py-3.5 align-middle text-center">
                    <div className="flex items-center justify-center">
                      <span
                        className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                          isProject
                            ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full mr-1.5 bg-current opacity-70" />
                        {isProject ? 'Dự án' : 'Bán lẻ'}
                      </span>
                    </div>
                  </td>

                  {/* Cột 3: Khách hàng & Kênh */}
                  <td className="px-4 py-3.5 align-middle text-left">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-slate-900 truncate">
                        {order.customerName && order.customerName !== 'Walk-in Retail Customer'
                          ? order.customerName
                          : 'Khách lẻ tại quầy'}
                      </span>
                      {order.orderChannel && (
                        <span
                          className={`shrink-0 inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold border ${
                            (CHANNEL_LABEL[order.orderChannel] ?? {
                              label: order.orderChannel,
                              cls: 'bg-slate-100 text-slate-700 border-slate-200',
                            }).cls
                          }`}
                        >
                          {(CHANNEL_LABEL[order.orderChannel] ?? { label: order.orderChannel }).label}
                        </span>
                      )}
                      {isInStorePickup && (
                        <span className="shrink-0 inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200">
                          Nhận tại quầy
                        </span>
                      )}
                    </div>
                    {order.customerPhone && order.customerPhone !== '0000000000' && (
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        <span>SĐT: {order.customerPhone}</span>
                      </div>
                    )}
                    {isProject && order.projectName && (
                      <div className="text-[11px] text-indigo-700 truncate mt-0.5">
                        Dự án: {order.projectName}
                      </div>
                    )}
                  </td>

                  {/* Cột 4: Tổng tiền */}
                  <td className="px-4 py-3.5 align-middle text-right">
                    <div className="font-bold text-slate-900 text-sm">
                      {formatMoney(order.totalAmount)}
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">
                      {order.itemCount} mặt hàng
                    </div>
                  </td>

                  {/* Cột 5: Trạng thái đơn hàng (Cột riêng biệt, căn giữa cân đối) */}
                  <td className="px-2 py-3.5 align-middle text-center">
                    <div className="flex items-center justify-center">
                      <span
                        className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${orderStatusConfig.className} ${orderStatusConfig.border}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${orderStatusConfig.dotColor}`} />
                        {orderStatusConfig.label}
                      </span>
                    </div>
                  </td>

                  {/* Cột 6: Thanh toán (Cột riêng biệt, căn giữa cân đối) */}
                  <td className="px-2 py-3.5 align-middle text-center">
                    <div className="flex items-center justify-center">
                      <span
                        className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${paymentStatusConfig.className} ${paymentStatusConfig.border}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${paymentStatusConfig.dotColor}`} />
                        {paymentStatusConfig.label}
                      </span>
                    </div>
                  </td>

                  {/* Cột 7: Thao tác (Xác nhận / Chỉnh sửa đơn hàng) */}
                  <td className="px-2 py-3.5 align-middle text-center">
                    <div className="flex items-center justify-center">
                      {order.orderStatus === 'PROCESSING' ||
                      order.orderStatus === 'PENDING_CONFIRMATION' ||
                      order.orderStatus === 'DRAFT' ? (
                        <Link
                          to={`/app/orders/${order.orderId}`}
                          className={`inline-flex items-center justify-center p-1.5 rounded transition ${
                            order.orderStatus === 'PENDING_CONFIRMATION'
                              ? 'text-sky-600 hover:text-sky-700 hover:bg-sky-50'
                              : 'text-amber-600 hover:text-amber-700 hover:bg-amber-50'
                          }`}
                          title={
                            order.orderStatus === 'PENDING_CONFIRMATION'
                              ? 'Xác nhận & xử lý đơn hàng Online'
                              : 'Chỉnh sửa & xử lý thông tin đơn hàng'
                          }
                        >
                          <Edit3 className="w-4 h-4" />
                        </Link>
                      ) : (
                        <span
                          className="inline-flex items-center justify-center p-1.5 rounded text-slate-300 cursor-not-allowed"
                          title="Đơn hàng đã nhận hoặc đã hủy, không thể chỉnh sửa"
                        >
                          <Edit3 className="w-4 h-4" />
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
  )
}
