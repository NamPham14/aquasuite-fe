import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ExternalLink,
  FileCheck2,
  FileWarning,
  History,
  Link2,
  Lock,
  Mail,
  Printer,
  RefreshCw,
  Send,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../../features/iam/hooks/useAuth'
import {
  AccountingDocumentViewButton,
  AccountingFileUploadField,
} from '../../features/finance/components/AccountingFileUploadField'
import {
  useAdjustOrReplaceElectronicInvoiceMutation,
  useGetElectronicInvoiceHistoryQuery,
  useGetSalesInvoicesQuery,
  useGetSalesInvoiceStatsQuery,
  useIssueElectronicInvoiceMutation,
  useLazyGetOrderInvoicesQuery,
  useLazyGetSalesOrderByIdQuery,
  useLinkElectronicInvoiceMutation,
  useSendElectronicInvoiceEmailMutation,
  useSubmitNotice04SsMutation,
} from '../../features/sales/api/salesOrderApi'
import {
  SalesInvoicePrintModal,
  type StoreInvoicePrintData,
} from '../../features/sales/components/SalesInvoicePrintModal'
import type {
  EInvoiceActionType,
  EInvoiceAdapterProvider,
  SalesInvoiceListItemResponse,
  TaxAuthorityNoticeStatus,
} from '../../features/sales/types/salesOrder.types'
import { normalizeApiError } from '../../shared/api/apiError'
import { formatDateTime, formatVnd } from '../../shared/lib/money'
import { CodeChip, Notice, StatusBadge, type StatusTone } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { EmptyState, ErrorState } from '../../shared/ui/FeedbackStates'
import {
  ManagementDialog,
  ManagementForm,
  ManagementFormField,
  managementFieldClass,
} from '../../shared/ui/ManagementDialog'
import {
  ManagementFilterBar,
  ManagementFilterCard,
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
  ManagementSearch,
  ManagementSelect,
  ManagementStatCard,
} from '../../shared/ui/ManagementPage'
import {
  ManagementPagination,
  ManagementTable,
  ManagementTableSkeleton,
  type ManagementTableColumn,
} from '../../shared/ui/ManagementTable'

const PROVIDER_PRESETS = ['MISA', 'VIETTEL', 'VNPT', 'BKAV'] as const
const ADAPTER_PROVIDERS: readonly { value: EInvoiceAdapterProvider; label: string }[] = [
  { value: 'MISA_MEINVOICE', label: 'MISA meInvoice' },
  { value: 'VIETTEL_SINVOICE', label: 'Viettel S-Invoice' },
  { value: 'VNPT_INVOICE', label: 'VNPT Invoice' },
  { value: 'MANUAL_SANDBOX', label: 'Sandbox / Mô phỏng nội bộ' },
]
const PAGE_SIZE = 15
const HIDE_EINVOICE_ISSUE_ACTION = true

type ActiveInvoiceModal =
  | { type: 'link'; invoice: SalesInvoiceListItemResponse }
  | { type: 'view'; invoice: SalesInvoiceListItemResponse }
  | { type: 'issue'; invoice: SalesInvoiceListItemResponse; idempotencyKey: string }
  | { type: 'email'; invoice: SalesInvoiceListItemResponse }
  | { type: 'compliance'; invoice: SalesInvoiceListItemResponse; idempotencyKey: string }
  | { type: 'history'; invoice: SalesInvoiceListItemResponse }

