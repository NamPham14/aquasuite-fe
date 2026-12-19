import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Layers,
  LogIn,
  MapPin,
  Package,
  RefreshCw,
  ShieldCheck,
  Tag,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../../features/iam/hooks/useAuth.ts'
import { formatDateTime, formatVnd } from '../../shared/lib/money.ts'
import {
  PayosCheckoutPanel,
  useGetOnlineOrderDetailQuery,
  useGetSalesCatalogItemsQuery,
  useOnlineCheckout,
  getOnlineOrderNotice,
  type OnlineOrderCheckoutResponse,
  type OnlineOrderItemResponse,
} from '../../features/sales'
import type { CatalogItemOption } from '../../features/sales/types/salesCatalog.types.ts'
import { isSafeHttpUrl, SPEC_LABELS } from '../../features/sales/lib/comboComponents.ts'

function OrderProductRow({
  item,
  catalogItem,
}: {
  item: OnlineOrderItemResponse
  catalogItem?: CatalogItemOption
}) {
  const [imgError, setImgError] = useState(false)
  const targetId = catalogItem?.variantId || item.comboId || item.variantId || item.sku
  const detailPath = `/products/${encodeURIComponent(targetId)}`
  const rawImageUrl = catalogItem?.imageUrl?.trim()
  const hasValidImage = Boolean(rawImageUrl && isSafeHttpUrl(rawImageUrl) && !imgError)
  const isCombo = Boolean(item.comboId || catalogItem?.isCombo)
  const unitLabel = catalogItem?.unit?.trim() || 'Sản phẩm'

  const specEntries: [string, string][] = catalogItem?.specifications
    ? Object.entries(catalogItem.specifications)
        .filter(([, val]) => Boolean(val && String(val).trim()))
        .slice(0, 3)
    : []

  const comboComponents: string[] =
    catalogItem?.components && catalogItem.components.length > 0
      ? catalogItem.components.slice(0, 3)
      : []

  return (
    <div className="py-5 first:pt-2 last:pb-1 flex flex-col sm:flex-row items-start gap-4 text-xs group">
      {/* Hình ảnh sản phẩm bấm được để sang trang chi tiết */}
      <Link
        to={detailPath}
        title={`Xem chi tiết ${item.productName}`}
        className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 border border-[#E6E2DA] bg-[#EFECE6] overflow-hidden flex items-center justify-center hover:border-[#171614] transition-colors relative"
      >
        {hasValidImage ? (
          <img
            src={rawImageUrl}
            alt={item.productName}
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="h-full w-full bg-[#EFECE6] flex flex-col items-center justify-center p-2 text-center">
            <Package className="h-5 w-5 text-[#8C6D46] mb-1" aria-hidden="true" />
            <span className="font-mono text-[10px] text-[#57534E] truncate max-w-full">
              {item.sku}
            </span>
          </div>
        )}
        {isCombo && (
          <span className="absolute top-1.5 left-1.5 border border-[#171614] bg-[#171614] px-1.5 py-0.5 text-[9px] uppercase tracking-[0.12em] font-semibold text-[#FAF9F6]">
            Combo
          </span>
        )}
      </Link>

      {/* Thông tin chi tiết sản phẩm */}
      <div className="flex-1 min-w-0 space-y-2 w-full">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            {/* Thương hiệu & Danh mục */}
            {(catalogItem?.brand || catalogItem?.category || isCombo) && (
              <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-[#78736A]">
                {catalogItem?.brand && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#8C6D46]">
                    <Award className="h-3 w-3" aria-hidden="true" />
                    <span>{catalogItem.brand}</span>
                  </span>
                )}
                {catalogItem?.brand && catalogItem?.category && <span>&middot;</span>}
                {catalogItem?.category && (
                  <span className="inline-flex items-center gap-1 text-[#6B6760]">
                    <Tag className="h-3 w-3" aria-hidden="true" />
                    <span>{catalogItem.category}</span>
                  </span>
                )}
              </div>
            )}

            {/* Tên sản phẩm là link điều hướng sang trang chi tiết */}
            <Link
              to={detailPath}
              className="inline-flex items-center gap-1.5 font-editorial text-base sm:text-lg font-normal text-[#171614] hover:text-[#8C6D46] transition-colors leading-snug"
            >
              <span>{item.productName}</span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#8C6D46]" aria-hidden="true" />
            </Link>
          </div>

          {/* Thành tiền & Đơn giá */}
          <div className="sm:text-right shrink-0">
            <div className="text-sm font-semibold text-[#171614] tabular-nums">
              {formatVnd(item.lineTotal)}
            </div>
            <div className="text-[11px] text-[#78736A] tabular-nums">
              {item.quantity} {unitLabel.toLowerCase()} &times; {formatVnd(item.unitPrice)}
            </div>
            {item.discountAmount > 0 && (
              <div className="text-[11px] text-[#245C42] tabular-nums">
                Tiết kiệm: -{formatVnd(item.discountAmount)}
              </div>
            )}
          </div>
        </div>

        {/* Phân loại biến thể, Mã SKU & Đơn vị */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#57534E]">
          {item.variantName && (
            <span>
              Phân loại: <strong className="font-medium text-[#171614]">{item.variantName}</strong>
            </span>
          )}
          <span className="text-[#D6D1C7]">&bull;</span>
          <span>
            Mã SKU: <strong className="font-mono text-[#171614]">{item.sku}</strong>
          </span>
          {catalogItem?.unit && (
            <>
              <span className="text-[#D6D1C7]">&bull;</span>
              <span>
                Đơn vị: <strong className="font-medium text-[#171614]">{catalogItem.unit}</strong>
              </span>
            </>
          )}
        </div>

        {/* Mô tả ngắn của sản phẩm */}
        {catalogItem?.description && (
          <p className="text-[11px] text-[#6B6760] leading-relaxed line-clamp-2">
            {catalogItem.description}
          </p>
        )}

        {/* Thông số kỹ thuật nổi bật */}
        {specEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {specEntries.map(([key, value]) => (
              <span
                key={key}
                className="border border-[#E6E2DA] bg-[#FAF9F6] px-2 py-0.5 text-[10px] text-[#57534E]"
              >
                <span className="text-[#78736A]">{SPEC_LABELS[key] ?? key}:</span>{' '}
                <strong className="font-medium text-[#171614]">{value}</strong>
              </span>
            ))}
          </div>
        )}

        {/* Thành phần gói Combo (nếu là sản phẩm Combo) */}
        {comboComponents.length > 0 && (
          <div className="border border-[#E6E2DA] bg-[#FAF9F6] px-3 py-2 space-y-1">
            <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#8C6D46] flex items-center gap-1">
              <Layers className="h-3 w-3" aria-hidden="true" />
              <span>Thành phần bộ giải pháp ({catalogItem?.components?.length})</span>
            </p>
            <ul className="text-[11px] text-[#57534E] list-disc list-inside space-y-0.5">
              {comboComponents.map((comp, idx) => (
                <li key={idx} className="truncate">
                  {comp}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Link xem chi tiết sản phẩm */}
        <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
          <Link
            to={detailPath}
            className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.12em] font-semibold text-[#8C6D46] hover:text-[#171614] transition-colors"
          >
            <span>Xem chi tiết sản phẩm</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <span className="inline-flex items-center gap-1 text-[10px] text-[#78736A]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#245C42]" aria-hidden="true" />
            <span>Chính hãng AquaSuite Showroom</span>
          </span>
        </div>
      </div>
    </div>
  )
}

/**
 * Trang Kết quả đặt hàng & Thanh toán PayOS trực tuyến (UC-18) theo thẩm mỹ Quiet-Luxury Showroom.
 * Xử lý chuyển hướng từ CheckoutPage và returnUrl từ PayOS (?orderId=...&code=00&status=PAID).
 */
export function CheckoutResultPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const { isAuthenticated, isBootstrapping } = useAuth()
  const autoVerifiedRef = useRef(false)

  const orderId = searchParams.get('orderId') ?? ''
  const payosRedirectStatus = searchParams.get('status') ?? ''
  const payosRedirectCode = searchParams.get('code') ?? ''
  const initialOrder = (location.state as { initialOrder?: OnlineOrderCheckoutResponse } | null)
    ?.initialOrder

  const {
    data: fetchedOrder,
    isLoading,
    refetch,
  } = useGetOnlineOrderDetailQuery(orderId, {
    skip: !isAuthenticated || !orderId,
  })

  const { data: catalogItems = [] } = useGetSalesCatalogItemsQuery()

  const catalogByKey = useMemo(() => {
    const map = new Map<string, CatalogItemOption>()
    for (const entry of catalogItems) {
      map.set(entry.variantId, entry)
      if (entry.sku) {
        map.set(entry.sku.toLowerCase(), entry)
      }
    }
    return map
  }, [catalogItems])

  const {
    isVerifyingPayos,
    isRefreshingLink,
    handleVerifyPayos,
    handleRefreshPayosLink,
  } = useOnlineCheckout(false)

  const order = fetchedOrder ?? (initialOrder?.orderId === orderId ? initialOrder : undefined)

  // Khi vừa quay về từ PayOS hosted page (?code=00 hoặc ?status=PAID), tự động gọi API verify 1 lần
  useEffect(() => {
    if (!isAuthenticated || !orderId || autoVerifiedRef.current) return
    if (
      order?.paymentMethod === 'BANK_TRANSFER' &&
      order?.paymentStatus !== 'PAID' &&
      (payosRedirectCode === '00' || payosRedirectStatus.toUpperCase() === 'PAID')
    ) {
      autoVerifiedRef.current = true
      void handleVerifyPayos(orderId, false)
    }
  }, [
    isAuthenticated,
    orderId,
    order?.paymentMethod,
    order?.paymentStatus,
    payosRedirectCode,
    payosRedirectStatus,
    handleVerifyPayos,
  ])

  if (isBootstrapping) {
    return (
      <div className="max-w-4xl mx-auto py-20 text-center space-y-3">
        <div className="w-7 h-7 border-2 border-[#171614] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-[#6B6760]">Đang kiểm tra phiên đăng nhập...</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-lg mx-auto my-12 border border-[#E6E2DA] bg-white px-8 py-14 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center border border-[#E6E2DA] bg-[#FAF9F6] text-[#8C6D46]">
          <LogIn className="h-5 w-5" />
        </div>
        <h1 className="font-editorial text-2xl font-normal text-[#171614]">
          Vui lòng đăng nhập
        </h1>
        <p className="text-xs text-[#6B6760]">
          Đăng nhập tài khoản khách hàng để xem trạng thái đơn hàng và xác nhận thanh toán PayOS.
        </p>
        <Link
          to="/login"
          className="inline-flex items-center gap-2 border border-[#171614] bg-[#171614] px-6 py-3 text-[11px] uppercase tracking-[0.16em] font-semibold text-[#FAF9F6] hover:bg-transparent hover:text-[#171614] transition-colors"
        >
          Đăng nhập ngay
        </Link>
      </div>
    )
  }

  if (!orderId) {
    return (
      <div className="max-w-lg mx-auto my-12 border border-[#E6E2DA] bg-white px-8 py-14 text-center space-y-4">
        <h1 className="font-editorial text-2xl font-normal text-[#171614]">
          Thiếu mã đơn hàng
        </h1>
        <Link
          to="/cart"
          className="inline-flex items-center gap-2 border border-[#171614] bg-[#171614] px-6 py-3 text-[11px] uppercase tracking-[0.16em] font-semibold text-[#FAF9F6] hover:bg-transparent hover:text-[#171614] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Về giỏ hàng
        </Link>
      </div>
    )
  }

  if (isLoading && !order) {
    return (
      <div className="max-w-4xl mx-auto py-20 text-center space-y-3">
        <div className="w-7 h-7 border-2 border-[#171614] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-[#6B6760]">Đang tải thông tin đơn hàng trực tuyến...</p>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="max-w-lg mx-auto my-12 border border-[#E5B8B8] bg-white px-8 py-14 text-center space-y-4">
        <h1 className="font-editorial text-2xl font-normal text-[#171614]">
          Không tìm thấy đơn hàng
        </h1>
        <Link
          to="/cart"
          className="inline-flex items-center gap-2 border border-[#171614] bg-[#171614] px-6 py-3 text-[11px] uppercase tracking-[0.16em] font-semibold text-[#FAF9F6] hover:bg-transparent hover:text-[#171614] transition-colors"
        >
          Quay lại giỏ hàng
        </Link>
      </div>
    )
  }

  const isPaid = order.paymentStatus === 'PAID'
  const isCancelled = order.orderStatus === 'CANCELLED'
  const codNotice = getOnlineOrderNotice(
    order.orderStatus,
    order.paymentMethod,
    order.paymentStatus,
    order.orderCode,
  )
  const formatOrderStatusLabel = (status?: string) => {
    if (status === 'PENDING_CONFIRMATION') return 'Chờ xác nhận'
    if (status === 'PROCESSING') return 'Chờ giao hàng'
    if (status === 'COMPLETED') return 'Đã nhận hàng'
    if (status === 'CANCELLED') return 'Đã hủy'
    if (status === 'DRAFT') return 'Chờ duyệt công nợ'
    return status || 'Chờ xác nhận'
  }
  const formatChannelLabel = (channel?: string) => {
    if (channel === 'ONLINE') return 'Trực tuyến'
    if (channel === 'COUNTER' || channel === 'POS') return 'Tại quầy'
    if (channel === 'DIRECT_SALES') return 'Dự án'
    return channel || 'Trực tuyến'
  }
  const formatTypeLabel = (type?: string) => {
    if (type === 'PROJECT') return 'Công trình'
    return 'Bán lẻ'
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Header đơn hàng */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E6E2DA]">
        <div className="space-y-1.5">
          <Link
            to="/storefront#catalog"
            className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#78736A] hover:text-[#171614] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Tiếp tục khám phá Showroom</span>
          </Link>
          <h1 className="font-editorial text-3xl sm:text-4xl font-normal text-[#171614] tracking-[-0.01em]">
            Đơn hàng {order.orderCode}
          </h1>
          <p className="text-xs text-[#6B6760]">
            Kênh: {formatChannelLabel(order.orderChannel)} &middot; Loại: {formatTypeLabel(order.orderType)} &middot; Trạng thái đơn: {formatOrderStatusLabel(order.orderStatus)}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 border px-3.5 py-2 text-[11px] uppercase tracking-[0.12em] font-semibold ${
              isCancelled
                ? 'border-[#E5B8B8] bg-[#FEF2F2] text-[#991B1B]'
                : isPaid
                ? 'border-[#C6DDD0] bg-[#EEF5F1] text-[#245C42]'
                : 'border-[#E6D3B3] bg-[#FAF5EB] text-[#854D0E]'
            }`}
          >
            {isCancelled ? (
              <XCircle className="h-3.5 w-3.5" />
            ) : isPaid ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Clock className="h-3.5 w-3.5" />
            )}
            <span>
              {isCancelled
                ? 'ĐƠN ĐÃ HỦY'
                : isPaid
                  ? 'ĐÃ THANH TOÁN'
                  : 'CHƯA THANH TOÁN'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="h-9 w-9 flex items-center justify-center border border-[#D6D1C7] bg-white text-[#57534E] hover:border-[#171614] hover:text-[#171614] transition-colors cursor-pointer"
            title="Làm mới"
            aria-label="Làm mới trạng thái đơn hàng"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {isCancelled ? (
        <div className="border border-[#E5B8B8] bg-[#FEF2F2] p-5 flex items-start gap-3.5">
          <XCircle className="h-5 w-5 text-[#991B1B] shrink-0 mt-0.5" />
          <div className="text-xs text-[#7F1D1D] space-y-1">
            <p className="font-semibold text-sm">{codNotice.title}</p>
            <p className="leading-relaxed">
              {order.paymentStatus === 'PAID'
                ? <>Đơn hàng <strong className="font-mono">{order.orderCode}</strong> đã được hủy. Khoản thanh toán đã ghi nhận trước đó không còn thuộc đơn hàng đang hoạt động.</>
                : <>Đơn hàng <strong className="font-mono">{order.orderCode}</strong> đã được hủy. Đơn không còn hiệu lực; không phát sinh yêu cầu thanh toán tiền mặt hoặc thanh toán PayOS mới.</>}
            </p>
          </div>
        </div>
      ) : order.paymentMethod === 'BANK_TRANSFER' ? (
        <PayosCheckoutPanel
          order={order}
          isVerifying={isVerifyingPayos}
          isRefreshing={isRefreshingLink}
          onVerify={(silent) => handleVerifyPayos(order.orderId, silent)}
          onRefreshLink={() => handleRefreshPayosLink(order.orderId)}
        />
      ) : (
        <div
          className={
            codNotice.tone === 'warning'
              ? 'border border-[#E6D3B3] bg-[#FAF5EB] p-5 flex items-start gap-3.5'
              : codNotice.tone === 'neutral'
                ? 'border border-[#D6D1C7] bg-[#FAF9F6] p-5 flex items-start gap-3.5'
                : 'border border-[#C6DDD0] bg-[#EEF5F1] p-5 flex items-start gap-3.5'
          }
        >
          <CheckCircle2 className="h-5 w-5 text-[#245C42] shrink-0 mt-0.5" />
          <div className="text-xs text-[#1E4734] space-y-1">
            <p className="font-semibold text-sm">{codNotice.title}</p>
            <p className="leading-relaxed">{codNotice.message}</p>
          </div>
        </div>
      )}

      {/* Chi tiết sản phẩm & Thông tin giao nhận */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 border border-[#E6E2DA] bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E6E2DA]">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-[#8C6D46]" />
              <h2 className="font-editorial text-lg font-normal text-[#171614]">
                Chi tiết sản phẩm ({order.items.length})
              </h2>
            </div>
            <span className="text-[11px] text-[#78736A]">
              Tổng số lượng:{' '}
              <strong className="text-[#171614] tabular-nums">
                {order.items.reduce((sum, it) => sum + it.quantity, 0)}
              </strong>{' '}
              sản phẩm &middot; Bấm vào sản phẩm để xem chi tiết
            </span>
          </div>

          <div className="divide-y divide-[#E6E2DA]">
            {order.items.map((item) => {
              const matchedCatalog =
                (item.comboId ? catalogByKey.get(item.comboId) : undefined) ??
                (item.variantId ? catalogByKey.get(item.variantId) : undefined) ??
                (item.sku ? catalogByKey.get(item.sku.toLowerCase()) : undefined)

              return (
                <OrderProductRow
                  key={item.orderItemId}
                  item={item}
                  catalogItem={matchedCatalog}
                />
              )
            })}
          </div>
        </div>

        <div className="lg:col-span-5 border border-[#E6E2DA] bg-white p-6 space-y-5 text-xs">
          <div className="pb-3 border-b border-[#E6E2DA]">
            <h2 className="font-editorial text-lg font-normal text-[#171614]">
              Thông tin giao nhận &amp; Tổng tiền
            </h2>
          </div>

          <div className="space-y-3 text-[#57534E]">
            <div className="grid grid-cols-2 gap-3 border border-[#E6E2DA] bg-[#FAF9F6] p-3">
              <div>
                <span className="text-[10px] uppercase tracking-[0.12em] text-[#78736A] block">
                  Mã đơn hàng
                </span>
                <span className="font-mono font-semibold text-[#171614]">{order.orderCode}</span>
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-[0.12em] text-[#78736A] block">
                  Thời gian đặt
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-[#171614] tabular-nums">
                  <Calendar className="h-3 w-3 text-[#8C6D46]" aria-hidden="true" />
                  <span>{formatDateTime(order.createdAt)}</span>
                </span>
              </div>
            </div>

            <div>
              <span className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#171614] flex items-center gap-1.5 mb-0.5">
                <MapPin className="h-3.5 w-3.5 text-[#8C6D46]" aria-hidden="true" />
                <span>Địa chỉ nhận hàng</span>
              </span>
              <p className="leading-relaxed text-[#57534E]">{order.deliveryAddress}</p>
            </div>
            {order.deliverySchedule && (
              <p>
                <span className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#171614] block">
                  Lịch giao hàng
                </span>
                {order.deliverySchedule}
              </p>
            )}
            {order.note && (
              <p>
                <span className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#171614] block">
                  Ghi chú
                </span>
                {order.note}
              </p>
            )}
            <p>
              <span className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#171614] block">
                Phương thức thanh toán
              </span>
              {order.paymentMethod === 'BANK_TRANSFER' ? 'PayOS VietQR' : 'Tiền mặt COD'}
            </p>
          </div>

          <div className="border-t border-[#E6E2DA] pt-4 space-y-2">
            <div className="flex justify-between text-[#57534E]">
              <span>Tạm tính ({order.items.length} dòng sản phẩm)</span>
              <span className="tabular-nums font-medium text-[#171614]">{formatVnd(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <span>Phí vận chuyển</span>
              <span className="tabular-nums font-medium text-[#171614]">{formatVnd(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-3 border-t border-[#E6E2DA]">
              <span className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#171614]">
                Tổng đơn hàng
              </span>
              <span className="text-xl font-semibold text-[#171614] tabular-nums">
                {formatVnd(order.totalAmount)}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E6E2DA] flex flex-wrap items-center gap-2.5">
            <Link
              to="/profile"
              className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 border border-[#171614] bg-[#171614] px-4 text-[11px] uppercase tracking-[0.14em] font-semibold text-[#FAF9F6] hover:bg-[#2A2825] transition-colors whitespace-nowrap"
            >
              <span>Quản lý đơn hàng của tôi</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link
              to="/storefront#catalog"
              className="h-9 inline-flex items-center justify-center gap-1.5 border border-[#D6D1C7] bg-[#FAF9F6] px-3.5 text-[11px] uppercase tracking-[0.12em] font-semibold text-[#171614] hover:border-[#171614] transition-colors whitespace-nowrap"
            >
              <span>Mua thêm</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
