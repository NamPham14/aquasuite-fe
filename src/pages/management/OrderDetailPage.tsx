import { useState } from 'react'
import { OrderComboRow } from '../../features/sales/components/OrderComboRow'
import { DeliveryList } from '../../features/fulfillment'
import { useParams, Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ShoppingBag,
  User,
  MapPin,
  Receipt,
  CreditCard,
  Building2,
  Calendar,
  FileText,
  Edit3,
  CheckCircle2,
  Loader2,
  AlertCircle,
  XCircle,
  ShieldCheck,
  QrCode,
  Store,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  useGetSalesOrderByIdQuery,
  useGetOrderPaymentSummaryQuery,
  useCompleteSalesOrderMutation,
  useConfirmOnlineOrderMutation,
  useRejectOnlineOrderMutation,
} from '../../features/sales/api/salesOrderApi'
import { isOrderInStorePickup } from '../../features/sales/types/salesOrder.types'
import { OrderStatusBadge } from '../../features/sales/components/OrderStatusBadge'
import { PaymentStatusBadge } from '../../features/sales/components/PaymentStatusBadge'
import { EditOrderFulfillmentModal } from '../../features/sales/components/EditOrderFulfillmentModal'
import {
  OrderInvoicesModal,
  type OrderInvoicesModalMode,
} from '../../features/sales/components/OrderInvoicesModal'
import { OrderCodPanel, OrderPaymentPanel } from '../../features/finance'
import { useAuth } from '../../features/iam/hooks/useAuth'
import { ManagementPageShell } from '../../shared/ui/ManagementPage'
import { ManagementDialog, managementFieldClass } from '../../shared/ui/ManagementDialog'
import { Button } from '../../shared/ui/Button'

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [tab, setTab] = useState<'order' | 'delivery'>('order')
  // Chỉ Sales Staff / Shop Owner được ghi nhận thanh toán tại quầy (UC-23); BE vẫn thực thi phân quyền.
  const canRecordPayment = (user?.roles ?? []).some((r) => r === 'SALES_STAFF' || r === 'SHOP_OWNER')

  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [invoiceModalMode, setInvoiceModalMode] = useState<OrderInvoicesModalMode | null>(null)
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false)
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false)
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false)
  const [confirmAddress, setConfirmAddress] = useState('')
  const [confirmSchedule, setConfirmSchedule] = useState('')
  const [confirmNote, setConfirmNote] = useState('')
  const [rejectReason, setRejectReason] = useState('')

  const { data: order, isLoading, error } = useGetSalesOrderByIdQuery(id || '', {
    skip: !id,
  })

  // API payment-summary đọc số tiền đã thanh toán thực tế (verifiedPaid) và còn lại
  const { data: paymentSummary } = useGetOrderPaymentSummaryQuery(id || '', {
    skip: !id,
  })

  const [completeOrder, { isLoading: isCompleting }] = useCompleteSalesOrderMutation()
  const [confirmOnlineOrder, { isLoading: isConfirmingOnline }] = useConfirmOnlineOrderMutation()
  const [rejectOnlineOrder, { isLoading: isRejectingOnline }] = useRejectOnlineOrderMutation()

  const formatMoney = (val?: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val || 0)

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

  const handleCompleteOrder = () => {
    if (!order) return
    const paidOrCredit = order.paymentStatus === 'PAID' || order.paymentMethod === 'CREDIT'
    const invoicesIssued =
      (order.issuedInvoiceCount ?? 0) > 0 && (order.draftInvoiceCount ?? 0) === 0
    if (!paidOrCredit) {
      toast.error('Đơn hàng chưa thanh toán đủ 100%. Vui lòng ghi nhận thanh toán trước khi bàn giao tại quầy!')
      return
    }
    if (!invoicesIssued) {
      toast.error('Vui lòng bấm "Xuất hóa đơn" để chốt chứng từ trước khi xác nhận bàn giao tại quầy!')
      return
    }
    setIsCompleteModalOpen(true)
  }

  const handleConfirmCompleteOrder = async () => {
    if (!order) return
    try {
      await completeOrder(order.orderId).unwrap()
      toast.success(
        `Đã xác nhận bàn giao tại quầy đơn ${order.orderCode}! Đã trừ tồn kho thực tế và chuyển sang Đã nhận tại quầy.`,
      )
      setIsCompleteModalOpen(false)
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || 'Có lỗi xảy ra khi xác nhận bàn giao đơn hàng'
      toast.error(msg)
    }
  }

  const openConfirmOnlineModal = () => {
    if (!order) return
    setConfirmAddress(order.deliveryAddress || '')
    setConfirmSchedule(order.deliverySchedule || '')
    setConfirmNote(order.note || '')
    setIsConfirmModalOpen(true)
  }

  const handleConfirmOnlineOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!order) return
    try {
      await confirmOnlineOrder({
        orderId: order.orderId,
        body: {
          deliveryAddress: confirmAddress.trim() || undefined,
          deliverySchedule: confirmSchedule.trim() || undefined,
          note: confirmNote.trim() || undefined,
        },
      }).unwrap()
      toast.success(`Đã xác nhận đơn hàng ${order.orderCode}, đặt giữ tồn kho và chuyển sang Chờ giao hàng!`)
      setIsConfirmModalOpen(false)
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || 'Không thể xác nhận đơn hàng trực tuyến'
      toast.error(msg)
    }
  }

  const handleRejectOnlineOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!order) return
    if (!rejectReason.trim()) {
      toast.error('Vui lòng nhập lý do từ chối hoặc hủy đơn hàng!')
      return
    }
    try {
      await rejectOnlineOrder({
        orderId: order.orderId,
        body: { reason: rejectReason.trim() },
      }).unwrap()
      toast.success(`Đã từ chối/hủy đơn hàng ${order.orderCode} thành công.`)
      setIsRejectModalOpen(false)
      setRejectReason('')
    } catch (err: any) {
      const msg = err?.data?.message || err?.message || 'Không thể từ chối/hủy đơn hàng'
      toast.error(msg)
    }
  }

  const formatPayosStatusLabel = (status?: string | null) => {
    if (status === 'PAID') return 'Đã thanh toán'
    if (status === 'PENDING') return 'Chờ thanh toán'
    if (status === 'CANCELLED') return 'Đã hủy'
    if (status === 'EXPIRED') return 'Đã hết hạn'
    return status || 'Chờ thanh toán'
  }

  const formatChannelLabel = (channel?: string | null) => {
    if (channel === 'ONLINE') return 'Trực tuyến'
    if (channel === 'COUNTER' || channel === 'POS') return 'Tại quầy'
    if (channel === 'DIRECT_SALES') return 'Bán hàng dự án'
    return channel || 'Tại quầy'
  }

  if (isLoading) {
    return (
      <div className="p-10 text-center text-sm text-aqs-ink-muted">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-aqs-accent border-t-transparent motion-reduce:animate-none" />
        Đang tải thông tin chi tiết đơn hàng...
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="mx-auto mt-8 max-w-md rounded-card border border-aqs-border bg-aqs-surface p-8 text-center">
        <ShoppingBag className="mx-auto mb-2 h-8 w-8 text-aqs-ink-faint" />
        <h3 className="text-sm font-semibold text-aqs-ink">Không tìm thấy đơn hàng</h3>
        <p className="mt-1 text-xs text-aqs-ink-muted">Đơn hàng không tồn tại hoặc đã bị xóa.</p>
        <Link
          to="/app/orders"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-aqs-accent hover:text-aqs-accent-hover"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Quay lại danh sách</span>
        </Link>
      </div>
    )
  }

  const isProject = order.orderType === 'PROJECT'
  const isOnline = order.orderChannel === 'ONLINE'
  const isInStorePickup = isOrderInStorePickup(order)
  const isPendingConfirmation = order.orderStatus === 'PENDING_CONFIRMATION'
  const isProcessing = order.orderStatus === 'PROCESSING'
  const hasEditableDraft = (order.draftInvoiceCount ?? 0) > 0
  const allInvoicesIssued =
    (order.issuedInvoiceCount ?? 0) > 0 && (order.draftInvoiceCount ?? 0) === 0
  const canEditOrderItems = canRecordPayment && isProcessing && (isProject || hasEditableDraft)
  const canIssueInvoiceAction = canRecordPayment && isProcessing && hasEditableDraft
  const isPaid = order.paymentStatus === 'PAID'
  const isCreditMethod = order.paymentMethod === 'CREDIT'
  const paymentSatisfiedForHandover = isPaid || isCreditMethod
  const canHandoverPickup =
    canRecordPayment && isInStorePickup && isProcessing && paymentSatisfiedForHandover && allInvoicesIssued
  const effectiveTab: 'order' | 'delivery' = isInStorePickup ? 'order' : tab
  const isPayosMethod =
    order.paymentMethod === 'BANK_TRANSFER' && (isOnline || Boolean(order.payosPayment))
  const formatPaymentMethodLabel = () => {
    if (isPayosMethod) return 'Chuyển khoản VietQR PayOS'
    if (isOnline && order.paymentMethod === 'CASH') return 'Thanh toán khi nhận hàng'
    if (order.paymentMethod === 'CASH') return 'Tiền mặt'
    if (order.paymentMethod === 'BANK_TRANSFER') return 'Chuyển khoản ngân hàng'
    if (order.paymentMethod === 'CREDIT') return 'Mua nợ / Công nợ'
    return order.paymentMethod || 'Chưa xác định'
  }
  const displayItems = order.displayItems?.length ? order.displayItems : order.items.map((item) => ({
    itemType: 'SINGLE' as const, comboId: null, productName: item.productName,
    quantity: item.quantity, lineTotal: item.lineTotal, sku: item.sku,
    unitPrice: item.unitPrice, discountAmount: item.discountAmount, item, components: [],
  }))

  return (
    <ManagementPageShell className="text-xs">
      {/* Header trang */}
      <div className="flex flex-col justify-between gap-3 border-b border-aqs-border pb-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/app/orders')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-control border border-aqs-border bg-aqs-surface text-aqs-ink-muted transition-colors hover:bg-aqs-surface-subtle hover:text-aqs-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-focus"
            title="Quay lại danh sách"
            aria-label="Quay lại danh sách đơn hàng"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-lg font-bold tracking-tight text-aqs-ink">
                {order.orderCode}
              </h1>
              <span
                className={`rounded-chip border px-2 py-0.5 text-[11px] font-semibold ${
                  isProject
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                    : isOnline
                      ? 'border-aqs-accent-border bg-aqs-accent-soft text-aqs-accent-ink'
                      : 'border-aqs-positive-border bg-aqs-positive-soft text-aqs-positive-ink'
                }`}
              >
                {isProject
                  ? 'Dự án'
                  : isOnline
                    ? 'Đơn trực tuyến'
                    : 'Bán lẻ tại quầy'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-aqs-ink-muted">
              Ngày tạo: {formatDate(order.orderDate || order.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.orderStatus} isInStorePickup={isInStorePickup} />
          <PaymentStatusBadge status={order.paymentStatus} />

          {/* UC-22: Thao tác nhanh trên Header khi đơn đang Chờ xác nhận */}
          {isPendingConfirmation && canRecordPayment && (
            <>
              <button
                type="button"
                onClick={openConfirmOnlineModal}
                disabled={isConfirmingOnline || (isPayosMethod && !isPaid)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition shadow-2xs ${
                  !isPayosMethod || isPaid
                    ? 'bg-sky-600 text-white hover:bg-sky-700'
                    : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                }`}
                title={
                  isPayosMethod && !isPaid
                    ? 'Đơn hàng PayOS cần hoàn tất thanh toán trước khi xác nhận'
                    : 'Xác nhận đơn hàng trực tuyến, đặt giữ tồn kho và chuyển sang Chờ giao hàng'
                }
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Xác nhận</span>
              </button>
              <button
                type="button"
                onClick={() => setIsRejectModalOpen(true)}
                disabled={isRejectingOnline}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold transition"
                title="Từ chối hoặc hủy đơn hàng Online đang chờ xác nhận"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Từ chối / Hủy đơn</span>
              </button>
            </>
          )}

          {/* Action tách riêng: (1) Chỉnh sửa sản phẩm và (2) Xuất / Xem hóa đơn bán hàng */}
          {canEditOrderItems && (
            <button
              type="button"
              onClick={() => setInvoiceModalMode('edit')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100 font-semibold transition cursor-pointer"
              title="Thêm, bớt hoặc điều chỉnh số lượng và chiết khấu sản phẩm trong đơn"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Chỉnh sửa sản phẩm</span>
            </button>
          )}

          {!isPendingConfirmation && (
            <button
              type="button"
              onClick={() => setInvoiceModalMode('issue')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-semibold transition cursor-pointer ${
                canIssueInvoiceAction
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
              title={
                canIssueInvoiceAction
                  ? 'Kiểm tra chứng từ và chốt xuất hóa đơn bán hàng'
                  : 'Xem thông tin hóa đơn bán hàng đã phát hành'
              }
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>{canIssueInvoiceAction ? 'Xuất hóa đơn' : 'Hóa đơn bán hàng'}</span>
              {(order.totalInvoiceCount ?? 0) > 0 && (
                <span
                  className={`ml-0.5 px-1.5 py-0.2 rounded-full text-white text-[10px] font-bold ${
                    canIssueInvoiceAction ? 'bg-emerald-600' : 'bg-indigo-600'
                  }`}
                >
                  {order.issuedInvoiceCount ?? 0}/{order.totalInvoiceCount}
                </span>
              )}
            </button>
          )}

          {/* Action: Sửa thông tin điều phối giao nhận hoặc ghi chú đơn nhận tại quầy (UC-21.2) */}
          {isProcessing && (
            <button
              type="button"
              onClick={() => setIsEditModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100 font-semibold transition cursor-pointer"
              title={
                isInStorePickup
                  ? 'Cập nhật ghi chú nội bộ cho đơn nhận tại quầy'
                  : 'Chỉnh sửa địa chỉ giao hàng, tiến độ & ghi chú điều phối'
              }
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isInStorePickup ? 'Sửa ghi chú' : 'Sửa giao nhận & ghi chú'}</span>
            </button>
          )}

          {/* Action: Xác nhận bàn giao tại quầy (Chỉ dành riêng cho đơn IN_STORE_PICKUP) */}
          {isInStorePickup && isProcessing && canRecordPayment && (
            <button
              type="button"
              onClick={handleCompleteOrder}
              disabled={isCompleting || !canHandoverPickup}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition shadow-2xs ${
                canHandoverPickup
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
              }`}
              title={
                !paymentSatisfiedForHandover && !allInvoicesIssued
                  ? 'Cần ghi nhận thanh toán đủ 100% và xuất hóa đơn trước khi xác nhận bàn giao tại quầy'
                  : !paymentSatisfiedForHandover
                    ? 'Đơn hàng cần thanh toán đủ 100% trước khi xác nhận bàn giao tại quầy'
                    : !allInvoicesIssued
                      ? 'Vui lòng bấm "Xuất hóa đơn" để chốt chứng từ trước khi xác nhận bàn giao tại quầy'
                      : 'Xác nhận bàn giao hàng cho khách tại quầy, trừ tồn kho thực tế và kích hoạt bảo hành'
              }
            >
              {isCompleting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Xác nhận bàn giao tại quầy</span>
            </button>
          )}
        </div>
      </div>

      {/* UC-22: Khối điều khiển Xác nhận & Xử lý Đơn hàng Online khi đang PENDING_CONFIRMATION */}
      {isPendingConfirmation && (
        <div className="p-3.5 rounded-lg bg-amber-50/90 border border-amber-300 text-amber-950 shadow-2xs space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-bold text-xs text-amber-900">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Đơn hàng trực tuyến đang Chờ xác nhận</span>
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                Đơn hàng này mới được khách đặt trực tuyến và <strong>chưa giữ tồn kho</strong>. Nhân viên vui lòng kiểm tra hình thức thanh toán ({formatPaymentMethodLabel()}), liên hệ xác nhận địa chỉ/lịch giao với khách rồi bấm <strong>Xác nhận</strong> để chuyển sang Chờ giao hàng.
              </p>
              {isPayosMethod && !isPaid && (
                <p className="text-[11px] font-semibold text-rose-700">
                  * Lưu ý: Khách chọn thanh toán qua VietQR PayOS nhưng đơn vẫn đang Chưa thanh toán. Đơn chỉ có thể được xác nhận sau khi hoàn tất thanh toán.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {canRecordPayment && (
                <>
                  <button
                    type="button"
                    onClick={openConfirmOnlineModal}
                    disabled={isConfirmingOnline || (isPayosMethod && !isPaid)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-semibold transition ${
                      !isPayosMethod || isPaid
                        ? 'bg-sky-600 text-white hover:bg-sky-700'
                        : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Xác nhận</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRejectModalOpen(true)}
                    disabled={isRejectingOnline}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-rose-300 bg-white text-rose-700 hover:bg-rose-50 font-semibold transition"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Từ chối / Hủy đơn</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Banner hướng dẫn ngữ cảnh theo phương thức nhận hàng */}
      {isInStorePickup && isProcessing && (
        canHandoverPickup ? (
          <div className="flex items-center gap-2 p-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px]">
            <Store className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>
              Đơn nhận tại quầy đã đủ điều kiện chứng từ & thanh toán. Khi trao sản phẩm cho khách, nhân viên bấm{' '}
              <strong>Xác nhận bàn giao tại quầy</strong> để trừ tồn kho thực tế và kích hoạt bảo hành điện tử.
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 p-2.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              Đơn hàng đang ở trạng thái <strong>Chờ nhận tại quầy</strong>.{' '}
              {!paymentSatisfiedForHandover && !allInvoicesIssued
                ? 'Vui lòng Ghi nhận thanh toán đủ 100% và bấm Xuất hóa đơn trước khi Xác nhận bàn giao tại quầy.'
                : !paymentSatisfiedForHandover
                  ? 'Hóa đơn đã phát hành. Vui lòng Ghi nhận thanh toán đủ 100% trước khi Xác nhận bàn giao tại quầy.'
                  : 'Đơn đã đủ điều kiện thanh toán. Vui lòng bấm Xuất hóa đơn để chốt chứng từ trước khi Xác nhận bàn giao tại quầy.'}
            </span>
          </div>
        )
      )}

      {!isInStorePickup && isProcessing && !isPaid && (
        <div className="flex items-center gap-2 p-2.5 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-[11px]">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
          <span>
            Đơn hàng đang ở trạng thái <strong>Chờ giao hàng</strong>. Đơn sẽ tự động hoàn tất sau khi giao hàng thành công và xác minh thanh toán đủ 100%.
          </span>
        </div>
      )}

      {!isInStorePickup && user?.roles.some((role) => role === 'ACCOUNTANT' || role === 'SHOP_OWNER') && <div className="flex gap-4 border-b border-slate-200" role="tablist" aria-label="Thông tin đơn hàng" onKeyDown={(event) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
        event.preventDefault()
        const next = event.key === 'Home' ? 'order' : event.key === 'End' ? 'delivery' : tab === 'order' ? 'delivery' : 'order'
        setTab(next)
        document.getElementById(`${next}-tab`)?.focus()
      }}><button id="order-tab" role="tab" tabIndex={tab === 'order' ? 0 : -1} aria-selected={tab === 'order'} aria-controls="order-panel" className={`px-3 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-sky-600 ${tab === 'order' ? 'border-b-2 border-sky-600 text-sky-700' : 'text-slate-600'}`} onClick={() => setTab('order')}>Thông tin đơn</button><button id="delivery-tab" role="tab" tabIndex={tab === 'delivery' ? 0 : -1} aria-selected={tab === 'delivery'} aria-controls="delivery-panel" className={`px-3 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-sky-600 ${tab === 'delivery' ? 'border-b-2 border-sky-600 text-sky-700' : 'text-slate-600'}`} onClick={() => setTab('delivery')}>Giao hàng</button></div>}
      {!isInStorePickup && effectiveTab === 'delivery' && id && <div id="delivery-panel" role="tabpanel" aria-labelledby="delivery-tab"><DeliveryList orderId={id} /></div>}
      <div id="order-panel" hidden={effectiveTab !== 'order'} className="space-y-4">
      {/* Grid thông tin chung */}
      <div className={`grid grid-cols-1 ${isProject ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-4`}>
        {/* Khối 1: Khách hàng */}
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-1.5">
          <h4 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-sky-600" />
            <span>{isInStorePickup ? 'Khách hàng & Nhận tại quầy' : 'Khách hàng & Giao nhận'}</span>
          </h4>
          <div className="font-semibold text-slate-900 text-sm">
            {order.customerName && order.customerName !== 'Walk-in Retail Customer'
              ? order.customerName
              : 'Khách lẻ tại quầy'}
          </div>
          {order.customerPhone && order.customerPhone !== '0000000000' && (
            <div className="text-slate-600">SĐT: {order.customerPhone}</div>
          )}
          {isInStorePickup ? (
            <div className="text-emerald-700 font-medium flex items-center gap-1.5 pt-1">
              <Store className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Nhận trực tiếp tại quầy Showroom</span>
            </div>
          ) : order.deliveryAddress ? (
            <div className="text-slate-600 flex items-start gap-1 pt-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <span>{order.deliveryAddress}</span>
            </div>
          ) : (
            <div className="text-slate-400 italic pt-0.5">Chưa cập nhật địa chỉ giao hàng</div>
          )}
          {order.deliverySchedule && (
            <div className="text-slate-600 flex items-start gap-1 pt-1 border-t border-slate-100">
              <Calendar className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-700">Lịch/Tiến độ:</strong> {order.deliverySchedule}
              </span>
            </div>
          )}
        </div>

        {/* Khối 2: Kênh & Nhân viên */}
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-1.5">
          <h4 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Receipt className="w-3.5 h-3.5 text-sky-600" />
            <span>Kênh & Hình thức thanh toán</span>
          </h4>
          <div className="text-slate-700">
            Kênh bán: <strong className="text-slate-900">{formatChannelLabel(order.orderChannel)}</strong>
          </div>
          <div className="text-slate-700">
            Phương thức TT: <strong className="text-slate-900">{formatPaymentMethodLabel()}</strong>
          </div>
          <div className="text-slate-700">
            Nhân viên phụ trách:{' '}
            <strong className="text-slate-900">
              {order.salesStaffId ? order.salesStaffName || 'Nhân viên bán hàng' : isOnline ? 'Chưa phân công (Đơn trực tuyến)' : order.salesStaffName || 'Nhân viên bán hàng'}
            </strong>
          </div>
          {order.payosPayment && (
            <div className="pt-1.5 mt-1.5 border-t border-slate-100 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-sky-700">
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Mã GD PayOS: #{order.payosPayment.payosOrderCode}</span>
                </span>
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                    order.payosPayment.status === 'PAID'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : order.payosPayment.status === 'CANCELLED'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  PayOS: {formatPayosStatusLabel(order.payosPayment.status)}
                </span>
              </div>
            </div>
          )}
          {order.storeInvoiceId && (
            <div className="text-[11px] text-slate-500 pt-1">
              Mã chứng từ hóa đơn: <span className="font-mono text-slate-700">{order.storeInvoiceId}</span>
            </div>
          )}
        </div>

        {/* Khối 3 (Dự án): Thông tin công trình */}
        {isProject && (
          <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-1.5">
            <h4 className="text-[11px] font-semibold text-indigo-600 uppercase tracking-wider flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>Dự án & Báo giá</span>
            </h4>
            <div className="text-slate-900 font-semibold text-sm">
              {order.projectName || 'Dự án công trình'}
            </div>
            {order.quotationCode && (
              <div className="text-slate-600">
                Từ báo giá: <span className="font-mono font-semibold text-sky-700">{order.quotationCode}</span>
              </div>
            )}
            {order.creditTermDays !== undefined && order.creditTermDays !== null && (
              <div className="text-slate-600">
                Hạn nợ: <strong className="text-slate-800">{order.creditTermDays} ngày</strong>
              </div>
            )}
            {order.depositPercent !== undefined && order.depositPercent !== null && (
              <div className="text-slate-600">
                Tạm ứng: <strong className="text-slate-800">{order.depositPercent}%</strong> ({formatMoney(order.depositAmount || 0)})
              </div>
            )}
          </div>
        )}

        {/* Khối 4: Trạng thái Tài chính (TÍCH HỢP NAM - PAYMENT SUMMARY) */}
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-1.5">
          <h4 className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
            <span>Tình trạng thanh toán</span>
          </h4>
          <div className="flex justify-between items-center text-slate-600">
            <span>Tổng tiền đơn:</span>
            <span className="font-bold text-slate-900">{formatMoney(order.totalAmount)}</span>
          </div>
          <div className="flex justify-between items-center text-slate-600">
            <span>Đã xác minh thu:</span>
            <span className="font-bold text-emerald-700">
              {formatMoney(paymentSummary?.verifiedPaid || 0)}
            </span>
          </div>
          <div className="flex justify-between items-center text-slate-600 pt-1 border-t border-slate-100">
            <span>Còn phải trả:</span>
            <span className="font-bold text-rose-600">
              {formatMoney(paymentSummary?.remaining ?? order.totalAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Tiến độ thanh toán công trình (Milestones) */}
      {isProject && order.milestones && order.milestones.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
          <div className="px-4 py-3 bg-indigo-50/50 border-b border-indigo-100 flex items-center justify-between">
            <h4 className="font-semibold text-indigo-900 uppercase text-[11px] tracking-wider flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              <span>Kế hoạch thanh toán theo giai đoạn ({order.milestones.length} đợt)</span>
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-600 text-[11px] uppercase border-b border-slate-200 font-semibold">
                <tr>
                  <th className="px-4 py-2.5 w-16 text-center">Đợt</th>
                  <th className="px-4 py-2.5">Giai đoạn thanh toán</th>
                  <th className="px-3 py-2.5 text-center">Tỷ lệ (%)</th>
                  <th className="px-4 py-2.5 text-right">Số tiền quy định</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.milestones.map((m, idx) => (
                  <tr key={m.milestoneId || idx} className="hover:bg-slate-50/50">
                    <td className="px-4 py-2.5 text-center font-mono font-semibold text-slate-500">
                      #{m.sortOrder || idx + 1}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-800">{m.stageName}</td>
                    <td className="px-3 py-2.5 text-center font-semibold text-indigo-700">
                      {m.percent}%
                    </td>
                    <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                      {formatMoney(m.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Danh sách mặt hàng trong đơn */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <h4 className="font-semibold text-slate-900 uppercase text-[11px] tracking-wider">
            Chi tiết mặt hàng ({displayItems.length})
          </h4>
          {canEditOrderItems ? (
            <button
              type="button"
              onClick={() => setInvoiceModalMode('edit')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-sky-300 bg-white text-sky-700 hover:bg-sky-50 text-[11px] font-semibold transition cursor-pointer"
            >
              <Edit3 className="w-3 h-3" />
              <span>Chỉnh sửa sản phẩm</span>
            </button>
          ) : (
            !isPendingConfirmation &&
            !isProject &&
            (order.issuedInvoiceCount ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                Đã xuất hóa đơn · Khóa sửa SP
              </span>
            )
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50/50 text-slate-600 text-[11px] uppercase border-b border-slate-200 font-semibold">
              <tr>
                <th className="px-4 py-2.5">Sản phẩm / Biến thể</th>
                <th className="px-3 py-2.5">Mã SKU</th>
                <th className="px-3 py-2.5 text-right">Đơn giá</th>
                <th className="px-3 py-2.5 text-center">Số lượng</th>
                <th className="px-3 py-2.5 text-right">Chiết khấu</th>
                <th className="px-4 py-2.5 text-right">Thành tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayItems.map((row, index) => {
                if (row.itemType === 'COMBO') return (
                  <OrderComboRow key={row.components[0]?.orderItemId ?? `combo-${index}`} row={row} formatMoney={formatMoney} />
                )
                const it = row.item
                if (!it) return null
                return (
                <tr key={it.orderItemId} className="hover:bg-slate-50/50">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-slate-900">{it.productName}</div>
                    <div className="text-[11px] text-slate-500">{it.variantName}</div>
                    {it.comboId && (
                      <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Thuộc Combo
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-600">{it.sku}</td>
                  <td className="px-3 py-2.5 text-right font-medium">{formatMoney(it.unitPrice)}</td>
                  <td className="px-3 py-2.5 text-center font-semibold">{it.quantity}</td>
                  <td className="px-3 py-2.5 text-right text-slate-500">
                    {it.discountAmount > 0 ? formatMoney(it.discountAmount) : '-'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                    {formatMoney(it.lineTotal)}
                  </td>
                </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Tóm tắt tiền tệ */}
        <div className="px-6 py-4 bg-slate-50/60 border-t border-slate-200 flex flex-col items-end gap-1.5">
          <div className="w-64 flex justify-between text-slate-600">
            <span>Tạm tính tiền hàng:</span>
            <span className="font-semibold text-slate-800">{formatMoney(order.subtotal)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="w-64 flex justify-between text-slate-600">
              <span>Chiết khấu đơn:</span>
              <span className="font-semibold text-rose-600">-{formatMoney(order.discountAmount)}</span>
            </div>
          )}
          <div className="w-64 flex justify-between text-slate-900 pt-2 border-t border-slate-200 text-sm">
            <span className="font-bold">Tổng thanh toán:</span>
            <span className="font-bold text-emerald-700">{formatMoney(order.totalAmount)}</span>
          </div>
        </div>
      </div>

      {/* UC-23: Ghi nhận & theo dõi thanh toán theo tiến độ các mốc của đơn (Ẩn Đối soát COD nếu đơn nhận tại quầy) */}
      {id && (
        <>
          {!isInStorePickup && <OrderCodPanel orderId={id} />}
          <OrderPaymentPanel
            orderId={id}
            canRecord={canRecordPayment}
            payable={order.orderStatus !== 'CANCELLED' && order.orderStatus !== 'PENDING_CONFIRMATION'}
          />
        </>
      )}

      {/* Ghi chú & Lịch giao hàng */}
      {(order.note || (!isInStorePickup && order.deliverySchedule)) && (
        <div className="bg-white border border-slate-200 rounded-lg p-3.5 shadow-2xs space-y-2">
          {!isInStorePickup && order.deliverySchedule && (
            <div>
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-sky-600" />
                <span>Tiến độ / Lịch giao hàng:</span>
              </div>
              <div className="text-slate-800 font-medium pl-5">{order.deliverySchedule}</div>
            </div>
          )}
          {order.note && (
            <div className={!isInStorePickup && order.deliverySchedule ? 'pt-2 border-t border-slate-100' : ''}>
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-sky-600" />
                <span>{isInStorePickup ? 'Ghi chú đơn hàng tại quầy:' : 'Ghi chú điều phối nội bộ:'}</span>
              </div>
              <div className="text-slate-700 pl-5">{order.note}</div>
            </div>
          )}
        </div>
      )}
      </div>

      {/* Modal chỉnh sửa giao nhận & ghi chú điều phối */}
      <EditOrderFulfillmentModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        orderId={order.orderId}
        orderCode={order.orderCode}
        initialAddress={order.deliveryAddress}
        initialSchedule={order.deliverySchedule}
        initialNote={order.note}
        isProject={isProject}
        isInStorePickup={isInStorePickup}
      />

      {/* Modal tách riêng 2 chế độ: Chỉnh sửa sản phẩm ('edit') và Xuất / Xem hóa đơn ('issue') */}
      {invoiceModalMode && (
        <OrderInvoicesModal
          key={`${order.orderId}-${invoiceModalMode}`}
          isOpen
          mode={invoiceModalMode}
          onClose={() => setInvoiceModalMode(null)}
          orderId={order.orderId}
          orderCode={order.orderCode}
          orderType={order.orderType}
          orderStatus={order.orderStatus}
          vatRate={order.vatRate}
          canManageInvoices={canRecordPayment}
          customerName={order.customerName}
          customerPhone={order.customerPhone}
          customerAddress={order.deliveryAddress}
          previousDebt={order.remainingDebtAmount}
        />
      )}

      {/* UC-22: Modal Xác nhận Đơn hàng Online & Giữ tồn kho */}
      {isConfirmModalOpen && (
        <ManagementDialog
          title={`Xác nhận Đơn hàng Online (${order.orderCode})`}
          onClose={() => setIsConfirmModalOpen(false)}
          closeDisabled={isConfirmingOnline}
        >
          <form onSubmit={handleConfirmOnlineOrder} className="space-y-4 p-5 text-xs">
            <div className="space-y-1 rounded-control border border-aqs-border bg-aqs-surface-subtle p-3.5 text-xs text-aqs-ink-muted">
              <div>
                Khách hàng: <strong className="text-aqs-ink">{order.customerName || 'Khách hàng Online'}</strong>{' '}
                {order.customerPhone ? `(${order.customerPhone})` : ''}
              </div>
              <div>
                Hình thức thanh toán: <strong className="text-aqs-ink">{formatPaymentMethodLabel()}</strong> — Trạng thái:{' '}
                <strong className={isPaid ? 'text-aqs-positive' : 'text-aqs-warning'}>
                  {isPaid ? 'Đã thanh toán' : 'Chưa thanh toán (Thu tiền khi giao hàng)'}
                </strong>
              </div>
              <div className="pt-0.5 font-medium text-aqs-accent">
                Khi xác nhận, hệ thống sẽ tự động kiểm tra & giữ tồn kho cho {order.items.length} dòng sản phẩm và chuyển đơn sang trạng thái Chờ giao hàng.
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-semibold text-aqs-ink">
                Địa chỉ giao hàng đã chốt với khách
              </label>
              <textarea
                rows={2}
                value={confirmAddress}
                onChange={(e) => setConfirmAddress(e.target.value)}
                placeholder="Nhập địa chỉ nhận hàng chi tiết..."
                className={managementFieldClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block font-semibold text-aqs-ink">
                Lịch giao hàng dự kiến (Tùy chọn)
              </label>
              <input
                type="text"
                value={confirmSchedule}
                onChange={(e) => setConfirmSchedule(e.target.value)}
                placeholder="VD: Giao trong giờ hành chính ngày mai..."
                className={managementFieldClass}
              />
            </div>

            <div>
              <label className="mb-1.5 block font-semibold text-aqs-ink">
                Ghi chú điều phối nội bộ (Tùy chọn)
              </label>
              <textarea
                rows={2}
                value={confirmNote}
                onChange={(e) => setConfirmNote(e.target.value)}
                placeholder="Ghi chú sau khi gọi điện xác nhận với khách..."
                className={managementFieldClass}
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-aqs-divider pt-3">
              <Button variant="secondary" size="sm" onClick={() => setIsConfirmModalOpen(false)} disabled={isConfirmingOnline}>
                Đóng
              </Button>
              <Button type="submit" variant="primary" size="sm" loading={isConfirmingOnline}>
                {!isConfirmingOnline && <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                Xác nhận
              </Button>
            </div>
          </form>
        </ManagementDialog>
      )}

      {/* UC-22: Modal Từ chối / Hủy Đơn hàng Online khi đang Chờ xác nhận */}
      {isRejectModalOpen && (
        <ManagementDialog
          title={`Từ chối / Hủy Đơn hàng Online (${order.orderCode})`}
          onClose={() => setIsRejectModalOpen(false)}
          closeDisabled={isRejectingOnline}
        >
          <form onSubmit={handleRejectOnlineOrder} className="space-y-4 p-5 text-xs">
            {isPaid ? (
              <div className="rounded-control border border-aqs-warning-border bg-aqs-warning-soft p-3 text-xs text-aqs-warning-ink">
                <strong>Lưu ý hoàn tiền:</strong> Đơn hàng này đã được khách thanh toán. Khi xác nhận hủy đơn, hệ thống sẽ tự động khởi tạo <strong>Yêu cầu hoàn tiền chờ Kế toán xử lý</strong> cho khách hàng.
              </div>
            ) : (
              <div className="rounded-control border border-aqs-border bg-aqs-surface-subtle p-3 text-xs text-aqs-ink-muted">
                Đơn hàng sẽ chuyển sang trạng thái <strong className="text-aqs-ink">Đã hủy</strong>. Nếu đơn có link thanh toán PayOS đang chờ, hệ thống sẽ tự động hủy link thanh toán.
              </div>
            )}

            <div>
              <label className="mb-1.5 block font-semibold text-aqs-ink">
                Lý do từ chối / hủy đơn <span className="text-aqs-danger">*</span>
              </label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {[
                  'Khách hàng liên hệ yêu cầu hủy đơn',
                  'Không liên hệ được khách hàng để xác nhận',
                  'Tạm hết hàng / không đủ tồn kho',
                  'Địa chỉ nằm ngoài khu vực hỗ trợ giao hàng',
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setRejectReason(sample)}
                    className="rounded-chip border border-aqs-border bg-aqs-surface-subtle px-2.5 py-1 text-[11px] text-aqs-ink-muted transition-colors hover:border-aqs-border-strong hover:text-aqs-ink"
                  >
                    {sample}
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Nhập lý do cụ thể..."
                className={managementFieldClass}
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-aqs-divider pt-3">
              <Button variant="secondary" size="sm" onClick={() => setIsRejectModalOpen(false)} disabled={isRejectingOnline}>
                Quay lại
              </Button>
              <Button type="submit" variant="danger" size="sm" loading={isRejectingOnline} disabled={!rejectReason.trim()}>
                {!isRejectingOnline && <XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                Xác nhận Từ chối / Hủy đơn
              </Button>
            </div>
          </form>
        </ManagementDialog>
      )}

      {isCompleteModalOpen && (
        <ManagementDialog
          title={`Xác nhận bàn giao tại quầy (${order.orderCode})`}
          onClose={() => setIsCompleteModalOpen(false)}
          closeDisabled={isCompleting}
        >
          <div className="space-y-4 p-5 text-xs">
            <div className="space-y-1.5 rounded-control border border-aqs-positive-border bg-aqs-positive-soft p-3 text-aqs-positive-ink">
              <p>
                Xác nhận đã bàn giao trực tiếp {order.items.length} dòng sản phẩm thuộc đơn{' '}
                <strong>{order.orderCode}</strong> (tổng giá trị <strong>{formatMoney(order.totalAmount)}</strong>) cho khách tại quầy Showroom.
              </p>
              <p>
                Hệ thống sẽ tự động <strong>xuất trừ tồn kho thực tế</strong>, giải phóng lượng hàng giữ chỗ, chuyển trạng thái sang{' '}
                <strong>Đã nhận tại quầy</strong> và kích hoạt bảo hành điện tử cho sản phẩm đủ điều kiện.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-aqs-divider pt-3">
              <Button variant="secondary" size="sm" onClick={() => setIsCompleteModalOpen(false)} disabled={isCompleting}>
                Hủy
              </Button>
              <Button type="button" variant="primary" size="sm" loading={isCompleting} onClick={() => void handleConfirmCompleteOrder()}>
                {!isCompleting && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                Xác nhận bàn giao tại quầy
              </Button>
            </div>
          </div>
        </ManagementDialog>
      )}
    </ManagementPageShell>
  )
}