type ComplianceMode = 'NOTICE_04_SS' | 'ADJUST_OR_REPLACE'

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16)
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function toIsoDateInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function formatVnShortDate(isoTimestamp?: string | null): string {
  const parsed = isoTimestamp ? new Date(isoTimestamp) : new Date()
  if (Number.isNaN(parsed.getTime())) return toIsoDateInputValue(new Date())
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(parsed.getDate())}/${pad(parsed.getMonth() + 1)}/${parsed.getFullYear()}`
}

function invoiceStatusMeta(status: string): { label: string; tone: StatusTone } {
  const upper = status?.toUpperCase()
  if (upper === 'ISSUED') return { label: 'Đã phát hành', tone: 'accent' }
  if (upper === 'DISPATCHED') return { label: 'Đã xuất giao', tone: 'positive' }
  if (upper === 'DRAFT') return { label: 'Bản nháp', tone: 'neutral' }
  if (upper === 'CANCELLED') return { label: 'Đã hủy', tone: 'danger' }
  return { label: status || '—', tone: 'neutral' }
}

function invoiceTypeLabel(type: string): string {
  const upper = type?.toUpperCase()
  if (upper === 'STORE') return 'Tại quầy / Bán lẻ'
  if (upper === 'PROJECT') return 'Đơn công trình'
  if (upper === 'ADJUSTMENT') return 'Hóa đơn Điều chỉnh'
  if (upper === 'REPLACEMENT') return 'Hóa đơn Thay thế'
  if (upper === 'INTERNAL_REPLACEMENT') return 'Hóa đơn cửa hàng thay thế nội bộ'
  return type || '—'
}

function noticeActionLabel(action: EInvoiceActionType | string): { label: string; tone: StatusTone } {
  if (action === 'NOTICE_04_SS') return { label: 'Mẫu 04/SS-HĐĐT', tone: 'accent' }
  if (action === 'ADJUSTMENT') return { label: 'HĐ Điều chỉnh', tone: 'warning' }
  if (action === 'REPLACEMENT') return { label: 'HĐ Thay thế', tone: 'danger' }
  return { label: action || '—', tone: 'neutral' }
}

function taxStatusMeta(status: TaxAuthorityNoticeStatus | string): { label: string; tone: StatusTone } {
  if (status === 'ACCEPTED') return { label: 'CQT chấp nhận', tone: 'positive' }
  if (status === 'SUBMITTED') return { label: 'Đã gửi CQT', tone: 'accent' }
  if (status === 'REJECTED') return { label: 'CQT từ chối', tone: 'danger' }
  return { label: 'Bản nháp', tone: 'neutral' }
}

function logActionLabel(actionName: string): string {
  if (actionName === 'ISSUE_EINVOICE') return 'Phát hành HĐĐT'
  if (actionName === 'SEND_EMAIL') return 'Gửi Email HĐĐT'
  if (actionName === 'NOTICE_04_SS') return 'Gửi Mẫu 04/SS-HĐĐT'
  if (actionName === 'ADJUSTMENT') return 'Lập HĐ Điều chỉnh'
  if (actionName === 'REPLACEMENT') return 'Lập HĐ Thay thế'
  return actionName || '—'
}

export function SalesInvoicesPage() {
  const { user } = useAuth()
  const filterHeadingId = useId()
  const tableHeadingId = useId()

  const roles = useMemo(
    () => (user?.roles ?? []).map((r) => r.replace(/^ROLE_/, '').toUpperCase()),
    [user?.roles],
  )
  const isAccountant = roles.includes('ACCOUNTANT')
  const isOwner = roles.includes('SHOP_OWNER')
  const canView = isAccountant || isOwner

  const [keywordInput, setKeywordInput] = useState('')
  const [debouncedKeyword, setDebouncedKeyword] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [eInvoiceFilter, setEInvoiceFilter] = useState('ALL')
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState('ALL')
  const [page, setPage] = useState(0)

  const [activeModal, setActiveModal] = useState<ActiveInvoiceModal | null>(null)
  const [printInvoiceData, setPrintInvoiceData] = useState<StoreInvoicePrintData | null>(null)
  const [loadingPrintInvoiceId, setLoadingPrintInvoiceId] = useState<string | null>(null)
  const [triggerOrderInvoices] = useLazyGetOrderInvoicesQuery()
  const [triggerOrderDetail] = useLazyGetSalesOrderByIdQuery()

  // Manual link form state
  const [providerCode, setProviderCode] = useState('MISA')
  const [providerInvoiceId, setProviderInvoiceId] = useState('')
  const [invoiceSymbol, setInvoiceSymbol] = useState('')
  const [signedAtLocal, setSignedAtLocal] = useState(() => toLocalDateTimeInputValue(new Date()))
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)

  // UC-28 Adapter Issue form state
  const [adapterProvider, setAdapterProvider] = useState<EInvoiceAdapterProvider>('MISA_MEINVOICE')
  const [adapterSymbol, setAdapterSymbol] = useState('1C26TAA')
  const [useExternalApi, setUseExternalApi] = useState(false)

  // UC-28 Email form state
  const [recipientEmail, setRecipientEmail] = useState('')
  const [customEmailMessage, setCustomEmailMessage] = useState('')

  // UC-28 Compliance (04/SS-HĐĐT & Adjust/Replace) form state
  const [complianceMode, setComplianceMode] = useState<ComplianceMode>('NOTICE_04_SS')
  const [correctedBuyerName, setCorrectedBuyerName] = useState('')
  const [correctedBuyerAddress, setCorrectedBuyerAddress] = useState('')
  const [errorReason, setErrorReason] = useState('')
  const [adjustActionType, setAdjustActionType] = useState<'ADJUSTMENT' | 'REPLACEMENT'>('ADJUSTMENT')
  const [agreementDocNo, setAgreementDocNo] = useState('')
  const [agreementDate, setAgreementDate] = useState(() => toIsoDateInputValue(new Date()))
  const [agreementFileUrl, setAgreementFileUrl] = useState('')
  const [adjustInvoiceSymbol, setAdjustInvoiceSymbol] = useState('')
  const [adjustedSubtotal, setAdjustedSubtotal] = useState('')
  const [adjustedDiscount, setAdjustedDiscount] = useState('')
  const [adjustedTax, setAdjustedTax] = useState('')
  const [adjustedTotal, setAdjustedTotal] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedKeyword(keywordInput.trim())
      setPage(0)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [keywordInput])

  const statsQuery = useGetSalesInvoiceStatsQuery(undefined, { skip: !canView })
  const listQuery = useGetSalesInvoicesQuery(
    {
      keyword: debouncedKeyword || undefined,
      status: statusFilter,
      eInvoiceStatus: eInvoiceFilter,
      invoiceType: invoiceTypeFilter,
      page,
      size: PAGE_SIZE,
      sortBy: 'createdAt',
      direction: 'DESC',
    },
    { skip: !canView },
  )

  const historyInvoiceId = activeModal?.type === 'history' ? activeModal.invoice.invoiceId : ''
  const historyQuery = useGetElectronicInvoiceHistoryQuery(historyInvoiceId, {
    skip: !canView || activeModal?.type !== 'history',
  })

  const [linkElectronicInvoice, { isLoading: isLinking }] = useLinkElectronicInvoiceMutation()
  const [issueElectronicInvoice, { isLoading: isIssuingAdapter }] = useIssueElectronicInvoiceMutation()
  const [sendElectronicInvoiceEmail, { isLoading: isSendingEmail }] = useSendElectronicInvoiceEmailMutation()
  const [submitNotice04Ss, { isLoading: isSubmitting04Ss }] = useSubmitNotice04SsMutation()
  const [adjustOrReplaceInvoice, { isLoading: isAdjusting }] = useAdjustOrReplaceElectronicInvoiceMutation()

  const anyMutating = isLinking || isIssuingAdapter || isSendingEmail || isSubmitting04Ss || isAdjusting

  const resetModalErrors = () => {
    setFormErrors({})
    setSubmitError(null)
  }

  const closeActiveModal = () => {
    if (anyMutating) return
    setActiveModal(null)
    resetModalErrors()
  }

  const openLinkModal = (invoice: SalesInvoiceListItemResponse) => {
    setProviderCode(invoice.providerCode || 'MISA')
    setProviderInvoiceId(invoice.providerInvoiceId || '')
    setInvoiceSymbol(invoice.invoiceSymbol || '')
    setSignedAtLocal(toLocalDateTimeInputValue(new Date()))
    resetModalErrors()
    setActiveModal({ type: 'link', invoice })
  }

  const openIssueAdapterModal = (invoice: SalesInvoiceListItemResponse) => {
    setAdapterProvider('MISA_MEINVOICE')
    setAdapterSymbol(invoice.invoiceSymbol || '1C26TAA')
    setUseExternalApi(false)
    resetModalErrors()
    setActiveModal({
      type: 'issue',
      invoice,
      idempotencyKey: createIdempotencyKey(),
    })
  }

  const openEmailModal = (invoice: SalesInvoiceListItemResponse) => {
    setRecipientEmail('')
    setCustomEmailMessage('')
    resetModalErrors()
    setActiveModal({ type: 'email', invoice })
  }

  const openComplianceModal = (invoice: SalesInvoiceListItemResponse) => {
    setComplianceMode('NOTICE_04_SS')
    setCorrectedBuyerName('')
    setCorrectedBuyerAddress('')
    setErrorReason('')
    setAdjustActionType('ADJUSTMENT')
    setAgreementDocNo('')
    setAgreementDate(toIsoDateInputValue(new Date()))
    setAgreementFileUrl('')
    setAdjustInvoiceSymbol(invoice.invoiceSymbol || '1C26TAA')
    setAdjustedSubtotal(String(invoice.subtotal ?? 0))
    setAdjustedDiscount(String(invoice.discountAmount ?? 0))
    setAdjustedTax(String(invoice.taxAmount ?? 0))
    setAdjustedTotal(String(invoice.totalAmount ?? 0))
    resetModalErrors()
    setActiveModal({
      type: 'compliance',
      invoice,
      idempotencyKey: createIdempotencyKey(),
    })
  }

  const openHistoryModal = (invoice: SalesInvoiceListItemResponse) => {
    resetModalErrors()
    setActiveModal({ type: 'history', invoice })
  }

  const openStoreInvoicePrint = async (row: SalesInvoiceListItemResponse) => {
    setLoadingPrintInvoiceId(row.invoiceId)
    try {
      const [orderInvoices, orderDetail] = await Promise.all([
        triggerOrderInvoices(row.orderId).unwrap().catch(() => []),
        triggerOrderDetail(row.orderId).unwrap().catch(() => null),
      ])
      const matched = orderInvoices.find((inv) => inv.invoiceId === row.invoiceId)
      const items = (matched?.items ?? []).map((it) => ({
        name: it.description || it.sku || 'Sản phẩm',
        unit: it.unit || 'Cái',
        quantity: Number(it.quantity || 0),
        unitPrice: Number(it.unitPrice || 0),
        discountAmount: Number(it.discountAmount || 0),
        lineTotal: Number(it.lineTotal || 0),
      }))
      setPrintInvoiceData({
        invoiceCode: matched?.invoiceCode || row.invoiceCode,
        invoiceDate: matched?.issuedAt || matched?.issueDate || row.issueDate,
        status: matched?.status || row.status,
        customerName: orderDetail?.customerName || row.customerName,
        customerPhone: orderDetail?.customerPhone || row.customerPhone,
        customerAddress: orderDetail?.deliveryAddress || '',
        subtotal: Number(matched?.subtotal ?? row.subtotal ?? 0),
        discountAmount: Number(matched?.discountAmount ?? row.discountAmount ?? 0),
        taxAmount: Number(matched?.taxAmount ?? row.taxAmount ?? 0),
        totalAmount: Number(matched?.totalAmount ?? row.totalAmount ?? 0),
        previousDebt: Number(orderDetail?.remainingDebtAmount ?? 0),
        note: matched?.note || orderDetail?.note || '',
        items,
      })
    } catch {
      toast.error('Không thể tải chi tiết hóa đơn để in.')
    } finally {
      setLoadingPrintInvoiceId(null)
    }
  }

  const handleLinkSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (activeModal?.type !== 'link') return
    const linkingInvoice = activeModal.invoice

    const nextErrors: Record<string, string> = {}
    const trimmedProvider = providerCode.trim()
    const trimmedProviderId = providerInvoiceId.trim()
    const trimmedSymbol = invoiceSymbol.trim()

    if (!trimmedProvider) nextErrors.providerCode = 'Vui lòng nhập nhà cung cấp hóa đơn điện tử.'
    else if (trimmedProvider.length > 50) nextErrors.providerCode = 'Mã nhà cung cấp tối đa 50 ký tự.'

    if (!trimmedProviderId) nextErrors.providerInvoiceId = 'Vui lòng nhập mã hóa đơn điện tử từ nhà cung cấp.'
    else if (trimmedProviderId.length > 100) nextErrors.providerInvoiceId = 'Mã hóa đơn điện tử tối đa 100 ký tự.'

    if (trimmedSymbol.length > 20) nextErrors.invoiceSymbol = 'Ký hiệu hóa đơn tối đa 20 ký tự.'

    const parsedSignedAt = signedAtLocal ? new Date(signedAtLocal) : null
    if (!parsedSignedAt || Number.isNaN(parsedSignedAt.getTime())) {
      nextErrors.signedAt = 'Vui lòng chọn thời điểm ký số hợp lệ.'
    } else if (parsedSignedAt.getTime() > Date.now() + 60_000) {
      nextErrors.signedAt = 'Thời điểm ký số không được ở tương lai.'
    }

    setFormErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitError(null)
    try {
      await linkElectronicInvoice({
        invoiceId: linkingInvoice.invoiceId,
        orderId: linkingInvoice.orderId,
        body: {
          providerCode: trimmedProvider,
          providerInvoiceId: trimmedProviderId,
          invoiceSymbol: trimmedSymbol || undefined,
          signedAt: parsedSignedAt!.toISOString(),
        },
      }).unwrap()
      toast.success(`Đã gắn hóa đơn điện tử cho ${linkingInvoice.invoiceCode} và kích hoạt đối soát tự động.`)
      setActiveModal(null)
    } catch (err) {
      const normalized = normalizeApiError(err)
      setSubmitError(normalized.message || 'Không thể gắn hóa đơn điện tử. Vui lòng kiểm tra lại thông tin.')
    }
  }

  const handleIssueAdapterSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (activeModal?.type !== 'issue') return
    const target = activeModal.invoice

    const nextErrors: Record<string, string> = {}
    const trimmedSymbol = adapterSymbol.trim()
    if (trimmedSymbol.length > 20) {
      nextErrors.adapterSymbol = 'Ký hiệu hóa đơn tối đa 20 ký tự.'
    }
    setFormErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitError(null)
    try {
      const issued = await issueElectronicInvoice({
        invoiceId: target.invoiceId,
        orderId: target.orderId,
        body: {
          idempotencyKey: activeModal.idempotencyKey,
          providerCode: adapterProvider,
          invoiceSymbol: trimmedSymbol || undefined,
          useExternalApi,
        },
      }).unwrap()
      toast.success(
        `Đã phát hành HĐĐT ${issued.providerInvoiceId || ''} (${issued.providerCode || adapterProvider}) cho ${target.invoiceCode}.`,
      )
      setActiveModal(null)
    } catch (err) {
      setSubmitError(normalizeApiError(err).message || 'Không thể phát hành HĐĐT qua Adapter.')
    }
  }

  const handleEmailSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (activeModal?.type !== 'email') return
    const target = activeModal.invoice

    const nextErrors: Record<string, string> = {}
    const trimmedEmail = recipientEmail.trim()
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.recipientEmail = 'Địa chỉ email người nhận không đúng định dạng.'
    }
    if (customEmailMessage.trim().length > 1000) {
      nextErrors.customEmailMessage = 'Lời nhắn đính kèm tối đa 1000 ký tự.'
    }
    setFormErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitError(null)
    try {
      const logRes = await sendElectronicInvoiceEmail({
        invoiceId: target.invoiceId,
        body: {
          recipientEmail: trimmedEmail || undefined,
          customMessage: customEmailMessage.trim() || undefined,
        },
      }).unwrap()
      const sentTo =
        (logRes.responseSummary?.sentTo as string | undefined) ||
        trimmedEmail ||
        target.customerName ||
        'khách hàng'
      toast.success(`Đã gửi email HĐĐT ${target.providerInvoiceId || target.invoiceCode} tới ${sentTo}.`)
      setActiveModal(null)
    } catch (err) {
      setSubmitError(normalizeApiError(err).message || 'Không thể gửi email hóa đơn điện tử.')
    }
  }

  const handleComplianceSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (activeModal?.type !== 'compliance') return
    const target = activeModal.invoice

    const nextErrors: Record<string, string> = {}
    const trimmedReason = errorReason.trim()
    if (!trimmedReason) {
      nextErrors.errorReason = 'Vui lòng nhập lý do sai sót / điều chỉnh.'
    } else if (trimmedReason.length > 1000) {
      nextErrors.errorReason = 'Lý do sai sót tối đa 1000 ký tự.'
    }

    if (complianceMode === 'NOTICE_04_SS') {
      if (!correctedBuyerName.trim() && !correctedBuyerAddress.trim()) {
        nextErrors.correctedBuyerName = 'Vui lòng nhập ít nhất tên hoặc địa chỉ người mua đính chính.'
      }
      if (correctedBuyerName.trim().length > 255) {
        nextErrors.correctedBuyerName = 'Tên người mua tối đa 255 ký tự.'
      }
      if (correctedBuyerAddress.trim().length > 500) {
        nextErrors.correctedBuyerAddress = 'Địa chỉ người mua tối đa 500 ký tự.'
      }
      setFormErrors(nextErrors)
      if (Object.keys(nextErrors).length > 0) return

      setSubmitError(null)
      try {
        const notice = await submitNotice04Ss({
          invoiceId: target.invoiceId,
          orderId: target.orderId,
          body: {
            idempotencyKey: activeModal.idempotencyKey,
            errorCategory: 'BUYER_NAME_ADDRESS',
            correctedBuyerName: correctedBuyerName.trim() || undefined,
            correctedBuyerAddress: correctedBuyerAddress.trim() || undefined,
            errorReason: trimmedReason,
          },
        }).unwrap()
        toast.success(`Đã lập Thông báo 04/SS-HĐĐT (${notice.noticeCode}) cho ${target.invoiceCode}.`)
        setActiveModal(null)
      } catch (err) {
        setSubmitError(normalizeApiError(err).message || 'Không thể gửi Thông báo sai sót Mẫu 04/SS-HĐĐT.')
      }
      return
    }

    // Mode 2: ADJUST_OR_REPLACE
    if (agreementDocNo.trim().length > 100) {
      nextErrors.agreementDocNo = 'Số biên bản thỏa thuận tối đa 100 ký tự.'
    }
    if (adjustInvoiceSymbol.trim().length > 20) {
      nextErrors.adjustInvoiceSymbol = 'Ký hiệu hóa đơn tối đa 20 ký tự.'
    }

    const parseOptionalNum = (raw: string): number | undefined => {
      const cleaned = raw.trim()
      if (cleaned === '') return undefined
      const val = Number(cleaned)
      return Number.isFinite(val) ? val : NaN
    }
    const subVal = parseOptionalNum(adjustedSubtotal)
    const discVal = parseOptionalNum(adjustedDiscount)
    const taxVal = parseOptionalNum(adjustedTax)
    const totVal = parseOptionalNum(adjustedTotal)
    if (Number.isNaN(subVal) || Number.isNaN(discVal) || Number.isNaN(taxVal) || Number.isNaN(totVal)) {
      nextErrors.adjustedTotal = 'Các giá trị tiền điều chỉnh phải là số hợp lệ.'
    }

    setFormErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setSubmitError(null)
    try {
      const resNotice = await adjustOrReplaceInvoice({
        invoiceId: target.invoiceId,
        orderId: target.orderId,
        body: {
          idempotencyKey: activeModal.idempotencyKey,
          actionType: adjustActionType,
          agreementDocNo: agreementDocNo.trim() || undefined,
          agreementDate: agreementDate || undefined,
          agreementFileUrl: agreementFileUrl.trim() || undefined,
          errorReason: trimmedReason,
          invoiceSymbol: adjustInvoiceSymbol.trim() || undefined,
          adjustedSubtotal: subVal,
          adjustedDiscountAmount: discVal,
          adjustedTaxAmount: taxVal,
          adjustedTotalAmount: totVal,
        },
      }).unwrap()
      toast.success(
        `Đã lập ${adjustActionType === 'ADJUSTMENT' ? 'Hóa đơn Điều chỉnh' : 'Hóa đơn Thay thế'} ${resNotice.resultingInvoiceCode || ''} (${resNotice.noticeCode}).`,
      )
      setActiveModal(null)
    } catch (err) {
      setSubmitError(
        normalizeApiError(err).message || 'Không thể lập hóa đơn điều chỉnh/thay thế. Vui lòng kiểm tra lại dữ liệu.',
      )
    }
  }

  const hasActiveFilters =
    Boolean(keywordInput.trim()) ||
    statusFilter !== 'ALL' ||
    eInvoiceFilter !== 'ALL' ||
    invoiceTypeFilter !== 'ALL'

  const resetFilters = () => {
    setKeywordInput('')
    setDebouncedKeyword('')
    setStatusFilter('ALL')
    setEInvoiceFilter('ALL')
    setInvoiceTypeFilter('ALL')
    setPage(0)
  }

  const columns: ManagementTableColumn<SalesInvoiceListItemResponse>[] = [
    {
      key: 'invoice',
      header: 'Hóa đơn',
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <CodeChip>{row.invoiceCode}</CodeChip>
            {row.batchNo > 1 && (
              <span className="text-[11px] font-medium text-aqs-ink-faint">Đợt {row.batchNo}</span>
            )}
          </div>
          <span className="text-xs text-aqs-ink-faint">{invoiceTypeLabel(row.invoiceType)}</span>
        </div>
      ),
    },
    {
      key: 'order',
      header: 'Đơn hàng & Khách hàng',
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <Link
            to={`/app/orders/${row.orderId}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-aqs-accent hover:text-aqs-accent-hover hover:underline"
          >
            {row.orderCode || row.orderId.slice(0, 8)}
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
          <span className="text-xs text-aqs-ink">{row.customerName || 'Khách lẻ tại quầy'}</span>
          {row.customerPhone && <span className="text-[11px] text-aqs-ink-faint">{row.customerPhone}</span>}
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Tổng tiền',
      align: 'right',
      cell: (row) => (
        <div className="flex flex-col items-end gap-0.5 tabular-nums">
          <span className="font-semibold text-aqs-ink">{formatVnd(row.totalAmount)}</span>
          <span className="text-[11px] text-aqs-ink-faint">
            Phát hành: {row.issuedAt ? formatDateTime(row.issuedAt) : 'Chưa phát hành'}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái HĐ',
      cell: (row) => {
        const meta = invoiceStatusMeta(row.status)
        return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
      },
    },
    {
      key: 'einvoice',
      header: 'Hóa đơn điện tử',
      cell: (row) => {
        const hasEInvoice = row.electronicallyIntegrated || Boolean(row.providerInvoiceId)
        if (hasEInvoice) {
          return (
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-1.5">
                <StatusBadge tone="positive">Đã cấp mã HĐĐT</StatusBadge>
                {row.providerCode && (
                  <span className="text-[11px] font-semibold text-aqs-ink-muted">{row.providerCode}</span>
                )}
              </div>
              <span className="font-mono text-xs text-aqs-ink">
                {row.invoiceSymbol ? `${row.invoiceSymbol} · ` : ''}
                {row.providerInvoiceId}
              </span>
              {row.signedAt && (
                <span className="text-[11px] text-aqs-ink-faint">Ký số: {formatDateTime(row.signedAt)}</span>
              )}
            </div>
          )
        }
        if (row.eligibleForElectronicLink) {
          return <StatusBadge tone="warning">Chờ phát hành / gắn HĐĐT</StatusBadge>
        }
        return <span className="text-xs text-aqs-ink-faint">Chưa đủ điều kiện</span>
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      cell: (row) => {
        const hasEInvoice = Boolean(row.providerInvoiceId) || row.electronicallyIntegrated
        const canIssueEInvoice =
          !hasEInvoice &&
          (row.eligibleForElectronicLink ||
            row.status?.toUpperCase() === 'ISSUED' ||
            row.status?.toUpperCase() === 'DISPATCHED')

        return (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {row.status !== 'CANCELLED' && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<Printer />}
                loading={loadingPrintInvoiceId === row.invoiceId}
                title="Xem và in mẫu Hóa đơn bán hàng / Hóa đơn tạm tính (NPP Thám Vân)"
                onClick={() => void openStoreInvoicePrint(row)}
              >
                In hóa đơn
              </Button>
            )}
            {hasEInvoice && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<History />}
                  onClick={() => openHistoryModal(row)}
                >
                  Lịch sử HĐĐT
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<Mail />}
                  onClick={() => openEmailModal(row)}
                >
                  Gửi Email
                </Button>
                {isAccountant && (
                  <Button
                    type="button"
                    variant="danger-outline"
                    size="sm"
                    icon={<FileWarning />}
                    onClick={() => openComplianceModal(row)}
                  >
                    Xử lý sai sót
                  </Button>
                )}
                <Button
                  type="button"
                  variant="quiet"
                  size="sm"
                  onClick={() => setActiveModal({ type: 'view', invoice: row })}
                >
                  Xem
                </Button>
              </>
            )}
            {isAccountant && canIssueEInvoice && (
              <>
                {/* Tạm ẩn: gắn mã HĐĐT từ phần mềm ngoài là luồng đang sử dụng.
                    Đặt HIDE_EINVOICE_ISSUE_ACTION=false để bật lại nút và modal hiện có. */}
                {!HIDE_EINVOICE_ISSUE_ACTION && (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={<Send />}
                    title="Phát hành hóa đơn điện tử qua cổng tích hợp hoặc Sandbox nội bộ"
                    onClick={() => openIssueAdapterModal(row)}
                  >
                    Phát hành HĐĐT
                  </Button>
                )}
                <Button
                  type="button"
                  variant="quiet"
                  size="sm"
                  icon={<Link2 />}
                  title="Chỉ dùng khi đã xuất HĐĐT ở phần mềm bên ngoài và cần gắn lại mã vào hệ thống"
                  onClick={() => openLinkModal(row)}
                >
                  Gắn mã ngoài
                </Button>
              </>
            )}
          </div>
        )
      },
    },
  ]

  if (!canView) {
    return (
      <ManagementPageShell>
        <Notice tone="danger">
          Bạn không có quyền truy cập mục Quản lý Hóa đơn & Hóa đơn điện tử (chỉ dành cho Kế toán và Chủ cửa hàng).
        </Notice>
      </ManagementPageShell>
    )
  }

  const pageData = listQuery.data
  const rows = pageData?.items ?? []
  const stats = statsQuery.data

  const complianceInvoice = activeModal?.type === 'compliance' ? activeModal.invoice : null
  const previewSymbol = adjustInvoiceSymbol.trim() || complianceInvoice?.invoiceSymbol || '1C26TAA'
  const previewOriginalNo = complianceInvoice?.providerInvoiceId || '—'
  const previewOriginalDate = formatVnShortDate(complianceInvoice?.signedAt || complianceInvoice?.issueDate)
  const previewLegalText = complianceInvoice
    ? `${adjustActionType === 'REPLACEMENT' ? 'Thay thế' : 'Điều chỉnh'} cho hóa đơn Mẫu số 1 ký hiệu ${previewSymbol} số ${previewOriginalNo} ngày ${previewOriginalDate}${
        agreementDocNo.trim() ? ` (Kèm Biên bản thỏa thuận số ${agreementDocNo.trim()})` : ''
      }`
    : ''

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title="Quản lý Hóa đơn & Hóa đơn điện tử"
        description="Phát hành HĐĐT qua Provider Adapter (MISA, Viettel, VNPT), gắn mã thủ công, gửi email HĐĐT, xử lý sai sót (04/SS-HĐĐT, Điều chỉnh/Thay thế theo NĐ 70/2025) và đối soát thu tiền."
        breadcrumb="Hóa đơn & HĐ điện tử"
        group="Tài chính & Công nợ"
        actions={
          <Button
            type="button"
            variant="secondary"
            icon={<RefreshCw />}
            disabled={listQuery.isFetching || statsQuery.isFetching}
            onClick={() => {
              void listQuery.refetch()
              void statsQuery.refetch()
            }}
          >
            Làm mới
          </Button>
        }
      />

      {!isAccountant ? (
        <Notice tone="info">
          Bạn đang xem với vai trò Chủ cửa hàng (chỉ đọc &amp; gửi email thông báo). Thao tác phát hành, gắn mã hoặc xử lý sai sót HĐĐT chỉ dành cho Kế toán.
        </Notice>
      ) : (
        <Notice tone="info">
          Hướng dẫn nhanh: dùng <strong>Gắn mã ngoài</strong> nếu bạn đã xuất hóa đơn trên phần mềm khác. Hóa đơn đã ký số không thể hủy theo NĐ 70/2025/NĐ-CP.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ManagementStatCard
          label="Tổng số hóa đơn"
          value={stats?.totalInvoices}
          loading={statsQuery.isLoading}
          tone="accent"
          active={statusFilter === 'ALL' && eInvoiceFilter === 'ALL'}
          onClick={() => {
            setStatusFilter('ALL')
            setEInvoiceFilter('ALL')
            setPage(0)
          }}
        />
        <ManagementStatCard
          label="Chờ phát hành / gắn HĐĐT"
          value={stats?.pendingElectronicLink}
          loading={statsQuery.isLoading}
          tone="warning"
          active={eInvoiceFilter === 'PENDING_LINK'}
          onClick={() => {
            setStatusFilter('ALL')
            setEInvoiceFilter('PENDING_LINK')
            setPage(0)
          }}
        />
        <ManagementStatCard
          label="Đã cấp mã HĐĐT"
          value={stats?.electronicallyLinked}
          loading={statsQuery.isLoading}
          tone="positive"
          active={eInvoiceFilter === 'LINKED'}
          onClick={() => {
            setStatusFilter('ALL')
            setEInvoiceFilter('LINKED')
            setPage(0)
          }}
        />
        <ManagementStatCard
          label="Hóa đơn bản nháp"
          value={stats?.draftInvoices}
          loading={statsQuery.isLoading}
          tone="accent"
          active={statusFilter === 'DRAFT'}
          onClick={() => {
            setStatusFilter('DRAFT')
            setEInvoiceFilter('ALL')
            setPage(0)
          }}
        />
      </div>

      <ManagementFilterCard
        headingId={filterHeadingId}
        title="Tìm kiếm & lọc hóa đơn"
        hasActiveFilters={hasActiveFilters}
        onReset={resetFilters}
        resultCount={pageData ? `${pageData.totalElements.toLocaleString('vi-VN')} hóa đơn` : undefined}
      >
        <ManagementFilterBar>
          <ManagementSearch
            id="invoice-search"
            label="Tìm kiếm"
            value={keywordInput}
            onChange={setKeywordInput}
            placeholder="Mã hóa đơn, mã đơn hàng, mã HĐĐT, tên/SĐT khách..."
          />
          <ManagementSelect
            id="invoice-status-filter"
            label="Trạng thái hóa đơn"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val)
              setPage(0)
            }}
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ISSUED">Đã phát hành (ISSUED)</option>
            <option value="DISPATCHED">Đã xuất giao (DISPATCHED)</option>
            <option value="DRAFT">Bản nháp (DRAFT)</option>
            <option value="CANCELLED">Đã hủy (CANCELLED)</option>
          </ManagementSelect>
          <ManagementSelect
            id="invoice-einvoice-filter"
            label="Liên kết HĐ điện tử"
            value={eInvoiceFilter}
            onChange={(val) => {
              setEInvoiceFilter(val)
              setPage(0)
            }}
          >
            <option value="ALL">Tất cả</option>
            <option value="PENDING_LINK">Đã phát hành · Chờ gắn HĐĐT</option>
            <option value="LINKED">Đã gắn / cấp mã HĐĐT</option>
            <option value="UNLINKED">Chưa gắn HĐĐT</option>
          </ManagementSelect>
          <ManagementSelect
            id="invoice-type-filter"
            label="Loại hóa đơn"
            value={invoiceTypeFilter}
            onChange={(val) => {
              setInvoiceTypeFilter(val)
              setPage(0)
            }}
          >
            <option value="ALL">Tất cả loại</option>
            <option value="STORE">Tại quầy / Bán lẻ</option>
            <option value="PROJECT">Đơn công trình</option>
            <option value="ADJUSTMENT">Hóa đơn Điều chỉnh</option>
            <option value="REPLACEMENT">Hóa đơn Thay thế</option>
            <option value="INTERNAL_REPLACEMENT">Hóa đơn cửa hàng thay thế nội bộ</option>
          </ManagementSelect>
        </ManagementFilterBar>
      </ManagementFilterCard>

      <ManagementPanel
        headingId={tableHeadingId}
        title="Danh sách hóa đơn bán hàng"
        description="Hóa đơn đã phát hành (ISSUED/DISPATCHED) có thể phát hành HĐĐT qua Adapter hoặc gắn mã thủ công. Hóa đơn đã ký số bị khóa hủy theo NĐ 70/2025/NĐ-CP."
        refreshing={listQuery.isFetching && !listQuery.isLoading}
        busy={listQuery.isLoading}
      >
        {listQuery.isLoading ? (
          <ManagementTableSkeleton columns={6} rows={6} />
        ) : listQuery.isError ? (
          <div className="p-5">
            <ErrorState
              sectionLabel="Hóa đơn & HĐ điện tử"
              title="Không thể tải danh sách hóa đơn"
              message={normalizeApiError(listQuery.error).message || 'Đã xảy ra lỗi khi tải danh sách hóa đơn.'}
              onRetry={() => {
                void listQuery.refetch()
              }}
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="Không có hóa đơn phù hợp"
              description={
                hasActiveFilters
                  ? 'Thử thay đổi từ khóa hoặc đặt lại bộ lọc để xem các hóa đơn khác.'
                  : 'Hệ thống chưa phát sinh hóa đơn bán hàng nào.'
              }
              hasFilters={hasActiveFilters}
              onResetFilters={hasActiveFilters ? resetFilters : undefined}
            />
          </div>
        ) : (
          <>
            <ManagementTable
              columns={columns}
              rows={rows}
              rowKey={(row) => row.invoiceId}
              labelledBy={tableHeadingId}
              emptyMessage="Không có hóa đơn nào."
            />
            {pageData && (
              <ManagementPagination
                page={pageData.page}
                totalPages={pageData.totalPages}
                totalElements={pageData.totalElements}
                shownCount={rows.length}
                noun="hóa đơn"
                onPageChange={setPage}
                disabled={listQuery.isFetching}
              />
            )}
          </>
        )}
      </ManagementPanel>

      {/* MODAL 1: MANUAL LINK E-INVOICE */}
      {activeModal?.type === 'link' && (
        <ManagementDialog
          title={`Gắn mã hóa đơn điện tử thủ công — ${activeModal.invoice.invoiceCode}`}
          onClose={closeActiveModal}
          closeDisabled={isLinking}
        >
          <ManagementForm
            onSubmit={handleLinkSubmit}
            onClose={closeActiveModal}
            submitLabel="Xác nhận gắn HĐ điện tử"
            submitLoading={isLinking}
            closeDisabled={isLinking}
          >
            <div className="rounded-control border border-aqs-border bg-aqs-surface-subtle p-3.5 text-xs text-aqs-ink-muted">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Đơn hàng: <strong className="text-aqs-ink">{activeModal.invoice.orderCode || '—'}</strong>
                </span>
                <span>
                  Tổng tiền:{' '}
                  <strong className="tabular-nums text-aqs-ink">{formatVnd(activeModal.invoice.totalAmount)}</strong>
                </span>
              </div>
              <div className="mt-1">
                Khách hàng:{' '}
                <strong className="text-aqs-ink">{activeModal.invoice.customerName || 'Khách lẻ tại quầy'}</strong>
              </div>
            </div>

            {submitError && <Notice tone="danger">{submitError}</Notice>}

            <ManagementFormField
              id="einvoice-provider-code"
              label="Nhà cung cấp hóa đơn điện tử *"
              error={formErrors.providerCode}
              hint="Chọn nhanh hoặc nhập mã nhà cung cấp (tối đa 50 ký tự)."
            >
              <div className="mt-1 flex flex-wrap gap-1.5">
                {PROVIDER_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setProviderCode(preset)}
                    className={`cursor-pointer rounded-chip border px-2.5 py-1 text-xs font-medium transition-colors ${
                      providerCode.toUpperCase() === preset
                        ? 'border-aqs-accent bg-aqs-accent-soft text-aqs-accent-hover'
                        : 'border-aqs-border bg-aqs-surface text-aqs-ink-muted hover:bg-aqs-surface-subtle'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
              <input
                id="einvoice-provider-code"
                type="text"
                value={providerCode}
                onChange={(e) => setProviderCode(e.target.value)}
                maxLength={50}
                placeholder="VD: MISA, VIETTEL, VNPT..."
                className={managementFieldClass}
                aria-invalid={Boolean(formErrors.providerCode)}
              />
            </ManagementFormField>

            <ManagementFormField
              id="einvoice-provider-id"
              label="Mã hóa đơn điện tử (Mã tra cứu / Số HĐĐT) *"
              error={formErrors.providerInvoiceId}
              hint="Mã định danh hóa đơn trả về từ hệ thống hóa đơn điện tử."
            >
              <input
                id="einvoice-provider-id"
                type="text"
                value={providerInvoiceId}
                onChange={(e) => setProviderInvoiceId(e.target.value)}
                maxLength={100}
                placeholder="VD: MISA-INV-2026-000123"
                className={managementFieldClass}
                aria-invalid={Boolean(formErrors.providerInvoiceId)}
              />
            </ManagementFormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ManagementFormField
                id="einvoice-symbol"
                label="Ký hiệu hóa đơn"
                error={formErrors.invoiceSymbol}
                hint="Tùy chọn, tối đa 20 ký tự."
              >
                <input
                  id="einvoice-symbol"
                  type="text"
                  value={invoiceSymbol}
                  onChange={(e) => setInvoiceSymbol(e.target.value)}
                  maxLength={20}
                  placeholder="VD: 1C26TAA"
                  className={managementFieldClass}
                  aria-invalid={Boolean(formErrors.invoiceSymbol)}
                />
              </ManagementFormField>

              <ManagementFormField
                id="einvoice-signed-at"
                label="Thời điểm ký số *"
                error={formErrors.signedAt}
                hint="Không được chọn thời điểm trong tương lai."
              >
                <input
                  id="einvoice-signed-at"
                  type="datetime-local"
                  value={signedAtLocal}
                  onChange={(e) => setSignedAtLocal(e.target.value)}
                  className={managementFieldClass}
                  aria-invalid={Boolean(formErrors.signedAt)}
                />
              </ManagementFormField>
            </div>

            <Notice tone="info">
              Sau khi gắn hóa đơn điện tử thành công, hệ thống sẽ tự động kích hoạt đối soát và phân bổ các khoản thu đã xác minh (FIFO) cho hóa đơn này.
            </Notice>
          </ManagementForm>
        </ManagementDialog>
      )}

      {/* MODAL 2: ISSUE E-INVOICE VIA ADAPTER (UC-28) */}
      {activeModal?.type === 'issue' && (
        <ManagementDialog
          title={`Phát hành HĐĐT (Adapter) — ${activeModal.invoice.invoiceCode}`}
          onClose={closeActiveModal}
          closeDisabled={isIssuingAdapter}
        >
          <ManagementForm
            onSubmit={handleIssueAdapterSubmit}
            onClose={closeActiveModal}
            submitLabel="Phát hành hóa đơn điện tử"
            submitLoading={isIssuingAdapter}
            closeDisabled={isIssuingAdapter}
          >
            <div className="rounded-control border border-aqs-border bg-aqs-surface-subtle p-3.5 text-xs text-aqs-ink-muted">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Đơn hàng: <strong className="text-aqs-ink">{activeModal.invoice.orderCode || '—'}</strong>
                </span>
                <span>
                  Tổng tiền:{' '}
                  <strong className="tabular-nums text-aqs-ink">{formatVnd(activeModal.invoice.totalAmount)}</strong>
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Khách hàng:{' '}
                  <strong className="text-aqs-ink">{activeModal.invoice.customerName || 'Khách lẻ tại quầy'}</strong>
                </span>
                <span className="font-mono text-[11px] text-aqs-ink-faint">
                  Idempotency: {activeModal.idempotencyKey.slice(0, 8)}…
                </span>
              </div>
            </div>

            {submitError && <Notice tone="danger">{submitError}</Notice>}

            <ManagementFormField
              id="adapter-provider"
              label="Nhà cung cấp dịch vụ HĐĐT *"
              hint="Chọn nhà cung cấp tích hợp qua ElectronicInvoiceProviderAdapter."
            >
              <select
                id="adapter-provider"
                value={adapterProvider}
                onChange={(e) => setAdapterProvider(e.target.value as EInvoiceAdapterProvider)}
                className={managementFieldClass}
              >
                {ADAPTER_PROVIDERS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} ({opt.value})
                  </option>
                ))}
              </select>
            </ManagementFormField>

            <ManagementFormField
              id="adapter-symbol"
              label="Ký hiệu hóa đơn"
              error={formErrors.adapterSymbol}
              hint="Mặc định 1C26TAA theo chuẩn Thông tư 32/2025/TT-BTC nếu để trống."
            >
              <input
                id="adapter-symbol"
                type="text"
                value={adapterSymbol}
                onChange={(e) => setAdapterSymbol(e.target.value)}
                maxLength={20}
                placeholder="1C26TAA"
                className={managementFieldClass}
                aria-invalid={Boolean(formErrors.adapterSymbol)}
              />
            </ManagementFormField>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-control border border-aqs-border bg-aqs-surface-subtle p-3 text-xs text-aqs-ink">
              <input
                type="checkbox"
                checked={useExternalApi}
                onChange={(e) => setUseExternalApi(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-aqs-accent"
              />
              <span>
                <strong>Bắt buộc gọi API nhà cung cấp thực (External API)</strong>
                <span className="mt-0.5 block text-aqs-ink-faint">
                  Chỉ bật khi máy chủ đã cấu hình biến môi trường kết nối nhà cung cấp. Mặc định sử dụng Adapter chuẩn hoặc Sandbox an toàn.
                </span>
              </span>
            </label>

            <Notice tone="info">
              Sau khi phát hành và ký số thành công, hóa đơn sẽ được gắn mã tra cứu CQT, lưu nhật ký tích hợp và tự động đối soát phân bổ tiền thu.
            </Notice>
          </ManagementForm>
        </ManagementDialog>
      )}

      {/* MODAL 3: SEND E-INVOICE EMAIL (UC-28) */}
      {activeModal?.type === 'email' && (
        <ManagementDialog
          title={`Gửi Email HĐĐT — ${activeModal.invoice.invoiceCode}`}
          onClose={closeActiveModal}
          closeDisabled={isSendingEmail}
        >
          <ManagementForm
            onSubmit={handleEmailSubmit}
            onClose={closeActiveModal}
            submitLabel="Gửi Email thông báo HĐĐT"
            submitLoading={isSendingEmail}
            closeDisabled={isSendingEmail}
          >
            <div className="rounded-control border border-aqs-border bg-aqs-surface-subtle p-3.5 text-xs text-aqs-ink-muted">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  Số HĐĐT:{' '}
                  <strong className="font-mono text-aqs-ink">
                    {activeModal.invoice.invoiceSymbol ? `${activeModal.invoice.invoiceSymbol} · ` : ''}
                    {activeModal.invoice.providerInvoiceId || '—'}
                  </strong>
                </span>
                <span>
                  Nhà cung cấp: <strong className="text-aqs-ink">{activeModal.invoice.providerCode || '—'}</strong>
                </span>
              </div>
              <div className="mt-1">
                Khách hàng:{' '}
                <strong className="text-aqs-ink">{activeModal.invoice.customerName || 'Khách lẻ tại quầy'}</strong>
              </div>
            </div>

            {submitError && <Notice tone="danger">{submitError}</Notice>}

            <ManagementFormField
              id="einvoice-recipient-email"
              label="Email người nhận"
              error={formErrors.recipientEmail}
              hint="Để trống để hệ thống tự động sử dụng email đã đăng ký trong hồ sơ khách hàng."
            >
              <input
                id="einvoice-recipient-email"
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                maxLength={320}
                placeholder="vd: ketoan@congty.vn (để trống nếu dùng email mặc định của khách)"
                className={managementFieldClass}
                aria-invalid={Boolean(formErrors.recipientEmail)}
              />
            </ManagementFormField>

            <ManagementFormField
              id="einvoice-custom-message"
              label="Lời nhắn đính kèm"
              error={formErrors.customEmailMessage}
              hint="Tùy chọn, tối đa 1000 ký tự."
            >
              <textarea
                id="einvoice-custom-message"
                rows={3}
                value={customEmailMessage}
                onChange={(e) => setCustomEmailMessage(e.target.value)}
                maxLength={1000}
                placeholder="Kính gửi Quý khách thông tin hóa đơn điện tử..."
                className={managementFieldClass}
                aria-invalid={Boolean(formErrors.customEmailMessage)}
              />
            </ManagementFormField>
          </ManagementForm>
        </ManagementDialog>
      )}

      {/* MODAL 4: ERROR COMPLIANCE (DECREE 70/2025 & 04/SS-HĐĐT) */}
      {activeModal?.type === 'compliance' && (
        <ManagementDialog
          title={`Xử lý sai sót HĐĐT (NĐ 70/2025) — ${activeModal.invoice.invoiceCode}`}
          size="wide"
          onClose={closeActiveModal}
          closeDisabled={isSubmitting04Ss || isAdjusting}
        >
          <ManagementForm
            onSubmit={handleComplianceSubmit}
            onClose={closeActiveModal}
            submitLabel={
              complianceMode === 'NOTICE_04_SS'
                ? 'Gửi Thông báo 04/SS-HĐĐT'
                : adjustActionType === 'ADJUSTMENT'
                  ? 'Lập Biên bản & HĐ Điều chỉnh'
                  : 'Lập Biên bản & HĐ Thay thế'
            }
            submitVariant={complianceMode === 'ADJUST_OR_REPLACE' ? 'danger' : 'primary'}
            submitLoading={isSubmitting04Ss || isAdjusting}
            closeDisabled={isSubmitting04Ss || isAdjusting}
          >
            <Notice tone="warning" title="Quy định pháp lý bắt buộc">
              Theo Nghị định 70/2025/NĐ-CP và Thông tư 32/2025/TT-BTC (hiệu lực 01/06/2025), hóa đơn điện tử đã ký số/cấp mã KHÔNG ĐƯỢC PHÉP HỦY.
            </Notice>

            <div className="rounded-control border border-aqs-border bg-aqs-surface-subtle p-3.5 text-xs text-aqs-ink-muted">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  HĐĐT gốc:{' '}
                  <strong className="font-mono text-aqs-ink">
                    {activeModal.invoice.invoiceSymbol ? `${activeModal.invoice.invoiceSymbol} · ` : ''}
                    {activeModal.invoice.providerInvoiceId || '—'}
                  </strong>
                </span>
                <span>
                  Tổng tiền gốc:{' '}
                  <strong className="tabular-nums text-aqs-ink">{formatVnd(activeModal.invoice.totalAmount)}</strong>
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Khách hàng: <strong className="text-aqs-ink">{activeModal.invoice.customerName || 'Khách lẻ'}</strong>
                </span>
                <span className="font-mono text-[11px] text-aqs-ink-faint">
                  Idempotency: {activeModal.idempotencyKey.slice(0, 8)}…
                </span>
              </div>
            </div>

            {/* Method Selector */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Hình thức xử lý sai sót">
              <button
                type="button"
                role="radio"
                aria-checked={complianceMode === 'NOTICE_04_SS'}
                onClick={() => {
                  setComplianceMode('NOTICE_04_SS')
                  resetModalErrors()
                }}
                className={`cursor-pointer rounded-card border p-3.5 text-left transition-colors ${
                  complianceMode === 'NOTICE_04_SS'
                    ? 'border-aqs-accent bg-aqs-accent-soft ring-1 ring-inset ring-aqs-accent'
                    : 'border-aqs-border bg-aqs-surface hover:bg-aqs-surface-subtle'
                }`}
              >
                <span className="block text-sm font-bold text-aqs-ink">1. Thông báo sai sót Mẫu 04/SS-HĐĐT</span>
                <span className="mt-1 block text-xs text-aqs-ink-muted">
                  Áp dụng khi chỉ sai tên hoặc địa chỉ người mua nhưng đúng MST và các nội dung khác — không phải lập lại hóa đơn.
                </span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={complianceMode === 'ADJUST_OR_REPLACE'}
                onClick={() => {
                  setComplianceMode('ADJUST_OR_REPLACE')
                  resetModalErrors()
                }}
                className={`cursor-pointer rounded-card border p-3.5 text-left transition-colors ${
                  complianceMode === 'ADJUST_OR_REPLACE'
                    ? 'border-aqs-accent bg-aqs-accent-soft ring-1 ring-inset ring-aqs-accent'
                    : 'border-aqs-border bg-aqs-surface hover:bg-aqs-surface-subtle'
                }`}
              >
                <span className="block text-sm font-bold text-aqs-ink">2. Lập Biên bản & HĐ Điều chỉnh / Thay thế</span>
                <span className="mt-1 block text-xs text-aqs-ink-muted">
                  Áp dụng khi sai MST, số tiền, thuế suất hoặc hàng hóa — phát hành hóa đơn mới liên kết với hóa đơn gốc.
                </span>
              </button>
            </div>

            {submitError && <Notice tone="danger">{submitError}</Notice>}

            {complianceMode === 'NOTICE_04_SS' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <ManagementFormField
                    id="notice-corrected-name"
                    label="Tên người mua đính chính"
                    error={formErrors.correctedBuyerName}
                    hint="Nhập tên đúng nếu hóa đơn gốc ghi sai tên người mua."
                  >
                    <input
                      id="notice-corrected-name"
                      type="text"
                      value={correctedBuyerName}
                      onChange={(e) => setCorrectedBuyerName(e.target.value)}
                      maxLength={255}
                      placeholder="VD: Công ty TNHH Xây dựng ABC"
                      className={managementFieldClass}
                      aria-invalid={Boolean(formErrors.correctedBuyerName)}
                    />
                  </ManagementFormField>

                  <ManagementFormField
                    id="notice-corrected-address"
                    label="Địa chỉ người mua đính chính"
                    error={formErrors.correctedBuyerAddress}
                    hint="Nhập địa chỉ đúng nếu hóa đơn gốc ghi sai địa chỉ."
                  >
                    <input
                      id="notice-corrected-address"
                      type="text"
                      value={correctedBuyerAddress}
                      onChange={(e) => setCorrectedBuyerAddress(e.target.value)}
                      maxLength={500}
                      placeholder="VD: Số 123 Đường Nguyễn Trãi, Hà Nội"
                      className={managementFieldClass}
                      aria-invalid={Boolean(formErrors.correctedBuyerAddress)}
                    />
                  </ManagementFormField>
                </div>

                <ManagementFormField
                  id="compliance-reason"
                  label="Lý do sai sót *"
                  error={formErrors.errorReason}
                >
                  <textarea
                    id="compliance-reason"
                    rows={3}
                    value={errorReason}
                    onChange={(e) => setErrorReason(e.target.value)}
                    maxLength={1000}
                    placeholder="Mô tả rõ nội dung sai sót và thông tin đính chính gửi Cơ quan Thuế..."
                    className={managementFieldClass}
                    aria-invalid={Boolean(formErrors.errorReason)}
                  />
                </ManagementFormField>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <ManagementFormField
                    id="adjust-action-type"
                    label="Loại hóa đơn phát hành *"
                  >
                    <div className="mt-1 flex gap-2">
                      {(
                        [
                          { value: 'ADJUSTMENT', label: 'Hóa đơn Điều chỉnh (+/-)' },
                          { value: 'REPLACEMENT', label: 'Hóa đơn Thay thế' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setAdjustActionType(opt.value)}
                          className={`flex-1 cursor-pointer rounded-control border px-3 py-2 text-xs font-semibold transition-colors ${
                            adjustActionType === opt.value
                              ? 'border-aqs-accent bg-aqs-accent-soft text-aqs-accent-hover'
                              : 'border-aqs-border bg-aqs-surface text-aqs-ink-muted hover:bg-aqs-surface-subtle'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </ManagementFormField>

                  <ManagementFormField
                    id="adjust-invoice-symbol"
                    label="Ký hiệu hóa đơn mới"
                    error={formErrors.adjustInvoiceSymbol}
                  >
                    <input
                      id="adjust-invoice-symbol"
                      type="text"
                      value={adjustInvoiceSymbol}
                      onChange={(e) => setAdjustInvoiceSymbol(e.target.value)}
                      maxLength={20}
                      placeholder="1C26TAA"
                      className={managementFieldClass}
                      aria-invalid={Boolean(formErrors.adjustInvoiceSymbol)}
                    />
                  </ManagementFormField>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <ManagementFormField
                    id="agreement-doc-no"
                    label="Số Biên bản thỏa thuận"
                    error={formErrors.agreementDocNo}
                    hint="Bắt buộc với khách hàng doanh nghiệp / có MST."
                  >
                    <input
                      id="agreement-doc-no"
                      type="text"
                      value={agreementDocNo}
                      onChange={(e) => setAgreementDocNo(e.target.value)}
                      maxLength={100}
                      placeholder="VD: BBTT-2026-001"
                      className={managementFieldClass}
                      aria-invalid={Boolean(formErrors.agreementDocNo)}
                    />
                  </ManagementFormField>

                  <ManagementFormField
                    id="agreement-date"
                    label="Ngày lập Biên bản"
                  >
                    <input
                      id="agreement-date"
                      type="date"
                      value={agreementDate}
                      onChange={(e) => setAgreementDate(e.target.value)}
                      className={managementFieldClass}
                    />
                  </ManagementFormField>

                  <ManagementFormField
                    id="agreement-file-url"
                    label="Bản scan Biên bản thỏa thuận (tùy chọn)"
                  >
                    <AccountingFileUploadField
                      id="agreement-file-url"
                      value={agreementFileUrl}
                      onChange={setAgreementFileUrl}
                      disabled={isAdjusting}
                      placeholderLabel="Tải tệp PDF hoặc ảnh Biên bản đã ký (tối đa 5MB)"
                    />
                  </ManagementFormField>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <ManagementFormField id="adj-subtotal" label="Tiền hàng (Subtotal)">
                    <input
                      id="adj-subtotal"
                      type="number"
                      step="1"
                      value={adjustedSubtotal}
                      onChange={(e) => setAdjustedSubtotal(e.target.value)}
                      className={managementFieldClass}
                    />
                  </ManagementFormField>
                  <ManagementFormField id="adj-discount" label="Giảm giá">
                    <input
                      id="adj-discount"
                      type="number"
                      step="1"
                      value={adjustedDiscount}
                      onChange={(e) => setAdjustedDiscount(e.target.value)}
                      className={managementFieldClass}
                    />
                  </ManagementFormField>
                  <ManagementFormField id="adj-tax" label="Thuế GTGT">
                    <input
                      id="adj-tax"
                      type="number"
                      step="1"
                      value={adjustedTax}
                      onChange={(e) => setAdjustedTax(e.target.value)}
                      className={managementFieldClass}
                    />
                  </ManagementFormField>
                  <ManagementFormField id="adj-total" label="Tổng thanh toán" error={formErrors.adjustedTotal}>
                    <input
                      id="adj-total"
                      type="number"
                      step="1"
                      value={adjustedTotal}
                      onChange={(e) => setAdjustedTotal(e.target.value)}
                      className={managementFieldClass}
                      aria-invalid={Boolean(formErrors.adjustedTotal)}
                    />
                  </ManagementFormField>
                </div>

                <ManagementFormField
                  id="compliance-reason-adj"
                  label="Lý do điều chỉnh / thay thế *"
                  error={formErrors.errorReason}
                >
                  <textarea
                    id="compliance-reason-adj"
                    rows={2}
                    value={errorReason}
                    onChange={(e) => setErrorReason(e.target.value)}
                    maxLength={1000}
                    placeholder="Ghi rõ nội dung sai sót cần điều chỉnh/thay thế..."
                    className={managementFieldClass}
                    aria-invalid={Boolean(formErrors.errorReason)}
                  />
                </ManagementFormField>

                {/* Live Legal Reference Preview */}
                <div className="rounded-control border border-aqs-accent-border bg-aqs-accent-soft p-3.5 text-xs">
                  <span className="block font-bold text-aqs-accent-hover">
                    Xem trước câu dẫn pháp lý bắt buộc trên hóa đơn mới:
                  </span>
                  <p className="mt-1 font-medium text-aqs-ink">“{previewLegalText}”</p>
                </div>
              </div>
            )}
          </ManagementForm>
        </ManagementDialog>
      )}

      {/* MODAL 5: E-INVOICE COMPLIANCE HISTORY & LOGS (UC-28) */}
      {activeModal?.type === 'history' && (
        <ManagementDialog
          title={`Lịch sử & Nhật ký HĐĐT — ${activeModal.invoice.invoiceCode}`}
          size="wide"
          onClose={closeActiveModal}
        >
          <div className="space-y-5 p-5 sm:p-6">
            {historyQuery.isLoading ? (
              <ManagementTableSkeleton columns={4} rows={5} />
            ) : historyQuery.isError ? (
              <ErrorState
                sectionLabel="Lịch sử tuân thủ HĐĐT"
                title="Không thể tải lịch sử hóa đơn điện tử"
                message={normalizeApiError(historyQuery.error).message}
                onRetry={() => void historyQuery.refetch()}
                compact
              />
            ) : historyQuery.data ? (
              <>
                {historyQuery.data.signedEInvoiceLockedFromCancel && (
                  <Notice tone="info">
                    <div className="flex items-center gap-2 font-semibold">
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        Hóa đơn đã ký số / cấp mã ({historyQuery.data.providerInvoiceId}) — ĐÃ KHÓA HỦY theo Nghị định 70/2025/NĐ-CP. Mọi sai sót phải lập Mẫu 04/SS-HĐĐT hoặc Hóa đơn Điều chỉnh/Thay thế.
                      </span>
                    </div>
                  </Notice>
                )}

                <dl className="grid grid-cols-1 gap-3 rounded-control border border-aqs-border bg-aqs-surface-subtle p-4 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-aqs-ink-faint">Mã HĐ nội bộ / Loại</dt>
                    <dd className="mt-0.5 font-semibold text-aqs-ink">
                      {historyQuery.data.invoiceCode} · {invoiceTypeLabel(historyQuery.data.invoiceType)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-aqs-ink-faint">Số HĐĐT & Ký hiệu</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-aqs-ink">
                      {historyQuery.data.invoiceSymbol ? `${historyQuery.data.invoiceSymbol} · ` : ''}
                      {historyQuery.data.providerInvoiceId || '—'} ({historyQuery.data.providerCode || '—'})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-aqs-ink-faint">Tổng tiền / Ký số lúc</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-aqs-ink">
                      {formatVnd(historyQuery.data.totalAmount)} ·{' '}
                      {historyQuery.data.signedAt ? formatDateTime(historyQuery.data.signedAt) : '—'}
                    </dd>
                  </div>
                  {historyQuery.data.originalInvoiceCode && (
                    <div className="sm:col-span-3">
                      <dt className="text-aqs-ink-faint">Tham chiếu Hóa đơn gốc</dt>
                      <dd className="mt-0.5 font-mono font-semibold text-aqs-accent">
                        {historyQuery.data.originalInvoiceCode}
                      </dd>
                    </div>
                  )}
                  {historyQuery.data.note && (
                    <div className="sm:col-span-3">
                      <dt className="text-aqs-ink-faint">Ghi chú / Dẫn chiếu pháp lý</dt>
                      <dd className="mt-0.5 text-aqs-ink">{historyQuery.data.note}</dd>
                    </div>
                  )}
                </dl>

                {/* Resulting Adjustment / Replacement Invoices */}
                {historyQuery.data.resultingInvoices.length > 0 && (
                  <section className="space-y-2">
                    <h3 className="text-sm font-bold text-aqs-ink">
                      Hóa đơn liên quan ({historyQuery.data.resultingInvoices.length})
                    </h3>
                    <div className="space-y-2">
                      {historyQuery.data.resultingInvoices.map((child) => (
                        <div
                          key={child.invoiceId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-aqs-border bg-aqs-surface p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <CodeChip>{child.invoiceCode}</CodeChip>
                            <StatusBadge tone={child.invoiceType === 'REPLACEMENT' ? 'danger' : 'warning'}>
                              {invoiceTypeLabel(child.invoiceType)}
                            </StatusBadge>
                            <span className="font-mono text-aqs-ink-muted">
                              {child.invoiceSymbol ? `${child.invoiceSymbol} · ` : ''}
                              {child.providerInvoiceId || 'Chưa cấp mã'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 tabular-nums">
                            <strong className="text-aqs-ink">{formatVnd(child.totalAmount)}</strong>
                            <span className="text-aqs-ink-faint">
                              {child.signedAt ? formatDateTime(child.signedAt) : '—'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Notices (04/SS-HDDT & Adjustment/Replacement Notices) */}
                <section className="space-y-2">
                  <h3 className="text-sm font-bold text-aqs-ink">
                    Thông báo sai sót 04/SS-HĐĐT & Biên bản ({historyQuery.data.notices.length})
                  </h3>
                  {historyQuery.data.notices.length === 0 ? (
                    <p className="rounded-control border border-dashed border-aqs-border p-4 text-center text-xs text-aqs-ink-faint">
                      Chưa phát sinh thông báo sai sót hoặc biên bản điều chỉnh/thay thế nào.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {historyQuery.data.notices.map((notice) => {
                        const actMeta = noticeActionLabel(notice.actionType)
                        const taxMeta = taxStatusMeta(notice.taxAuthorityStatus)
                        return (
                          <article
                            key={notice.noticeId}
                            className="space-y-1.5 rounded-control border border-aqs-border bg-aqs-surface p-3.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <CodeChip>{notice.noticeCode}</CodeChip>
                                <StatusBadge tone={actMeta.tone}>{actMeta.label}</StatusBadge>
                                <StatusBadge tone={taxMeta.tone}>{taxMeta.label}</StatusBadge>
                              </div>
                              <span className="text-aqs-ink-faint">{formatDateTime(notice.createdAt)}</span>
                            </div>
                            {notice.legalReferenceText && (
                              <p className="font-medium text-aqs-ink">{notice.legalReferenceText}</p>
                            )}
                            <p className="text-aqs-ink-muted">
                              <strong>Lý do:</strong> {notice.errorReason}
                            </p>
                            <div className="flex flex-wrap gap-3 text-[11px] text-aqs-ink-faint">
                              {notice.providerReferenceId && (
                                <span>
                                  Mã tiếp nhận CQT: <strong className="font-mono text-aqs-ink">{notice.providerReferenceId}</strong>
                                </span>
                              )}
                              {notice.agreementDocNo && (
                                <span>
                                  Biên bản: <strong className="text-aqs-ink">{notice.agreementDocNo}</strong>
                                  {notice.agreementDate ? ` (${notice.agreementDate})` : ''}
                                </span>
                              )}
                              {notice.resultingInvoiceCode && (
                                <span>
                                  HĐ mới: <strong className="font-mono text-aqs-accent">{notice.resultingInvoiceCode}</strong>
                                </span>
                              )}
                              {notice.agreementFileUrl && (
                                <AccountingDocumentViewButton
                                  fileUrl={notice.agreementFileUrl}
                                  label="Xem bản scan Biên bản"
                                />
                              )}
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  )}
                </section>

                {/* Integration & Email Audit Logs */}
                <section className="space-y-2">
                  <h3 className="text-sm font-bold text-aqs-ink">
                    Nhật ký tích hợp Adapter & Email ({historyQuery.data.logs.length})
                  </h3>
                  {historyQuery.data.logs.length === 0 ? (
                    <p className="rounded-control border border-dashed border-aqs-border p-4 text-center text-xs text-aqs-ink-faint">
                      Chưa ghi nhận nhật ký tích hợp nào.
                    </p>
                  ) : (
                    <div className="overflow-x-auto rounded-control border border-aqs-border">
                      <table className="min-w-full border-collapse text-xs">
                        <thead className="border-b border-aqs-border bg-aqs-surface-subtle text-left text-aqs-ink-faint">
                          <tr>
                            <th className="px-3 py-2 font-semibold">Thời gian</th>
                            <th className="px-3 py-2 font-semibold">Thao tác</th>
                            <th className="px-3 py-2 font-semibold">Nhà cung cấp</th>
                            <th className="px-3 py-2 font-semibold">Trạng thái</th>
                            <th className="px-3 py-2 font-semibold">Chi tiết</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-aqs-divider">
                          {historyQuery.data.logs.map((entry) => (
                            <tr key={entry.logId}>
                              <td className="whitespace-nowrap px-3 py-2 tabular-nums text-aqs-ink-muted">
                                {formatDateTime(entry.createdAt)}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2 font-semibold text-aqs-ink">
                                {logActionLabel(entry.actionName)}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2 font-mono text-aqs-ink-muted">
                                {entry.providerCode}
                              </td>
                              <td className="whitespace-nowrap px-3 py-2">
                                <StatusBadge tone={entry.status === 'SUCCESS' ? 'positive' : 'danger'}>
                                  {entry.status === 'SUCCESS' ? 'Thành công' : 'Thất bại'}
                                </StatusBadge>
                              </td>
                              <td className="px-3 py-2 text-aqs-ink-muted">
                                {entry.errorMessage ? (
                                  <span className="text-aqs-danger">{entry.errorMessage}</span>
                                ) : entry.responseSummary ? (
                                  <span className="font-mono text-[11px]">
                                    {Object.entries(entry.responseSummary)
                                      .slice(0, 3)
                                      .map(([k, v]) => `${k}=${String(v)}`)
                                      .join(' · ')}
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            ) : null}

            <div className="flex justify-end border-t border-aqs-border pt-4">
              <Button type="button" variant="primary" onClick={closeActiveModal}>
                Đóng
              </Button>
            </div>
          </div>
        </ManagementDialog>
      )}

      {/* MODAL 6: VIEW E-INVOICE QUICK SUMMARY */}
      {activeModal?.type === 'view' && (
        <ManagementDialog
          title={`Thông tin hóa đơn điện tử — ${activeModal.invoice.invoiceCode}`}
          onClose={closeActiveModal}
        >
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-aqs-positive">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              Đã liên kết hóa đơn điện tử
            </div>
            <dl className="grid grid-cols-1 gap-3 rounded-control border border-aqs-border bg-aqs-surface-subtle p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-aqs-ink-faint">Mã hóa đơn nội bộ</dt>
                <dd className="mt-0.5 font-mono font-semibold text-aqs-ink">{activeModal.invoice.invoiceCode}</dd>
              </div>
              <div>
                <dt className="text-xs text-aqs-ink-faint">Đơn hàng</dt>
                <dd className="mt-0.5 font-semibold text-aqs-ink">{activeModal.invoice.orderCode || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-aqs-ink-faint">Nhà cung cấp HĐĐT</dt>
                <dd className="mt-0.5 font-semibold text-aqs-ink">{activeModal.invoice.providerCode || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-aqs-ink-faint">Mã hóa đơn điện tử</dt>
                <dd className="mt-0.5 font-mono font-semibold text-aqs-ink">
                  {activeModal.invoice.providerInvoiceId || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-aqs-ink-faint">Ký hiệu hóa đơn</dt>
                <dd className="mt-0.5 font-mono text-aqs-ink">{activeModal.invoice.invoiceSymbol || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-aqs-ink-faint">Thời điểm ký số</dt>
                <dd className="mt-0.5 text-aqs-ink">
                  {activeModal.invoice.signedAt ? formatDateTime(activeModal.invoice.signedAt) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-aqs-ink-faint">Tổng tiền hóa đơn</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-aqs-ink">
                  {formatVnd(activeModal.invoice.totalAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-aqs-ink-faint">Hạn thanh toán</dt>
                <dd className="mt-0.5 text-aqs-ink">{activeModal.invoice.dueDate || '—'}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap justify-end gap-2 border-t border-aqs-border pt-4">
              <Button
                type="button"
                variant="secondary"
                icon={<History />}
                onClick={() => openHistoryModal(activeModal.invoice)}
              >
                Lịch sử & Nhật ký
              </Button>
              <Button
                type="button"
                variant="secondary"
                icon={<Mail />}
                onClick={() => openEmailModal(activeModal.invoice)}
              >
                Gửi Email
              </Button>
              {isAccountant && (
                <Button
                  type="button"
                  variant="danger-outline"
                  icon={<FileWarning />}
                  onClick={() => openComplianceModal(activeModal.invoice)}
                >
                  Xử lý sai sót
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                icon={<Printer />}
                loading={loadingPrintInvoiceId === activeModal.invoice.invoiceId}
                onClick={() => void openStoreInvoicePrint(activeModal.invoice)}
              >
                In hóa đơn cửa hàng
              </Button>
              <Link
                to={`/app/orders/${activeModal.invoice.orderId}`}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-control border border-aqs-border bg-aqs-surface px-3.5 text-xs font-medium text-aqs-ink hover:bg-aqs-surface-subtle"
              >
                Mở chi tiết đơn hàng
              </Link>
              <Button type="button" variant="primary" onClick={closeActiveModal}>
                Đóng
              </Button>
            </div>
          </div>
        </ManagementDialog>
      )}

      {printInvoiceData && (
        <SalesInvoicePrintModal
          data={printInvoiceData}
          onClose={() => setPrintInvoiceData(null)}
        />
      )}
    </ManagementPageShell>
  )
}
