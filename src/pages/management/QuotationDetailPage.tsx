import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  Clock,
  Building,
  MapPin,
  Mail,
  Printer,
  GitCommit,
  Edit,
  Send,
  CheckCircle,
  XCircle,
  Trash2,
  AlertTriangle,
  ShieldCheck,
  TrendingUp,
  Package,
  FileCheck,
  Loader2,
  AlertCircle,
  CreditCard,
  ShoppingCart,
  ExternalLink,
  ArrowRight,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  useGetQuotationQuery,
  useDeleteQuotationMutation,
  useSubmitApprovalMutation,
  useApproveQuotationMutation,
  useRejectQuotationMutation,
  useSendQuotationMutation,
  useCreateRevisionMutation,
  useMarkAcceptedMutation,
  useMarkLostMutation,
  useConvertToOrderMutation,
  QuotationStatusBadge,
  QuotationActionDialog,
  QuotationRevisionHistoryDrawer,
  type QuotationActionType,
  type QuotationResponse,
} from '../../features/sales'
import { useGetRevisionHistoryQuery } from '../../features/sales/api/quotationApi'
import { useAuth } from '../../features/iam/hooks/useAuth'
import { useCheckCreditMutation } from '../../features/finance/api/customerDebtApi'
import type { CreditCheckResult } from '../../features/finance/types/customerDebt.types'
import { resolveQuotationDebtContext } from '../../features/sales/lib/quotationDebt'

export function QuotationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const { user } = useAuth()
  const isAdmin = user?.roles?.some((r) =>
    ['ADMIN', 'ROLE_ADMIN', 'SHOP_OWNER', 'ROLE_SHOP_OWNER'].includes(r.toUpperCase())
  ) ?? false

  const { data: quotationRaw, isLoading, isError, error, refetch } = useGetQuotationQuery(id as string, {
    skip: !id,
  })
  const quotationCode = ((quotationRaw as any)?.data || quotationRaw)?.quotationCode as string | undefined
  const { data: revisionHistoryRaw } = useGetRevisionHistoryQuery(quotationCode ?? '', {
    skip: !quotationCode,
  })
  const revisionHistory = Array.isArray(revisionHistoryRaw)
    ? revisionHistoryRaw
    : (revisionHistoryRaw as any)?.data ?? []

  // Mutations
  const [deleteQuotation, { isLoading: isDeleting }] = useDeleteQuotationMutation()
  const [submitApproval, { isLoading: isSubmittingApproval }] = useSubmitApprovalMutation()
  const [approveQuotation, { isLoading: isApproving }] = useApproveQuotationMutation()
  const [rejectQuotation, { isLoading: isRejecting }] = useRejectQuotationMutation()
  const [sendQuotation, { isLoading: isSending }] = useSendQuotationMutation()
  const [createRevision, { isLoading: isCreatingRev }] = useCreateRevisionMutation()
  const [markAccepted, { isLoading: isAccepting }] = useMarkAcceptedMutation()
  const [markLost, { isLoading: isLosing }] = useMarkLostMutation()
  const [convertToOrder, { isLoading: isConverting }] = useConvertToOrderMutation()

  const [isRevisionDrawerOpen, setIsRevisionDrawerOpen] = useState(false)
  const [actionDialog, setActionDialog] = useState<QuotationActionType | null>(null)

  // Trạng thái cho luồng chuyển đổi sang Đơn hàng
  const [isConvertModalOpen, setIsConvertModalOpen] = useState(false)
  const [convertAddress, setConvertAddress] = useState('')
  const [convertNote, setConvertNote] = useState('')
  const [creditIncreaseReason, setCreditIncreaseReason] = useState('')
  const [creditCheckResult, setCreditCheckResult] = useState<CreditCheckResult | null>(null)
  const [checkCredit, { isLoading: isCheckingCredit }] = useCheckCreditMutation()
  const [createdOrderModal, setCreatedOrderModal] = useState<{
    orderId: string
    orderCode: string
    isDraft?: boolean
  } | null>(null)

  const handleOpenConvertModal = async () => {
    if (!quotation) return
    setConvertAddress(quotation.deliveryAddress || '')
    setConvertNote(quotation.note || '')
    setCreditIncreaseReason(
      `Đề xuất cấp thêm hạn mức nợ cho đơn hàng dự án từ báo giá ${quotation.quotationCode}`
    )
    setCreditCheckResult(null)
    setIsConvertModalOpen(true)

    // Chỉ kiểm tra hạn mức công nợ khi báo giá thực sự bật điều khoản Công nợ (creditTermDays > 0 và số tiền nợ > 0)
    const debtContext = resolveQuotationDebtContext(quotation)

    if (quotation.customerId && debtContext.hasDebtTerms) {
      try {
        const res = await checkCredit({
          customerId: quotation.customerId,
          data: {
            newOrderAmount: debtContext.remainingDebtAmount,
            orderChannel: 'DIRECT_SALES',
          },
        }).unwrap()
        setCreditCheckResult(res)
      } catch (err: any) {
        console.warn('Không thể kiểm tra hạn mức công nợ:', err)
      }
    }
  }

  const handleConfirmConvertToOrder = async () => {
    if (!id || !quotationRaw) return
    const currentQuotation: QuotationResponse = (quotationRaw as any)?.data || quotationRaw
    const debtContext = resolveQuotationDebtContext(currentQuotation)
    const isCreditInsufficient = Boolean(
      debtContext.hasDebtTerms && creditCheckResult && !creditCheckResult.approved
    )

    if (isCreditInsufficient && !creditIncreaseReason.trim()) {
      toast.error('Vui lòng nhập lý do đề xuất duyệt hạn mức công nợ.')
      return
    }

    try {
      const res = await convertToOrder({
        id,
        body: {
          deliveryAddress: convertAddress.trim() || undefined,
          note: convertNote.trim() || undefined,
          requestCreditIncrease: isCreditInsufficient ? true : undefined,
          creditIncreaseReason: isCreditInsufficient ? creditIncreaseReason.trim() : undefined,
        },
      }).unwrap()

      const createdOrderCode = res?.data?.orderCode || res?.orderCode
      const createdOrderId = res?.data?.orderId || res?.orderId
      const createdOrderStatus = res?.data?.orderStatus || res?.orderStatus
      const isDraft = createdOrderStatus === 'DRAFT'

      setIsConvertModalOpen(false)
      if (isDraft) {
        toast.info(
          `Đơn hàng ${createdOrderCode || ''} đã tạo ở dạng Nháp (Chờ chủ duyệt hạn mức nợ)!`
        )
      } else {
        toast.success(`Chuyển đổi thành công đơn hàng ${createdOrderCode || ''}!`)
      }
      refetch()

      if (createdOrderId) {
        setCreatedOrderModal({
          orderId: createdOrderId,
          orderCode: createdOrderCode || 'SO-PROJ',
          isDraft,
        })
      }
    } catch (err: any) {
      toast.error(err?.data?.message || 'Không thể chuyển đổi báo giá thành đơn hàng.')
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[450px] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-aqs-accent motion-reduce:animate-none" />
        <p className="text-sm font-medium text-aqs-ink-muted">Đang tải thông tin chi tiết báo giá...</p>
      </div>
    )
  }

  if (isError || !quotationRaw) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-aqs-danger-soft text-aqs-danger">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h3 className="mb-1 text-base font-bold text-aqs-ink">Không tìm thấy báo giá yêu cầu</h3>
        <p className="mb-4 text-xs text-aqs-ink-muted">
          {(error as any)?.data?.message || 'Báo giá này không tồn tại hoặc bạn không có quyền truy cập.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('/app/quotations')}
          className="inline-flex h-10 items-center gap-1.5 rounded-control border border-aqs-border bg-aqs-surface px-4 text-sm font-medium text-aqs-ink transition-colors hover:bg-aqs-surface-subtle"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại danh sách báo giá</span>
        </button>
      </div>
    )
  }

  const quotation: QuotationResponse = (quotationRaw as any)?.data || quotationRaw
  const convertDebtContext = resolveQuotationDebtContext(quotation)
  const needsCreditApprovalInModal = Boolean(
    convertDebtContext.hasDebtTerms && creditCheckResult && !creditCheckResult.approved
  )
  const hasUnpaidDebtBlockInModal = Boolean(
    needsCreditApprovalInModal && (creditCheckResult?.outstandingBalance ?? 0) > 0
  )

  const formatMoney = (val?: number) => {
    if (val === undefined || isNaN(val)) return '0 đ'
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val)
  }

  // Check expired
  const isExpired = quotation.validUntil && new Date(quotation.validUntil) < new Date(new Date().setHours(0, 0, 0, 0))

  const handleConfirmAction = async (noteOrReason: string) => {
    if (!actionDialog || !id) return

    try {
      if (actionDialog === 'submit_approval') {
        await submitApproval({ id, body: { approvalNote: noteOrReason } }).unwrap()
        toast.success(`Đã trình phê duyệt báo giá ${quotation.quotationCode}!`)
      } else if (actionDialog === 'approve') {
        await approveQuotation({ id, body: { approvalNote: noteOrReason } }).unwrap()
        toast.success(`Đã phê duyệt báo giá ${quotation.quotationCode}!`)
      } else if (actionDialog === 'reject') {
        await rejectQuotation({ id, body: { rejectionReason: noteOrReason } }).unwrap()
        toast.success(`Đã từ chối báo giá ${quotation.quotationCode}!`)
      } else if (actionDialog === 'send') {
        await sendQuotation(id).unwrap()
        toast.success(`Đã phát hành báo giá ${quotation.quotationCode} gửi khách hàng!`)
      } else if (actionDialog === 'mark_accepted') {
        await markAccepted({ id, body: { signedFileUrl: noteOrReason } }).unwrap()
        toast.success(`Chúc mừng! Đã chốt đơn thành công cho báo giá ${quotation.quotationCode}!`)
      } else if (actionDialog === 'mark_lost') {
        await markLost({ id, body: { lostReason: noteOrReason } }).unwrap()
        toast.success(`Đã ghi nhận mất đơn cho ${quotation.quotationCode}!`)
      } else if (actionDialog === 'create_revision') {
        const rev = await createRevision(id).unwrap()
        toast.success(`Đã tạo bản sửa đổi mới rev.${rev.revisionNo} cho mã ${quotation.quotationCode}!`)
        navigate(`/app/quotations/${rev.quotationId}`)
      } else if (actionDialog === 'delete') {
        await deleteQuotation(id).unwrap()
        toast.success(`Đã xóa vĩnh viễn báo giá ${quotation.quotationCode}!`)
        navigate('/app/quotations')
      }
      setActionDialog(null)
      refetch()
    } catch (err: any) {
      toast.error(err?.data?.message || 'Có lỗi xảy ra khi thực hiện thao tác. Vui lòng thử lại!')
    }
  }

  const grandTotal = quotation.summary?.grandTotal ?? 0
  const hasAcceptedRevision = revisionHistory.some((rev: { status?: string }) => rev.status === 'ACCEPTED')
  const isLockedRevision =
    quotation.status === 'SUPERSEDED' || (hasAcceptedRevision && quotation.status !== 'ACCEPTED')
  const canEdit = !isLockedRevision && (quotation.status === 'DRAFT' || quotation.status === 'REJECTED')

  return (
    <div className="space-y-6 max-w-7xl mx-auto py-2 px-2 sm:px-4">
      {/* Top Bar Navigation & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/app/quotations')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Danh sách</span>
          </button>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Báo giá {quotation.quotationCode}
            </h1>
            <span className="px-2 py-0.5 text-xs font-bold rounded-md bg-slate-800 text-white">
              rev.{quotation.revisionNo}
            </span>
            <QuotationStatusBadge status={quotation.status} />
            {isExpired && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300">
                <AlertTriangle className="w-3 h-3" />
                Đã hết hạn
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Lịch sử phiên bản */}
          <button
            type="button"
            onClick={() => setIsRevisionDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
          >
            <GitCommit className="w-3.5 h-3.5 text-slate-500" />
            <span>Lịch sử đàm phán</span>
          </button>

          {/* In / Xuất PDF */}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>In / Xuất PDF</span>
          </button>

          {/* Sửa (chỉ khi DRAFT / REJECTED) */}
          {canEdit && (
            <button
              type="button"
              onClick={() => navigate(`/app/quotations/${quotation.quotationId}/edit`)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
            >
              <Edit className="w-3.5 h-3.5 text-slate-500" />
              <span>Chỉnh sửa</span>
            </button>
          )}

          {/* Trình duyệt chiết khấu (Chỉ hiện khi chiết khấu vượt khung > 10% hoặc đơn từng bị từ chối) */}
          {canEdit && (quotation.approval?.requiresApproval || quotation.status === 'REJECTED') && (
            <button
              type="button"
              onClick={() => setActionDialog('submit_approval')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition shadow-2xs"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Trình duyệt</span>
            </button>
          )}

          {/* Phê duyệt (Admin only) - Chỉ hiện khi đơn thực sự cần duyệt (> 10% chiết khấu) hoặc đang PENDING_APPROVAL */}
          {!isLockedRevision && (quotation.status === 'PENDING_APPROVAL' || (canEdit && quotation.approval?.requiresApproval === true)) && isAdmin && (
            <button
              type="button"
              onClick={() => setActionDialog('approve')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 transition shadow-2xs"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Phê duyệt</span>
            </button>
          )}

          {/* Từ chối (Admin only) */}
          {!isLockedRevision && quotation.status === 'PENDING_APPROVAL' && isAdmin && (
            <button
              type="button"
              onClick={() => setActionDialog('reject')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition shadow-2xs"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Từ chối</span>
            </button>
          )}

          {/* Phát hành gửi khách: Chỉ cho phép gửi khi đã DUYỆT (APPROVED), hoặc khi DRAFT mà chiết khấu <= 10% */}
          {!isLockedRevision && (quotation.status === 'APPROVED' || (canEdit && quotation.approval?.requiresApproval === false)) && (
            <button
              type="button"
              onClick={() => setActionDialog('send')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition shadow-2xs"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Phát hành gửi khách</span>
            </button>
          )}

          {/* Tạo phiên bản đàm phán (Revision): bắt buộc bản hiện tại đã Mất dự án (LOST) và mã báo giá chưa chốt đơn */}
          {!isLockedRevision && quotation.status === 'LOST' && (
            <button
              type="button"
              onClick={() => setActionDialog('create_revision')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
            >
              <GitCommit className="w-3.5 h-3.5 text-slate-500" />
              <span>Tạo Revision</span>
            </button>
          )}

          {/* Chốt đơn */}
          {!isLockedRevision && (quotation.status === 'SENT' || quotation.status === 'APPROVED') && (
            <button
              type="button"
              onClick={() => setActionDialog('mark_accepted')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition shadow-2xs"
            >
              <FileCheck className="w-3.5 h-3.5" />
              <span>Chốt đơn</span>
            </button>
          )}

          {/* Mất đơn */}
          {!isLockedRevision && (quotation.status === 'SENT' || quotation.status === 'APPROVED') && (
            <button
              type="button"
              onClick={() => setActionDialog('mark_lost')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition shadow-2xs"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span>Mất dự án</span>
            </button>
          )}

          {/* Đã chuyển thành đơn hàng -> Link click được mở thẳng sang Đơn hàng */}
          {quotation.orderId && (
            <Link
              to={`/app/orders/${quotation.orderId}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-100 hover:border-emerald-400 transition shadow-2xs group"
              title="Nhấn để xem chi tiết đơn hàng này"
            >
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
              <span>Đã tạo đơn: {quotation.orderCode || 'SO-...'}</span>
              <ExternalLink className="w-3.5 h-3.5 text-emerald-600 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          )}

          {/* Nút Chuyển thành Đơn hàng (Convert Quotation to Project Order) */}
          {!isLockedRevision && !quotation.orderId && (quotation.status === 'ACCEPTED' || quotation.status === 'APPROVED') && (
            <button
              type="button"
              onClick={handleOpenConvertModal}
              disabled={isConverting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-800 text-white text-xs font-bold hover:bg-sky-900 transition shadow-2xs disabled:opacity-50"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>{isConverting ? 'Đang tạo đơn...' : 'Chuyển thành Đơn hàng'}</span>
            </button>
          )}

          {/* Xóa nháp Rev 1 */}
          {!isLockedRevision && quotation.status === 'DRAFT' && quotation.revisionNo === 1 && (
            <button
              type="button"
              onClick={() => setActionDialog('delete')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition shadow-2xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area - Printable Document Layout */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-8 print:border-none print:shadow-none print:p-0">
        {/* Document Header (for Print and Display) */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black text-sky-800 tracking-tight">AQUASUITE</span>
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">IMS PROJECT SALES</span>
            </div>
            <p className="text-xs text-slate-500">Hệ thống phân phối vật tư & giải pháp xử lý nước công trình</p>
          </div>
          <div className="text-right space-y-1">
            <div className="text-xs text-slate-400 uppercase font-semibold">Mã chứng từ</div>
            <div className="text-lg font-mono font-bold text-slate-900">{quotation.quotationCode}</div>
            <div className="text-xs text-slate-500">Phiên bản: rev.{quotation.revisionNo}</div>
          </div>
        </div>

        {/* Project & Partner Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50/70 p-5 rounded-xl border border-slate-200/80">
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Building className="w-4 h-4 text-slate-500" />
              <span>Thông tin Khách hàng & Công trình</span>
            </h3>
            <div className="space-y-1.5 text-sm">
              <div className="font-bold text-slate-900 text-base">{quotation.projectName}</div>
              <div className="text-slate-700 font-medium">
                Đối tác: {quotation.customerName && quotation.customerName !== 'Walk-in Retail Customer'
                  ? quotation.customerName
                  : 'Khách lẻ tại quầy'}
              </div>
              {quotation.deliveryAddress && (
                <div className="text-xs text-slate-500 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>{quotation.deliveryAddress}</span>
                </div>
              )}
              {quotation.sentToEmail && (
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>{quotation.sentToEmail}</span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-500" />
              <span>Hiệu lực & Cam kết Giao hàng</span>
            </h3>
            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">Ngày lập báo giá:</span>
                <span className="font-semibold text-slate-900">{quotation.quotationDate}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">Hạn cam kết giá:</span>
                <span className={`font-semibold ${isExpired ? 'text-rose-600' : 'text-slate-900'}`}>
                  {quotation.validUntil || 'Không xác định'}
                  {isExpired && ' (Hết hạn)'}
                </span>
              </div>
              {quotation.deliverySchedule && (
                <div className="pt-1">
                  <span className="text-slate-500 block mb-0.5">Tiến độ giao hàng:</span>
                  <span className="font-medium text-slate-800 italic bg-white p-2 rounded border border-slate-200 block">
                    {quotation.deliverySchedule}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Product Items Table */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-sky-700" />
              <span>Danh mục Vật tư & Thiết bị</span>
            </h3>
            <span className="text-xs text-slate-500">Tổng cộng: {quotation.items?.length ?? 0} hạng mục</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200">
                  <th className="py-3 px-3 w-12 text-center">#</th>
                  <th className="py-3 px-3">Mã SKU / Tên Vật Tư</th>
                  <th className="py-3 px-3 text-center w-16">ĐVT</th>
                  <th className="py-3 px-3 text-right w-20">SL</th>
                  <th className="py-3 px-3 text-right w-28">Đơn Giá</th>
                  <th className="py-3 px-3 text-right w-20">CK (%)</th>
                  <th className="py-3 px-3 text-right w-28">Giảm Trừ</th>
                  <th className="py-3 px-3 text-right w-32">Thành Tiền</th>
                  <th className="py-3 px-3 w-40 text-center">Tình Trạng Kho</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {quotation.items?.map((item, index) => {
                  const hasBackorder = item.backorderQty !== undefined && item.backorderQty > 0

                  return (
                    <tr key={item.quotationItemId} className="hover:bg-slate-50/70 transition">
                      <td className="py-3 px-3 text-center text-slate-400 font-medium">{index + 1}</td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{item.sku}</div>
                        <div className="text-2xs text-slate-500">{item.variantName || '---'}</div>
                      </td>
                      <td className="py-3 px-3 text-center font-medium">{item.unit}</td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                        {formatMoney(item.unitPrice)}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-semibold text-amber-700">
                        {item.discountRate > 0 ? `${item.discountRate}%` : '---'}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-500">
                        {item.discountAmount > 0 ? formatMoney(item.discountAmount) : '0 đ'}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-900 tabular-nums">
                        {formatMoney(item.lineTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {hasBackorder ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-amber-50 text-amber-900 border border-amber-200/90 whitespace-nowrap shadow-2xs">
                            <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                            <span>Thiếu {item.backorderQty} ({item.leadTimeDays ?? 7}n)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200/90 whitespace-nowrap shadow-2xs">
                            <CheckCircle className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span>Sẵn sàng giao</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Điều khoản thanh toán & Công nợ (Tách bạch Đặt cọc, Công nợ, Theo đợt) */}
        {(quotation.depositPercent || quotation.creditTermDays || (quotation.milestones && quotation.milestones.length > 0)) && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-sky-700" />
              <span>Điều khoản Thanh toán & Công nợ</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Thẻ Đặt cọc */}
              {quotation.depositPercent != null && quotation.depositPercent > 0 && (
                <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                      <span>💰</span> ĐIỀU KHOẢN ĐẶT CỌC
                    </span>
                    <span className="text-xs font-black text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded">
                      {quotation.depositPercent}% đơn hàng
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-700">
                    Số tiền đặt cọc: <span className="font-bold text-slate-900 text-sm">{formatMoney(quotation.depositAmount || (grandTotal * quotation.depositPercent) / 100)}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 italic">Thanh toán ngay khi xác nhận đơn hàng để chuẩn bị và giữ hàng.</p>
                </div>
              )}

              {/* Thẻ Công nợ */}
              {quotation.creditTermDays != null && quotation.creditTermDays > 0 && (
                <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/40 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                      <span>📑</span> ĐIỀU KHOẢN CÔNG NỢ
                    </span>
                    <span className="text-xs font-black text-blue-900 bg-blue-200/80 px-2 py-0.5 rounded">
                      Hạn {quotation.creditTermDays} ngày
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-700">
                    Số tiền công nợ còn lại: <span className="font-bold text-blue-900 text-sm">
                      {formatMoney(
                        quotation.remainingDebtAmount ||
                        Math.max(0, grandTotal - (quotation.depositAmount || (quotation.depositPercent ? (grandTotal * quotation.depositPercent) / 100 : 0)))
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Thời hạn thanh toán: Trong vòng <strong>{quotation.creditTermDays} ngày</strong> tính từ ngày nhận hàng.
                  </p>
                </div>
              )}
            </div>

            {/* Tiến độ theo đợt */}
            {quotation.milestones && quotation.milestones.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1">
                  <span>📅</span> Tiến độ thanh toán theo đợt ({quotation.milestones.length} đợt)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {quotation.milestones.map((m, idx) => {
                    const milestoneAmount = (grandTotal * m.percent) / 100
                    return (
                      <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900">
                            Đợt {idx + 1}: {m.stageName}
                          </span>
                          <span className="text-xs font-black text-sky-800 bg-sky-100 px-2 py-0.5 rounded">
                            {m.percent}%
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-600">
                          Tương đương: <span className="font-bold text-slate-900">{formatMoney(milestoneAmount)}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Financial Summary & Note Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {/* Terms & Notes */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Điều khoản thương mại & Ghi chú
            </h3>
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 text-xs text-slate-600 leading-relaxed min-h-[140px]">
              {quotation.note ? (
                quotation.note
              ) : (
                <ul className="list-disc list-inside space-y-1 text-slate-500">
                  <li>Báo giá đã bao gồm các mức thuế và phụ phí niêm yết theo quy định.</li>
                  <li>Giá trị báo giá có hiệu lực cam kết theo thời hạn ghi trên chứng từ.</li>
                  <li>Phương thức thanh toán theo thỏa thuận hoặc các đợt ghi rõ trong hợp đồng.</li>
                </ul>
              )}
            </div>
          </div>

          {/* Totals Panel */}
          <div className="space-y-2 bg-slate-50/80 p-5 rounded-xl border border-slate-200">
            <div className="flex justify-between text-xs text-slate-600 py-1">
              <span>Tổng giá niêm yết:</span>
              <span className="font-semibold tabular-nums text-slate-800">
                {formatMoney(quotation.summary?.listPriceTotal)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-600 py-1">
              <span>Tổng chiết khấu dự án:</span>
              <span className="font-semibold tabular-nums text-rose-600">
                -{formatMoney(quotation.summary?.totalDiscount)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-600 py-1 border-t border-slate-200/60 pt-2">
              <span>Doanh thu thuần (Net):</span>
              <span className="font-semibold tabular-nums text-slate-800">
                {formatMoney(quotation.summary?.netAmount)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-600 py-1">
              <span>Thuế VAT ({quotation.summary?.vatRate ?? 0}%):</span>
              <span className="font-semibold tabular-nums text-slate-800">
                +{formatMoney(quotation.summary?.vatAmount)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-600 py-1">
              <span>Cước vận chuyển:</span>
              <span className="font-semibold tabular-nums text-slate-800">
                +{formatMoney(quotation.summary?.shippingFee)}
              </span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-slate-900 border-t-2 border-slate-300 pt-3">
              <span>TỔNG THANH TOÁN:</span>
              <span className="text-sky-800 text-lg tabular-nums">
                {formatMoney(quotation.summary?.grandTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* OWNER DATA SECRET WIDGET (ONLY FOR ADMIN/STORE OWNER) */}
        {isAdmin && quotation.ownerData && (
          <div className="p-5 rounded-xl border border-purple-200 bg-purple-50/40 space-y-3 print:hidden">
            <div className="flex items-center gap-2 text-purple-900 font-bold text-sm">
              <TrendingUp className="w-4 h-4 text-purple-700" />
              <span>Chỉ số Biên Lợi Nhuận Quản Trị (Bảo Mật Nội Bộ)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-white rounded-lg border border-purple-100 shadow-2xs">
                <div className="text-slate-500 text-2xs uppercase font-semibold">Tổng Giá Vốn</div>
                <div className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatMoney(
                    quotation.ownerData.totalCost ??
                    (quotation.ownerData.grossProfit != null && quotation.summary?.netAmount != null
                      ? Math.max(0, quotation.summary.netAmount - quotation.ownerData.grossProfit)
                      : 0)
                  )}
                </div>
              </div>
              <div className="p-3 bg-white rounded-lg border border-purple-100 shadow-2xs">
                <div className="text-slate-500 text-2xs uppercase font-semibold">Lợi Nhuận Gộp</div>
                <div className="text-sm font-bold text-emerald-600 tabular-nums">
                  {formatMoney(quotation.ownerData.grossProfit)}
                </div>
              </div>
              <div className="p-3 bg-white rounded-lg border border-purple-100 shadow-2xs">
                <div className="text-slate-500 text-2xs uppercase font-semibold">Tỷ Lệ Lãi Gộp</div>
                <div className="text-sm font-black text-purple-700 tabular-nums">
                  {quotation.ownerData.marginPercent ?? 0}%
                </div>
              </div>
              <div className="p-3 bg-white rounded-lg border border-purple-100 shadow-2xs">
                <div className="text-slate-500 text-2xs uppercase font-semibold">Margin Khi Duyệt</div>
                <div className="text-sm font-black text-slate-800 tabular-nums">
                  {quotation.ownerData.marginPercentAtApproval !== undefined
                    ? `${quotation.ownerData.marginPercentAtApproval}%`
                    : 'Chưa duyệt'}
                </div>
              </div>
            </div>
            {quotation.ownerData.approvalNote && (
              <div className="text-xs text-purple-900 bg-white/80 p-2.5 rounded border border-purple-100">
                <span className="font-bold">Ghi chú duyệt của Sếp:</span> {quotation.ownerData.approvalNote}
              </div>
            )}
          </div>
        )}

        {/* Signature Box (For Print View) */}
        <div className="hidden print:grid grid-cols-2 gap-12 pt-16 text-center text-xs">
          <div className="space-y-16">
            <div className="font-bold uppercase tracking-wider text-slate-800">ĐẠI DIỆN KHÁCH HÀNG / NHÀ THẦU</div>
            <div className="text-slate-400 italic">(Ký, ghi rõ họ tên và đóng dấu)</div>
          </div>
          <div className="space-y-16">
            <div className="font-bold uppercase tracking-wider text-slate-800">ĐẠI DIỆN AQUASUITE VIỆT NAM</div>
            <div className="text-slate-400 italic">(Ký, ghi rõ họ tên và đóng dấu)</div>
          </div>
        </div>
      </div>

      {/* Revision History Drawer */}
      <QuotationRevisionHistoryDrawer
        quotationCode={quotation.quotationCode}
        currentRevisionNo={quotation.revisionNo}
        isOpen={isRevisionDrawerOpen}
        onClose={() => setIsRevisionDrawerOpen(false)}
        onSelectRevision={(selectedId) => {
          setIsRevisionDrawerOpen(false)
          if (selectedId !== id) {
            navigate(`/app/quotations/${selectedId}`)
          }
        }}
      />

      {/* Action Dialog (Approve, Reject, Submit, Send, Mark Accepted, Mark Lost, Delete) */}
      {actionDialog && (
        <QuotationActionDialog
          type={actionDialog}
          quotationCode={quotation.quotationCode}
          onClose={() => setActionDialog(null)}
          onSubmit={handleConfirmAction}
          submitting={
            isDeleting ||
            isSubmittingApproval ||
            isApproving ||
            isRejecting ||
            isSending ||
            isCreatingRev ||
            isAccepting ||
            isLosing
          }
        />
      )}

      {/* Modal Xác nhận Chuyển đổi Báo giá sang Đơn hàng dự án */}
      {isConvertModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center gap-3 shrink-0">
              <div className="w-9 h-9 rounded-lg bg-sky-100 flex items-center justify-center text-sky-700 shrink-0">
                <ShoppingCart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Chuyển Báo Giá Thành Đơn Hàng Dự Án</h3>
                <p className="text-[11px] text-slate-500">
                  Khởi tạo đơn hàng từ báo giá <strong className="text-slate-700">{quotation.quotationCode}</strong> (rev.{quotation.revisionNo})
                </p>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 text-xs overflow-y-auto">
              {/* Tóm tắt thông tin */}
              <div className="bg-slate-50 rounded-lg p-3.5 border border-slate-200 grid grid-cols-2 gap-2.5">
                <div>
                  <span className="text-[11px] text-slate-500 block">Khách hàng:</span>
                  <span className="font-semibold text-slate-800">{quotation.customerName || 'Khách hàng dự án'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Dự án:</span>
                  <span className="font-semibold text-slate-800">{quotation.projectName || '-'}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Tổng thanh toán:</span>
                  <span className="font-bold text-sky-800 text-sm">{formatMoney(convertDebtContext.totalAmount)}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block">Thỏa thuận cọc & nợ:</span>
                  <span className="font-medium text-slate-800">
                    Cọc {quotation.depositPercent || 0}% | Nợ {quotation.creditTermDays || 0} ngày
                  </span>
                </div>
              </div>

              {/* Phần kiểm tra công nợ khách hàng (chỉ hiện khi báo giá có điều khoản Công nợ) */}
              {convertDebtContext.hasDebtTerms && isCheckingCredit && (
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center gap-2.5 text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin text-sky-600 shrink-0" />
                  <span>Đang kiểm tra hồ sơ hạn mức công nợ của khách hàng...</span>
                </div>
              )}

              {convertDebtContext.hasDebtTerms && !isCheckingCredit && creditCheckResult && (
                creditCheckResult.approved ? (
                  <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-emerald-800 space-y-1">
                    <div className="flex items-center gap-2 font-bold text-xs text-emerald-800">
                      <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Hạn mức công nợ hợp lệ</span>
                    </div>
                    <p className="text-[11px] text-emerald-700 leading-relaxed">
                      Khách hàng đủ điều kiện ghi nợ cho đơn hàng này. Hạn mức khả dụng hiện tại: <strong>{formatMoney(creditCheckResult.availableCredit)}</strong> (Hạn mức cấp: {formatMoney(creditCheckResult.creditLimit)}).
                    </p>
                  </div>
                ) : hasUnpaidDebtBlockInModal ? (
                  <div className="p-3.5 bg-rose-50 rounded-lg border border-rose-300 text-rose-900 space-y-2.5">
                    <div className="flex items-center gap-2 font-bold text-xs text-rose-900">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>Không đủ hạn mức công nợ — Không hỗ trợ duyệt vượt hạn mức</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-white/80 p-2.5 rounded border border-rose-200">
                      <div>
                        <span className="text-slate-500">Hạn mức được cấp:</span>{' '}
                        <strong className="text-slate-800">{formatMoney(creditCheckResult.creditLimit)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Dư nợ hiện tại:</span>{' '}
                        <strong className="text-rose-700">{formatMoney(creditCheckResult.outstandingBalance)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Khả dụng còn lại:</span>{' '}
                        <strong className="text-slate-600">{formatMoney(creditCheckResult.availableCredit)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Tiền nợ đơn này:</span>{' '}
                        <strong className="text-rose-800">{formatMoney(convertDebtContext.remainingDebtAmount)}</strong>
                      </div>
                    </div>

                    <p className="text-[11px] text-rose-800 leading-relaxed">
                      Khách hàng đang còn dư nợ chưa thanh toán. Hệ thống không cho phép duyệt vượt hạn mức hoặc tăng hạn mức khi còn nợ — vui lòng thanh toán hết công nợ hiện tại để hồi hạn mức trước khi ghi nợ tiếp hoặc cập nhật lại hạn mức.
                    </p>
                  </div>
                ) : (
                  <div className="p-3.5 bg-amber-50 rounded-lg border border-amber-300 text-amber-900 space-y-2.5">
                    <div className="flex items-center gap-2 font-bold text-xs text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Hạn mức công nợ hiện tại không đủ ({creditCheckResult.debtStatus || 'Chưa đủ điều kiện'})</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] bg-white/80 p-2.5 rounded border border-amber-200">
                      <div>
                        <span className="text-slate-500">Hạn mức được cấp:</span>{' '}
                        <strong className="text-slate-800">{formatMoney(creditCheckResult.creditLimit)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Dư nợ hiện tại:</span>{' '}
                        <strong className="text-rose-700">{formatMoney(creditCheckResult.outstandingBalance)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Khả dụng còn lại:</span>{' '}
                        <strong className={creditCheckResult.availableCredit > 0 ? 'text-emerald-700' : 'text-slate-600'}>
                          {formatMoney(creditCheckResult.availableCredit)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Tiền nợ đơn này:</span>{' '}
                        <strong className="text-amber-800">
                          {formatMoney(convertDebtContext.remainingDebtAmount)}
                        </strong>
                      </div>
                    </div>

                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      Đơn hàng sẽ được tạo ở trạng thái <strong className="text-amber-900">Nháp (Chờ duyệt nợ)</strong> và hệ thống sẽ gửi phiếu yêu cầu cấp hạn mức nợ tới <strong>Chủ cửa hàng</strong>. Khi Chủ cửa hàng phê duyệt, đơn hàng sẽ tự động chuyển sang <strong>Đang xử lý</strong>.
                    </p>

                    <div>
                      <label className="block text-[11px] font-bold text-amber-950 mb-1">
                        Lý do đề xuất duyệt hạn mức công nợ <span className="text-rose-600">*</span>
                      </label>
                      <textarea
                        rows={2}
                        value={creditIncreaseReason}
                        onChange={(e) => setCreditIncreaseReason(e.target.value)}
                        placeholder="Nhập lý do gửi Chủ cửa hàng phê duyệt (uy tín khách, tiến độ thanh toán...)"
                        className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-xs focus:ring-1 focus:ring-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )
              )}

              {/* Form tùy chỉnh thông tin giao hàng */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Địa chỉ giao hàng thực tế
                  </label>
                  <input
                    type="text"
                    value={convertAddress}
                    onChange={(e) => setConvertAddress(e.target.value)}
                    placeholder="Nhập địa chỉ giao hàng đến công trình..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Ghi chú đơn hàng bổ sung
                  </label>
                  <textarea
                    rows={2}
                    value={convertNote}
                    onChange={(e) => setConvertNote(e.target.value)}
                    placeholder="Ghi chú điều khoản, yêu cầu đóng gói, giao hàng..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:ring-1 focus:ring-sky-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setIsConvertModalOpen(false)}
                disabled={isConverting}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold transition cursor-pointer"
              >
                Hủy bỏ
              </button>
              {hasUnpaidDebtBlockInModal ? (
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-rose-200 text-rose-800 font-bold cursor-not-allowed"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Cần thanh toán dư nợ để hồi hạn mức</span>
                </button>
              ) : needsCreditApprovalInModal ? (
                <button
                  type="button"
                  onClick={handleConfirmConvertToOrder}
                  disabled={isConverting || !creditIncreaseReason.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold transition shadow-2xs disabled:opacity-50 cursor-pointer"
                >
                  {isConverting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang xử lý...</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      <span>Tạo Đơn Nháp & Gửi Duyệt Nợ</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmConvertToOrder}
                  disabled={isConverting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-800 hover:bg-sky-900 text-white font-bold transition shadow-2xs disabled:opacity-50 cursor-pointer"
                >
                  {isConverting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang tạo đơn...</span>
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>Xác nhận tạo Đơn hàng</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Thông báo Chuyển đổi thành công có nút Xem Đơn hàng ngay */}
      {createdOrderModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md p-6 text-center space-y-4 animate-in fade-in zoom-in-95 duration-150">
            {createdOrderModal.isDraft ? (
              <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 mx-auto">
                <Clock className="w-7 h-7" />
              </div>
            ) : (
              <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 mx-auto">
                <CheckCircle className="w-7 h-7" />
              </div>
            )}

            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                {createdOrderModal.isDraft
                  ? 'Đã Khởi Tạo Đơn Hàng Nháp!'
                  : 'Tạo Đơn Hàng Thành Công!'}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {createdOrderModal.isDraft ? (
                  <>
                    Đơn hàng{' '}
                    <strong className="font-mono text-amber-800">
                      {createdOrderModal.orderCode}
                    </strong>{' '}
                    đã được tạo ở trạng thái <strong>Nháp (Chờ duyệt nợ)</strong>. Hệ thống đã tự động gửi yêu cầu cấp thêm hạn mức tới <strong>Chủ cửa hàng</strong> để phê duyệt.
                  </>
                ) : (
                  <>
                    Đơn hàng{' '}
                    <strong className="font-mono text-emerald-700">
                      {createdOrderModal.orderCode}
                    </strong>{' '}
                    đã được khởi tạo thành công ở trạng thái <strong>Đang xử lý</strong> và liên kết trực tiếp với báo giá.
                  </>
                )}
              </p>
            </div>

            <div className="pt-2 flex items-center justify-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => setCreatedOrderModal(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold transition cursor-pointer"
              >
                Ở lại xem Báo giá
              </button>
              <button
                type="button"
                onClick={() => navigate(`/app/orders/${createdOrderModal.orderId}`)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white font-bold transition shadow-2xs cursor-pointer ${createdOrderModal.isDraft
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-sky-800 hover:bg-sky-900'
                  }`}
              >
                <span>Xem Đơn hàng ngay</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

