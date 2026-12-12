import { useDeferredValue, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Banknote,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Landmark,
  Loader2,
  Paperclip,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../../features/iam/hooks/useAuth.ts'
import { normalizeApiError } from '../../shared/api/apiError.ts'
import { formatDateTime, formatVnd } from '../../shared/lib/money.ts'
import { CodeChip, Notice, StatusBadge, type StatusTone } from '../../shared/ui/Badge.tsx'
import { Button, IconButton, Tooltip } from '../../shared/ui/Button.tsx'
import { EmptyState, ErrorState, OPERATIONAL_TOAST_CLASS, ValidationSummary, type ValidationIssue } from '../../shared/ui/FeedbackStates.tsx'
import { ManagementDialog, ManagementForm, ManagementFormField, managementFieldClass } from '../../shared/ui/ManagementDialog.tsx'
import {
  ManagementFilterCard,
  ManagementFilterChip,
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
  ManagementSearch,
  ManagementSelect,
  ManagementStatCard,
  filterControlClass,
} from '../../shared/ui/ManagementPage.tsx'
import { ManagementPagination, ManagementTable, ManagementTableSkeleton, type ManagementTableColumn } from '../../shared/ui/ManagementTable.tsx'
import {
  useApprovePaymentVoucherMutation,
  useConfirmPaymentVoucherPaidMutation,
  useCreateCashAccountMutation,
  useCreatePaymentVoucherMutation,
  useGetCashAccountLedgerQuery,
  useGetCashAccountsQuery,
  useGetPaymentVoucherByIdQuery,
  useGetPaymentVoucherStatsQuery,
  useGetPaymentVouchersQuery,
  useGetRefundCandidatesQuery,
  useLazyGetPaymentVoucherByIdQuery,
  useRejectPaymentVoucherMutation,
  useSubmitPaymentVoucherMutation,
  useUpdateCashAccountMutation,
  useUpdatePaymentVoucherMutation,
  useVoidPaymentVoucherMutation,
} from '../../features/finance/api/paymentVoucherApi.ts'
import type {
  CashAccountResponse,
  CashAccountStatus,
  CashAccountType,
  CashLedgerEntryResponse,
  PayeeType,
  PaymentVoucherCategory,
  PaymentVoucherDetailResponse,
  PaymentVoucherListItemResponse,
  PaymentVoucherStatus,
  RefundCandidateResponse,
  VoucherPaymentMethod,
} from '../../features/finance/types/paymentVoucher.types.ts'
import {
  OfficialVoucherPrintModal,
  mapVoucherDetailToPrintData,
  type OfficialVoucherFormType,
} from '../../features/finance/components/OfficialVoucherPrintModal.tsx'
import {
  useLazyFetchAccountingDocumentBlobQuery,
  useUploadAccountingDocumentMutation,
} from '../../features/finance/api/accountingDocumentApi.ts'
import {
  useLazyFetchGoodsReceiptPdfBlobQuery,
  useLazyGetGoodsReceiptQuery,
} from '../../features/inventory/api/goodsReceiptApi.ts'

type ActiveTab = 'vouchers' | 'refunds' | 'ledger'

const OWNER_APPROVAL_THRESHOLD = 20_000_000

const CATEGORY_LABELS: Record<PaymentVoucherCategory, string> = {
  SUPPLIER_PAYMENT: 'Thanh toán NCC',
  CUSTOMER_REFUND: 'Hoàn tiền khách hàng',
  OPERATING_EXPENSE: 'Chi phí vận hành',
  FREIGHT_LANDED_COST: 'Chi phí vận chuyển',
  PETTY_CASH: 'Tiền mặt quỹ',
  INTERNAL_TRANSFER: 'Chuyển quỹ nội bộ',
}

const PAYEE_TYPE_LABELS: Record<PayeeType, string> = {
  SUPPLIER: 'Nhà cung cấp',
  CUSTOMER: 'Khách hàng',
  STAFF: 'Nhân viên',
  OTHER: 'Đối tượng khác',
}

const METHOD_LABELS: Record<VoucherPaymentMethod, string> = {
  CASH: 'Tiền mặt (111)',
  BANK_TRANSFER: 'Chuyển khoản NH (112)',
}

const STATUS_META: Record<PaymentVoucherStatus, { label: string; tone: StatusTone }> = {
  DRAFT: { label: 'Nháp', tone: 'neutral' },
  PENDING_APPROVAL: { label: 'Chờ phê duyệt', tone: 'warning' },
  APPROVED: { label: 'Đã duyệt · Chờ chi', tone: 'accent' },
  PAID: { label: 'Đã thực chi', tone: 'positive' },
  REJECTED: { label: 'Từ chối duyệt', tone: 'danger' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  VOIDED: { label: 'Đã đảo phiếu', tone: 'danger' },
}

function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `00000000-0000-4000-8000-${Date.now().toString(16).padStart(12, '0').slice(-12)}`
}

function formatShortDate(iso?: string | null) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
}

function getMonthBounds() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return { from: `${y}-${m}-01`, to: `${y}-${m}-${d}` }
}

interface AttachedDocFile {
  fileName: string
  originalFileName: string
}

interface GrnVoucherPrefillState {
  goodsReceiptId: string
  receiptCode: string
  receiptDate?: string
  supplierInvoiceNo?: string
  totalAmount: number
  poCode: string
  supplierId: string
  supplierName?: string
  supplierPhone?: string
}

const FILE_TOKEN_PREFIX = 'file:'

function parseAttachedDocRefs(raw?: string | null): { textRefs: string; files: AttachedDocFile[] } {
  if (!raw || !raw.trim()) return { textRefs: '', files: [] }
  const parts = raw.split(/\s*;\s*/).map((p) => p.trim()).filter(Boolean)
  const textParts: string[] = []
  const files: AttachedDocFile[] = []
  for (const part of parts) {
    if (part.startsWith(FILE_TOKEN_PREFIX)) {
      const rest = part.slice(FILE_TOKEN_PREFIX.length)
      const sepIdx = rest.indexOf('|')
      if (sepIdx > 0) {
        files.push({
          fileName: rest.slice(0, sepIdx).trim(),
          originalFileName: rest.slice(sepIdx + 1).trim() || rest.slice(0, sepIdx).trim(),
        })
      } else if (rest.trim()) {
        files.push({ fileName: rest.trim(), originalFileName: rest.trim() })
      }
    } else {
      textParts.push(part)
    }
  }
  return { textRefs: textParts.join(' ; '), files }
}

function serializeAttachedDocRefs(textRefs: string, files: AttachedDocFile[]): string {
  const parts: string[] = []
  const trimmedText = textRefs.trim()
  if (trimmedText) parts.push(trimmedText)
  for (const f of files) {
    parts.push(`${FILE_TOKEN_PREFIX}${f.fileName}|${f.originalFileName}`)
  }
  return parts.join(' ; ')
}

interface VoucherFormPrefill {
  mode: 'create' | 'edit'
  voucherId?: string
  voucherBook?: string
  voucherCategory: PaymentVoucherCategory
  payeeType: PayeeType
  supplierId?: string
  customerId?: string
  orderId?: string
  linkedRefundTransactionId?: string
  sourceGoodsReceiptId?: string
  sourceGrnCode?: string
  sourcePoCode?: string
  cashAccountId?: string
  targetCashAccountId?: string
  paymentMethod: VoucherPaymentMethod
  isPnlCounted: boolean
  voucherDate: string
  amount: string
  paymentDiscountAmount: string
  recipientName: string
  recipientAddress: string
  recipientBankName: string
  recipientBankAccount: string
  reason: string
  attachedDocCount: string
  attachedDocRefs: string
}

export function PaymentVouchersPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isShopOwner = roles.some((r) => ['SHOP_OWNER', 'ROLE_SHOP_OWNER'].includes(r.toUpperCase()))

  const [tab, setTab] = useState<ActiveTab>('vouchers')

  // Filters for Tab 1
  const [keyword, setKeyword] = useState('')
  const deferredKeyword = useDeferredValue(keyword.trim())
  const [statusFilter, setStatusFilter] = useState<'' | PaymentVoucherStatus>('')
  const [categoryFilter, setCategoryFilter] = useState<'' | PaymentVoucherCategory>('')
  const [cashAccountFilter, setCashAccountFilter] = useState('')
  const [pnlFilter, setPnlFilter] = useState<'' | 'true' | 'false'>('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [page, setPage] = useState(0)

  // Modals
  const [detailVoucherId, setDetailVoucherId] = useState<string | null>(null)
  const [formPrefill, setFormPrefill] = useState<VoucherFormPrefill | null>(null)
  const [printState, setPrintState] = useState<{
    formType: OfficialVoucherFormType
    voucher: PaymentVoucherDetailResponse
  } | null>(null)

  // Ledger state for Tab 3
  const monthBounds = useMemo(() => getMonthBounds(), [])
  const [selectedLedgerAccountId, setSelectedLedgerAccountId] = useState('')
  const [ledgerFrom, setLedgerFrom] = useState(monthBounds.from)
  const [ledgerTo, setLedgerTo] = useState(monthBounds.to)
  const [cashAccountModal, setCashAccountModal] = useState<{
    mode: 'create' | 'edit'
    account?: CashAccountResponse
  } | null>(null)

  // Queries
  const cashAccountsQuery = useGetCashAccountsQuery()
  const cashAccounts = useMemo(() => cashAccountsQuery.data ?? [], [cashAccountsQuery.data])
  const activeCashAccounts = useMemo(
    () => cashAccounts.filter((acc) => acc.status === 'ACTIVE'),
    [cashAccounts],
  )

  useEffect(() => {
    if (!selectedLedgerAccountId && cashAccounts.length > 0) {
      const def = cashAccounts.find((a) => a.isDefault) ?? cashAccounts[0]
      setSelectedLedgerAccountId(def.cashAccountId)
    }
  }, [cashAccounts, selectedLedgerAccountId])

  // Auto-open & prefill payment voucher form when navigated from a Purchase Order's Goods Receipt (GRN)
  const pendingGrnPrefill = (location.state as { grnPrefill?: GrnVoucherPrefillState } | null)?.grnPrefill
  useEffect(() => {
    if (!pendingGrnPrefill || cashAccountsQuery.isLoading) return
    const preferredAcc =
      activeCashAccounts.find((a) => a.accountType === 'BANK' && a.isDefault) ??
      activeCashAccounts.find((a) => a.accountType === 'BANK') ??
      activeCashAccounts[0]
    const invSuffix = pendingGrnPrefill.supplierInvoiceNo
      ? `, HĐ NCC: ${pendingGrnPrefill.supplierInvoiceNo}`
      : ''
    const refSummary = `${pendingGrnPrefill.receiptCode}${pendingGrnPrefill.supplierInvoiceNo ? ` · HĐ NCC: ${pendingGrnPrefill.supplierInvoiceNo}` : ''}`

    setTab('vouchers')
    setFormPrefill({
      mode: 'create',
      voucherBook: 'SQ-2026',
      voucherCategory: 'SUPPLIER_PAYMENT',
      payeeType: 'SUPPLIER',
      supplierId: pendingGrnPrefill.supplierId,
      sourceGoodsReceiptId: pendingGrnPrefill.goodsReceiptId,
      sourceGrnCode: pendingGrnPrefill.receiptCode,
      sourcePoCode: pendingGrnPrefill.poCode,
      cashAccountId: preferredAcc?.cashAccountId ?? '',
      paymentMethod: preferredAcc?.accountType === 'BANK' ? 'BANK_TRANSFER' : 'CASH',
      isPnlCounted: false,
      voucherDate: new Date().toISOString().slice(0, 10),
      amount: String(pendingGrnPrefill.totalAmount),
      paymentDiscountAmount: '0',
      recipientName: pendingGrnPrefill.supplierName || 'Nhà cung cấp',
      recipientAddress: pendingGrnPrefill.supplierPhone ? `SĐT: ${pendingGrnPrefill.supplierPhone}` : '',
      recipientBankName: '',
      recipientBankAccount: '',
      reason: `Thanh toán tiền nhập hàng theo phiếu nhập kho ${pendingGrnPrefill.receiptCode} (Đơn mua ${pendingGrnPrefill.poCode}${invSuffix})`,
      attachedDocCount: '1',
      attachedDocRefs: refSummary,
    })
    navigate(location.pathname, { replace: true, state: null })
  }, [pendingGrnPrefill, cashAccountsQuery.isLoading, activeCashAccounts, navigate, location.pathname])

  const statsQuery = useGetPaymentVoucherStatsQuery({
    ...(fromDate ? { from: fromDate } : {}),
    ...(toDate ? { to: toDate } : {}),
  })

  const vouchersQuery = useGetPaymentVouchersQuery({
    page,
    size: 20,
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(categoryFilter ? { voucherCategory: categoryFilter } : {}),
    ...(cashAccountFilter ? { cashAccountId: cashAccountFilter } : {}),
    ...(pnlFilter === 'true' ? { isPnlCounted: true } : pnlFilter === 'false' ? { isPnlCounted: false } : {}),
    ...(deferredKeyword ? { keyword: deferredKeyword } : {}),
    ...(fromDate ? { from: fromDate } : {}),
    ...(toDate ? { to: toDate } : {}),
    sortBy: 'voucherDate',
    direction: 'DESC',
  })

  const refundCandidatesQuery = useGetRefundCandidatesQuery()
  const ledgerQuery = useGetCashAccountLedgerQuery(
    { id: selectedLedgerAccountId, from: ledgerFrom, to: ledgerTo },
    { skip: !selectedLedgerAccountId || tab !== 'ledger' },
  )

  const [fetchVoucherDetail, fetchDetailState] = useLazyGetPaymentVoucherByIdQuery()

  const hasActiveFilters = Boolean(
    keyword.trim() || statusFilter || categoryFilter || cashAccountFilter || pnlFilter || fromDate || toDate,
  )

  function resetFilters() {
    setKeyword('')
    setStatusFilter('')
    setCategoryFilter('')
    setCashAccountFilter('')
    setPnlFilter('')
    setFromDate('')
    setToDate('')
    setPage(0)
  }

  function openCreateFresh() {
    const defaultCash = activeCashAccounts[0]
    setFormPrefill({
      mode: 'create',
      voucherBook: 'SQ-2026',
      voucherCategory: 'OPERATING_EXPENSE',
      payeeType: 'OTHER',
      cashAccountId: defaultCash?.cashAccountId ?? '',
      paymentMethod: defaultCash?.accountType === 'BANK' ? 'BANK_TRANSFER' : 'CASH',
      isPnlCounted: true,
      voucherDate: new Date().toISOString().slice(0, 10),
      amount: '',
      paymentDiscountAmount: '0',
      recipientName: '',
      recipientAddress: '',
      recipientBankName: '',
      recipientBankAccount: '',
      reason: '',
      attachedDocCount: '1',
      attachedDocRefs: '',
    })
  }

  function openCreateFromRefund(candidate: RefundCandidateResponse) {
    const preferBank = (candidate.paymentMethod ?? '').toUpperCase() !== 'CASH'
    const matchedAcc =
      activeCashAccounts.find((a) => a.accountType === (preferBank ? 'BANK' : 'CASH') && a.isDefault) ??
      activeCashAccounts.find((a) => a.accountType === (preferBank ? 'BANK' : 'CASH')) ??
      activeCashAccounts[0]

    setFormPrefill({
      mode: 'create',
      voucherBook: 'SQ-2026',
      voucherCategory: 'CUSTOMER_REFUND',
      payeeType: 'CUSTOMER',
      customerId: candidate.customerId ?? undefined,
      orderId: candidate.orderId ?? undefined,
      linkedRefundTransactionId: candidate.refundTransactionId,
      cashAccountId: matchedAcc?.cashAccountId ?? '',
      paymentMethod: preferBank ? 'BANK_TRANSFER' : 'CASH',
      isPnlCounted: false,
      voucherDate: new Date().toISOString().slice(0, 10),
      amount: String(candidate.amount),
      paymentDiscountAmount: '0',
      recipientName: candidate.customerName || 'Khách hàng',
      recipientAddress: candidate.customerPhone ? `SĐT: ${candidate.customerPhone}` : '',
      recipientBankName: '',
      recipientBankAccount: '',
      reason:
        candidate.description?.trim() ||
        `Chi hoàn tiền khách hàng đơn ${candidate.orderCode || candidate.transactionCode}`,
      attachedDocCount: '1',
      attachedDocRefs: candidate.transactionCode,
    })
  }

  function openEditFromDetail(v: PaymentVoucherDetailResponse) {
    setDetailVoucherId(null)
    setFormPrefill({
      mode: 'edit',
      voucherId: v.voucherId,
      voucherBook: v.voucherBook ?? 'SQ-2026',
      voucherCategory: v.voucherCategory,
      payeeType: v.payeeType,
      supplierId: v.supplierId ?? undefined,
      customerId: v.customerId ?? undefined,
      orderId: v.orderId ?? undefined,
      linkedRefundTransactionId: v.linkedRefundTransactionId ?? undefined,
      cashAccountId: v.cashAccountId,
      targetCashAccountId: v.targetCashAccountId ?? undefined,
      paymentMethod: v.paymentMethod,
      isPnlCounted: Boolean(v.isPnlCounted),
      voucherDate: v.voucherDate,
      amount: String(v.amount),
      paymentDiscountAmount: String(v.paymentDiscountAmount ?? 0),
      recipientName: v.recipientName,
      recipientAddress: v.recipientAddress ?? '',
      recipientBankName: v.recipientBankName ?? '',
      recipientBankAccount: v.recipientBankAccount ?? '',
      reason: v.reason,
      attachedDocCount: String(v.attachedDocCount ?? 0),
      attachedDocRefs: v.attachedDocRefs ?? '',
    })
  }

  async function handleQuickPrint(row: PaymentVoucherListItemResponse) {
    try {
      const detail = await fetchVoucherDetail(row.voucherId).unwrap()
      const defaultForm: OfficialVoucherFormType =
        detail.status === 'APPROVED' || detail.status === 'PAID' || detail.status === 'VOIDED'
          ? detail.paymentMethod === 'CASH'
            ? '02-TT'
            : 'UNC'
          : '05-TT'
      setPrintState({ formType: defaultForm, voucher: detail })
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  const stats = statsQuery.data
  const vouchers = vouchersQuery.data?.items ?? []
  const refundCandidates = refundCandidatesQuery.data ?? []

  const voucherColumns: ManagementTableColumn<PaymentVoucherListItemResponse>[] = [
    {
      key: 'code',
      header: 'Số chứng từ & Ngày',
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <CodeChip>{row.voucherCode}</CodeChip>
            {row.officialFormType && (
              <span className="rounded-chip border border-aqs-border bg-aqs-surface-subtle px-1.5 py-0.5 text-[11px] font-semibold text-aqs-ink-muted">
                {row.officialFormType}
              </span>
            )}
          </div>
          <div className="text-xs tabular-nums text-aqs-ink-faint">
            Ngày {formatShortDate(row.voucherDate)}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Phân loại & Hạch toán',
      cell: (row) => (
        <div className="space-y-1">
          <div className="font-semibold text-aqs-ink">{CATEGORY_LABELS[row.voucherCategory]}</div>
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge tone={row.isPnlCounted ? 'accent' : 'neutral'}>
              {row.isPnlCounted ? 'Hạch toán KQHĐKD' : 'Công nợ / Chuyển quỹ'}
            </StatusBadge>
            <span className="font-mono text-[11px] text-aqs-ink-faint">
              Nợ {row.debitAccount ?? '—'} / Có {row.creditAccount ?? '—'}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'recipient',
      header: 'Người nhận & Tài khoản chi',
      cell: (row) => (
        <div className="max-w-[260px] space-y-0.5">
          <div className="truncate font-semibold text-aqs-ink" title={row.recipientName}>
            {row.recipientName}
          </div>
          <div className="truncate text-xs text-aqs-ink-muted" title={row.reason}>
            {row.reason}
          </div>
          <div className="text-[11px] text-aqs-ink-faint">
            {row.cashAccountCode ? `${row.cashAccountCode} · ` : ''}
            {row.cashAccountName ?? METHOD_LABELS[row.paymentMethod]}
            {row.targetCashAccountName ? ` → ${row.targetCashAccountName}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Số tiền chi',
      align: 'right',
      cell: (row) => {
        const needsOwner = Boolean(row.requiresOwnerApproval) || row.amount > OWNER_APPROVAL_THRESHOLD
        return (
          <div className="space-y-1">
            <div className="font-bold tabular-nums text-aqs-ink">{formatVnd(row.amount)}</div>
            {needsOwner && (
              <StatusBadge tone="warning">&gt; 20tr · Chủ CH duyệt</StatusBadge>
            )}
            {(row.paymentDiscountAmount ?? 0) > 0 && (
              <div className="text-[11px] tabular-nums text-aqs-positive">
                CK: {formatVnd(row.paymentDiscountAmount)}
              </div>
            )}
          </div>
        )
      },
    },
    {
      key: 'status',
      header: 'Trạng thái',
      cell: (row) => {
        const meta = STATUS_META[row.status] ?? { label: row.status, tone: 'neutral' as StatusTone }
        return (
          <div className="space-y-1">
            <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
            {row.createdByName && (
              <div className="text-[11px] text-aqs-ink-faint">Lập: {row.createdByName}</div>
            )}
          </div>
        )
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<Eye />}
            onClick={() => setDetailVoucherId(row.voucherId)}
          >
            Chi tiết
          </Button>
          <IconButton
            label="In chứng từ"
            icon={<Printer />}
            tone="accent"
            size="sm"
            disabled={fetchDetailState.isFetching}
            onClick={() => void handleQuickPrint(row)}
          />
        </div>
      ),
    },
  ]

  const refundColumns: ManagementTableColumn<RefundCandidateResponse>[] = [
    {
      key: 'tx',
      header: 'Mã giao dịch & Đơn hàng',
      cell: (row) => (
        <div className="space-y-1">
          <CodeChip>{row.transactionCode}</CodeChip>
          <div className="text-xs font-medium text-aqs-ink-muted">
            Đơn: <span className="font-mono font-semibold">{row.orderCode ?? '—'}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Khách hàng',
      cell: (row) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-aqs-ink">{row.customerName ?? 'Khách hàng'}</div>
          <div className="text-xs text-aqs-ink-faint">
            {row.customerCode ?? ''} {row.customerPhone ? `· ${row.customerPhone}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'desc',
      header: 'Nội dung & Ngày ghi nhận',
      cell: (row) => (
        <div className="max-w-[300px] space-y-0.5">
          <div className="text-xs text-aqs-ink">{row.description || 'Hoàn tiền khách hàng'}</div>
          <div className="text-[11px] text-aqs-ink-faint">
            {formatDateTime(row.transactionDate)}
            {row.createdByName ? ` · Tạo bởi ${row.createdByName}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Số tiền phải hoàn',
      align: 'right',
      cell: (row) => (
        <div className="space-y-0.5">
          <div className="font-bold tabular-nums text-aqs-danger">{formatVnd(row.amount)}</div>
          <div className="text-[11px] text-aqs-ink-faint">{row.paymentMethod ?? 'BANK_TRANSFER'}</div>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Thao tác',
      align: 'right',
      cell: (row) => (
        <Button
          type="button"
          variant="primary"
          size="sm"
          icon={<Plus />}
          onClick={() => openCreateFromRefund(row)}
        >
          Lập phiếu chi hoàn tiền
        </Button>
      ),
    },
  ]

  const ledgerColumns: ManagementTableColumn<CashLedgerEntryResponse>[] = [
    {
      key: 'date',
      header: 'Ngày ghi sổ',
      cell: (row) => <span className="tabular-nums text-aqs-ink">{formatShortDate(row.entryDate)}</span>,
    },
    {
      key: 'doc',
      header: 'Số chứng từ',
      cell: (row) => (
        <div className="space-y-0.5">
          <CodeChip tone={row.direction === 'INFLOW' ? 'accent' : 'neutral'}>{row.documentCode}</CodeChip>
          <div className="text-[11px] text-aqs-ink-faint">{row.sourceType}</div>
        </div>
      ),
    },
    {
      key: 'counterparty',
      header: 'Đối tượng & Diễn giải',
      cell: (row) => (
        <div className="max-w-[300px] space-y-0.5">
          <div className="font-semibold text-aqs-ink">{row.counterpartyName || '—'}</div>
          <div className="truncate text-xs text-aqs-ink-muted" title={row.description ?? ''}>
            {row.description || '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'accounts',
      header: 'Định khoản',
      cell: (row) => (
        <span className="font-mono text-xs text-aqs-ink-muted">
          Nợ {row.debitAccount ?? '—'} / Có {row.creditAccount ?? '—'}
        </span>
      ),
    },
    {
      key: 'inflow',
      header: 'Thu (Nợ)',
      align: 'right',
      cell: (row) => (
        <span className="font-semibold tabular-nums text-aqs-positive">
          {row.inflowAmount > 0 ? formatVnd(row.inflowAmount) : '—'}
        </span>
      ),
    },
    {
      key: 'outflow',
      header: 'Chi (Có)',
      align: 'right',
      cell: (row) => (
        <span className="font-semibold tabular-nums text-aqs-danger">
          {row.outflowAmount > 0 ? formatVnd(row.outflowAmount) : '—'}
        </span>
      ),
    },
    {
      key: 'balance',
      header: 'Số dư lũy kế',
      align: 'right',
      cell: (row) => (
        <span className="font-bold tabular-nums text-aqs-ink">{formatVnd(row.runningBalance)}</span>
      ),
    },
  ]

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        group="Tài chính & Kế toán"
        breadcrumb="Phiếu chi & Sổ quỹ"
        title="Quản lý Phiếu chi, Đề nghị chi & Sổ quỹ"
        description="Quy trình Đề nghị thanh toán (05-TT) → Phê duyệt → Thực chi (02-TT / UNC), chi hoàn tiền khách hàng và đối soát Sổ quỹ S07-DN / S08-DN."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isShopOwner && tab === 'ledger' && (
              <Button
                type="button"
                variant="secondary"
                icon={<Landmark />}
                onClick={() => setCashAccountModal({ mode: 'create' })}
              >
                Thêm tài khoản quỹ
              </Button>
            )}
            <Button type="button" variant="primary" icon={<Plus />} onClick={openCreateFresh}>
              Tạo phiếu chi / Đề nghị chi
            </Button>
          </div>
        }
      />

      {/* KPI Cards */}
      <section aria-label="Thống kê phiếu chi và quỹ" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <ManagementStatCard
          label="Phiếu nháp (DRAFT)"
          value={stats?.draftCount}
          loading={statsQuery.isLoading}
          tone="accent"
          active={tab === 'vouchers' && statusFilter === 'DRAFT'}
          onClick={() => {
            setTab('vouchers')
            setStatusFilter(statusFilter === 'DRAFT' ? '' : 'DRAFT')
            setPage(0)
          }}
        />
        <ManagementStatCard
          label="Chờ phê duyệt"
          value={stats?.pendingApprovalCount}
          loading={statsQuery.isLoading}
          tone="warning"
          active={tab === 'vouchers' && statusFilter === 'PENDING_APPROVAL'}
          onClick={() => {
            setTab('vouchers')
            setStatusFilter(statusFilter === 'PENDING_APPROVAL' ? '' : 'PENDING_APPROVAL')
            setPage(0)
          }}
        />
        <ManagementStatCard
          label="Đã duyệt · Chờ chi"
          value={stats?.approvedAwaitPaymentCount}
          loading={statsQuery.isLoading}
          tone="accent"
          active={tab === 'vouchers' && statusFilter === 'APPROVED'}
          onClick={() => {
            setTab('vouchers')
            setStatusFilter(statusFilter === 'APPROVED' ? '' : 'APPROVED')
            setPage(0)
          }}
        />
        <ManagementStatCard
          label="Đã chi trong kỳ"
          value={stats?.paidInPeriodCount}
          loading={statsQuery.isLoading}
          tone="positive"
          active={tab === 'vouchers' && statusFilter === 'PAID'}
          onClick={() => {
            setTab('vouchers')
            setStatusFilter(statusFilter === 'PAID' ? '' : 'PAID')
            setPage(0)
          }}
        />
        <ManagementStatCard
          label="Hoàn tiền khách chờ chi"
          value={stats?.pendingRefundCandidatesCount}
          loading={statsQuery.isLoading}
          tone={
            (stats?.pendingRefundCandidatesCount ?? 0) > 0 || (stats?.lowBalanceAccountsCount ?? 0) > 0
              ? 'danger'
              : 'positive'
          }
          active={tab === 'refunds'}
          onClick={() => setTab('refunds')}
        />
      </section>

      {stats && (
        <div className="grid gap-2.5 rounded-card border border-aqs-border bg-aqs-surface px-4 py-3 text-xs text-aqs-ink-muted sm:grid-cols-2 lg:grid-cols-4">
          <div>
            Chờ duyệt: <strong className="tabular-nums text-aqs-ink">{formatVnd(stats.pendingApprovalAmount)}</strong>
          </div>
          <div>
            Chờ thực chi: <strong className="tabular-nums text-aqs-ink">{formatVnd(stats.approvedAwaitPaymentAmount)}</strong>
          </div>
          <div>
            Tổng thực chi (ngoài nội bộ):{' '}
            <strong className="tabular-nums text-aqs-ink">{formatVnd(stats.paidInPeriodAmount)}</strong> · Chi phí KQHĐKD:{' '}
            <strong className="tabular-nums text-aqs-accent-hover">{formatVnd(stats.paidPnlExpenseAmount)}</strong>
          </div>
          <div>
            Hoàn tiền chờ chi:{' '}
            <strong className="tabular-nums text-aqs-danger">{formatVnd(stats.pendingRefundCandidatesAmount)}</strong>
            {stats.lowBalanceAccountsCount > 0 && (
              <span className="ml-2 font-semibold text-aqs-warning">
                · {stats.lowBalanceAccountsCount} quỹ dưới ngưỡng cảnh báo
              </span>
            )}
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Phân hệ Phiếu chi và Sổ quỹ"
        className="flex flex-wrap gap-2 border-b border-aqs-border pb-2"
      >
        {(
          [
            { id: 'vouchers', label: 'Phiếu chi & Đề nghị chi', icon: <FileText className="h-4 w-4" /> },
            {
              id: 'refunds',
              label: `Hoàn tiền khách chờ chi (${refundCandidates.length})`,
              icon: <RotateCcw className="h-4 w-4" />,
            },
            {
              id: 'ledger',
              label: 'Sổ quỹ Tiền mặt & Ngân hàng (S07-DN / S08-DN)',
              icon: <BookOpen className="h-4 w-4" />,
            },
          ] as const
        ).map((item) => {
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-control border px-3.5 text-sm font-semibold transition-colors ${
                active
                  ? 'border-aqs-accent bg-aqs-accent text-white'
                  : 'border-aqs-border bg-aqs-surface text-aqs-ink-muted hover:bg-aqs-surface-subtle hover:text-aqs-ink'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          )
        })}
      </div>

      {/* TAB 1: Phiếu chi & Đề nghị chi */}
      {tab === 'vouchers' && (
        <>
          <ManagementFilterCard
            headingId="pv-filter-heading"
            title="Tìm kiếm & Lọc chứng từ chi"
            hasActiveFilters={hasActiveFilters}
            onReset={resetFilters}
            resultCount={
              vouchersQuery.data
                ? `Tìm thấy ${vouchersQuery.data.totalElements.toLocaleString('vi-VN')} chứng từ`
                : undefined
            }
            summaryChips={
              <>
                {statusFilter && <ManagementFilterChip>Trạng thái: {STATUS_META[statusFilter].label}</ManagementFilterChip>}
                {categoryFilter && <ManagementFilterChip>Loại: {CATEGORY_LABELS[categoryFilter]}</ManagementFilterChip>}
                {pnlFilter && (
                  <ManagementFilterChip>
                    {pnlFilter === 'true' ? 'Hạch toán KQHĐKD' : 'Công nợ / Chuyển quỹ'}
                  </ManagementFilterChip>
                )}
              </>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <ManagementSearch
                id="pv-keyword"
                label="Từ khóa"
                value={keyword}
                onChange={(val) => {
                  setKeyword(val)
                  setPage(0)
                }}
                placeholder="Số chứng từ, người nhận, lý do, mã tham chiếu..."
                className="lg:col-span-2"
              />
              <ManagementSelect
                id="pv-status"
                label="Trạng thái"
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val as '' | PaymentVoucherStatus)
                  setPage(0)
                }}
              >
                <option value="">Tất cả trạng thái</option>
                {(Object.keys(STATUS_META) as PaymentVoucherStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {STATUS_META[st].label}
                  </option>
                ))}
              </ManagementSelect>
              <ManagementSelect
                id="pv-category"
                label="Loại chi"
                value={categoryFilter}
                onChange={(val) => {
                  setCategoryFilter(val as '' | PaymentVoucherCategory)
                  setPage(0)
                }}
              >
                <option value="">Tất cả loại chi</option>
                {(Object.keys(CATEGORY_LABELS) as PaymentVoucherCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </ManagementSelect>
              <ManagementSelect
                id="pv-account"
                label="Tài khoản quỹ"
                value={cashAccountFilter}
                onChange={(val) => {
                  setCashAccountFilter(val)
                  setPage(0)
                }}
              >
                <option value="">Tất cả tài khoản</option>
                {cashAccounts.map((acc) => (
                  <option key={acc.cashAccountId} value={acc.cashAccountId}>
                    {acc.accountCode} · {acc.accountName}
                  </option>
                ))}
              </ManagementSelect>
              <ManagementSelect
                id="pv-pnl"
                label="Hạch toán KQHĐKD"
                value={pnlFilter}
                onChange={(val) => {
                  setPnlFilter(val as '' | 'true' | 'false')
                  setPage(0)
                }}
              >
                <option value="">Tất cả</option>
                <option value="true">Hạch toán KQHĐKD (641/642)</option>
                <option value="false">Công nợ / Chuyển quỹ</option>
              </ManagementSelect>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="min-w-0">
                <label htmlFor="pv-from" className="mb-1.5 block text-xs font-semibold leading-none text-aqs-ink-muted">
                  Từ ngày chứng từ
                </label>
                <input
                  id="pv-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value)
                    setPage(0)
                  }}
                  className={filterControlClass}
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="pv-to" className="mb-1.5 block text-xs font-semibold leading-none text-aqs-ink-muted">
                  Đến ngày chứng từ
                </label>
                <input
                  id="pv-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value)
                    setPage(0)
                  }}
                  className={filterControlClass}
                />
              </div>
            </div>
          </ManagementFilterCard>

          <ManagementPanel
            headingId="pv-list-heading"
            title="Danh sách Phiếu chi & Đề nghị thanh toán"
            description="Phiếu trên 20.000.000 ₫ hoặc phiếu do chính Kế toán lập yêu cầu Chủ cửa hàng (SHOP_OWNER) phê duyệt trước khi xuất quỹ."
            refreshing={vouchersQuery.isFetching && !vouchersQuery.isLoading}
            busy={vouchersQuery.isFetching}
            headerActions={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<RefreshCw />}
                onClick={() => void vouchersQuery.refetch()}
              >
                Làm mới
              </Button>
            }
          >
            {vouchersQuery.isLoading ? (
              <ManagementTableSkeleton rows={6} columns={6} />
            ) : vouchersQuery.isError ? (
              <ErrorState
                sectionLabel="Phiếu chi & Đề nghị chi"
                title="Không thể tải danh sách chứng từ chi"
                message={normalizeApiError(vouchersQuery.error).message}
                retrying={vouchersQuery.isFetching}
                onRetry={() => void vouchersQuery.refetch()}
              />
            ) : vouchers.length === 0 ? (
              <EmptyState
                title="Chưa có chứng từ chi phù hợp"
                description="Không tìm thấy phiếu chi hoặc đề nghị thanh toán nào khớp bộ lọc hiện tại."
                search={keyword}
                hasFilters={hasActiveFilters}
                onClearSearch={() => setKeyword('')}
                onResetFilters={resetFilters}
              />
            ) : (
              <>
                <ManagementTable
                  labelledBy="pv-list-heading"
                  columns={voucherColumns}
                  rows={vouchers}
                  rowKey={(row) => row.voucherId}
                  emptyMessage="Không có dữ liệu."
                />
                {vouchersQuery.data && (
                  <ManagementPagination
                    page={vouchersQuery.data.page}
                    totalPages={vouchersQuery.data.totalPages}
                    totalElements={vouchersQuery.data.totalElements}
                    shownCount={vouchers.length}
                    noun="chứng từ"
                    disabled={vouchersQuery.isFetching}
                    onPageChange={setPage}
                  />
                )}
              </>
            )}
          </ManagementPanel>
        </>
      )}

      {/* TAB 2: Hoàn tiền khách chờ chi */}
      {tab === 'refunds' && (
        <ManagementPanel
          headingId="pv-refund-heading"
          title="Khoản hoàn tiền khách hàng chờ xuất quỹ"
          description="Các giao dịch hoàn tiền phát sinh từ Yêu cầu đổi/hủy đơn hàng (UC-11.8/11.9) hoặc đơn online bị từ chối chưa có phiếu chi hoạt động."
          refreshing={refundCandidatesQuery.isFetching && !refundCandidatesQuery.isLoading}
          busy={refundCandidatesQuery.isFetching}
          headerActions={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<RefreshCw />}
              onClick={() => void refundCandidatesQuery.refetch()}
            >
              Làm mới
            </Button>
          }
        >
          {refundCandidatesQuery.isLoading ? (
            <ManagementTableSkeleton rows={5} columns={5} />
          ) : refundCandidatesQuery.isError ? (
            <ErrorState
              sectionLabel="Hoàn tiền chờ chi"
              title="Không thể tải danh sách hoàn tiền chờ chi"
              message={normalizeApiError(refundCandidatesQuery.error).message}
              retrying={refundCandidatesQuery.isFetching}
              onRetry={() => void refundCandidatesQuery.refetch()}
            />
          ) : refundCandidates.length === 0 ? (
            <EmptyState
              title="Không có khoản hoàn tiền nào đang chờ lập phiếu chi"
              description="Mọi giao dịch hoàn tiền khách hàng đã được lập phiếu chi hoặc xử lý xong."
            />
          ) : (
            <ManagementTable
              labelledBy="pv-refund-heading"
              columns={refundColumns}
              rows={refundCandidates}
              rowKey={(row) => row.refundTransactionId}
              emptyMessage="Không có khoản hoàn tiền nào chờ chi."
            />
          )}
        </ManagementPanel>
      )}

      {/* TAB 3: Sổ quỹ Tiền mặt & Ngân hàng */}
      {tab === 'ledger' && (
        <div className="space-y-4">
          <section aria-label="Danh sách tài khoản quỹ và ngân hàng" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cashAccounts.map((acc) => {
              const selected = acc.cashAccountId === selectedLedgerAccountId
              return (
                <article
                  key={acc.cashAccountId}
                  onClick={() => setSelectedLedgerAccountId(acc.cashAccountId)}
                  className={`cursor-pointer rounded-card border p-4 transition-colors ${
                    selected
                      ? 'border-aqs-accent bg-aqs-accent-soft/60 ring-1 ring-inset ring-aqs-accent'
                      : 'border-aqs-border bg-aqs-surface hover:border-aqs-border-strong'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-aqs-accent-hover">
                          {acc.accountType === 'CASH' ? (
                            <Banknote className="h-3.5 w-3.5" />
                          ) : (
                            <Building2 className="h-3.5 w-3.5" />
                          )}
                          {acc.accountCode}
                        </span>
                        {acc.isDefault && <StatusBadge tone="accent">Mặc định</StatusBadge>}
                        <StatusBadge tone={acc.status === 'ACTIVE' ? 'positive' : 'neutral'}>
                          {acc.status === 'ACTIVE' ? 'Hoạt động' : 'Ngưng'}
                        </StatusBadge>
                      </div>
                      <h3 className="mt-1 truncate text-sm font-bold text-aqs-ink">{acc.accountName}</h3>
                      {acc.accountType === 'BANK' && (
                        <p className="mt-0.5 truncate text-xs text-aqs-ink-faint">
                          {acc.bankName || 'Ngân hàng'} · STK: {acc.bankAccountNo || '—'}
                        </p>
                      )}
                    </div>
                    {isShopOwner && (
                      <Button
                        type="button"
                        variant="quiet"
                        size="sm"
                        icon={<Edit3 />}
                        onClick={(e) => {
                          e.stopPropagation()
                          setCashAccountModal({ mode: 'edit', account: acc })
                        }}
                      >
                        Sửa
                      </Button>
                    )}
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-2 border-t border-aqs-divider pt-2.5">
                    <div>
                      <div className="text-[11px] font-semibold text-aqs-ink-faint">Số dư hiện tại</div>
                      <div className="text-lg font-bold tabular-nums text-aqs-ink">
                        {formatVnd(acc.currentBalance)}
                      </div>
                    </div>
                    <div className="text-right">
                      {acc.lowBalanceAlert ? (
                        <StatusBadge tone="danger">Tồn quỹ thấp (&le; {formatVnd(acc.minAlertBalance)})</StatusBadge>
                      ) : (
                        <span className="text-[11px] text-aqs-ink-faint">
                          Ngưỡng: {formatVnd(acc.minAlertBalance)}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </section>

          <ManagementPanel
            headingId="pv-ledger-heading"
            title={
              ledgerQuery.data
                ? `Sổ quỹ ${ledgerQuery.data.ledgerBookCode} · ${ledgerQuery.data.account.accountCode} — ${ledgerQuery.data.account.accountName}`
                : 'Sổ quỹ chi tiết theo kỳ'
            }
            description="Hiển thị đầy đủ số dư đầu kỳ, tổng thu từ giao dịch đã xác minh, tổng chi từ phiếu đã thực chi và số dư lũy kế."
            refreshing={ledgerQuery.isFetching && !ledgerQuery.isLoading}
            busy={ledgerQuery.isFetching}
            headerActions={
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  aria-label="Từ ngày sổ quỹ"
                  value={ledgerFrom}
                  onChange={(e) => setLedgerFrom(e.target.value)}
                  className="h-9 rounded-control border border-aqs-border-strong bg-aqs-surface px-2.5 text-xs text-aqs-ink"
                />
                <span className="text-xs text-aqs-ink-faint">→</span>
                <input
                  type="date"
                  aria-label="Đến ngày sổ quỹ"
                  value={ledgerTo}
                  onChange={(e) => setLedgerTo(e.target.value)}
                  className="h-9 rounded-control border border-aqs-border-strong bg-aqs-surface px-2.5 text-xs text-aqs-ink"
                />
              </div>
            }
          >
            {!selectedLedgerAccountId ? (
              <EmptyState
                title="Chưa chọn tài khoản quỹ"
                description="Chọn một tài khoản tiền mặt hoặc ngân hàng ở trên để xem sổ quỹ."
              />
            ) : ledgerQuery.isLoading ? (
              <ManagementTableSkeleton rows={6} columns={7} />
            ) : ledgerQuery.isError ? (
              <ErrorState
                sectionLabel="Sổ quỹ"
                title="Không thể tải sổ quỹ tài khoản"
                message={normalizeApiError(ledgerQuery.error).message}
                retrying={ledgerQuery.isFetching}
                onRetry={() => void ledgerQuery.refetch()}
              />
            ) : ledgerQuery.data ? (
              <>
                <div className="grid gap-3 border-b border-aqs-border bg-aqs-surface-subtle px-5 py-3.5 sm:grid-cols-4">
                  <div>
                    <div className="text-xs font-semibold text-aqs-ink-faint">Số dư đầu kỳ</div>
                    <div className="mt-0.5 text-base font-bold tabular-nums text-aqs-ink">
                      {formatVnd(ledgerQuery.data.openingBalance)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-aqs-ink-faint">Tổng thu trong kỳ</div>
                    <div className="mt-0.5 text-base font-bold tabular-nums text-aqs-positive">
                      +{formatVnd(ledgerQuery.data.totalInflow)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-aqs-ink-faint">Tổng chi trong kỳ</div>
                    <div className="mt-0.5 text-base font-bold tabular-nums text-aqs-danger">
                      -{formatVnd(ledgerQuery.data.totalOutflow)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-aqs-ink-faint">Số dư cuối kỳ</div>
                    <div className="mt-0.5 text-base font-bold tabular-nums text-aqs-accent-hover">
                      {formatVnd(ledgerQuery.data.closingBalance)}
                    </div>
                  </div>
                </div>

                {ledgerQuery.data.entries.length === 0 ? (
                  <EmptyState
                    title="Không có phát sinh trong kỳ đã chọn"
                    description="Thử mở rộng khoảng ngày để xem các giao dịch thu/chi trước đó."
                  />
                ) : (
                  <ManagementTable
                    labelledBy="pv-ledger-heading"
                    columns={ledgerColumns}
                    rows={ledgerQuery.data.entries}
                    rowKey={(row) => `${row.sourceType}-${row.entryId}-${row.direction}`}
                    emptyMessage="Không có phát sinh trong kỳ."
                  />
                )}
              </>
            ) : null}
          </ManagementPanel>
        </div>
      )}

      {/* Create / Edit Voucher Modal */}
      {formPrefill && (
        <VoucherFormModal
          prefill={formPrefill}
          activeCashAccounts={activeCashAccounts}
          isShopOwner={isShopOwner}
          onClose={() => setFormPrefill(null)}
          onSaved={(saved) => {
            setFormPrefill(null)
            setDetailVoucherId(saved.voucherId)
          }}
        />
      )}

      {/* Detail Modal */}
      {detailVoucherId && (
        <VoucherDetailModal
          voucherId={detailVoucherId}
          currentUserId={user?.id}
          isShopOwner={isShopOwner}
          onClose={() => setDetailVoucherId(null)}
          onEditDraft={openEditFromDetail}
          onPrint={(formType, voucher) => setPrintState({ formType, voucher })}
        />
      )}

      {/* Cash Account Modal */}
      {cashAccountModal && (
        <CashAccountModal
          mode={cashAccountModal.mode}
          account={cashAccountModal.account}
          onClose={() => setCashAccountModal(null)}
        />
      )}

      {/* Official Print Modal */}
      {printState && (
        <OfficialVoucherPrintModal
          formType={printState.formType}
          data={mapVoucherDetailToPrintData(printState.voucher)}
          onClose={() => setPrintState(null)}
        />
      )}
    </ManagementPageShell>
  )
}

function VoucherFormModal({
  prefill,
  activeCashAccounts,
  isShopOwner,
  onClose,
  onSaved,
}: {
  prefill: VoucherFormPrefill
  activeCashAccounts: CashAccountResponse[]
  isShopOwner: boolean
  onClose: () => void
  onSaved: (voucher: PaymentVoucherDetailResponse) => void
}) {
  const [idempotencyKey] = useState(() => createIdempotencyKey())
  const [voucherBook, setVoucherBook] = useState(prefill.voucherBook ?? 'SQ-2026')
  const [voucherCategory, setVoucherCategory] = useState<PaymentVoucherCategory>(prefill.voucherCategory)
  const [payeeType, setPayeeType] = useState<PayeeType>(prefill.payeeType)
  const [cashAccountId, setCashAccountId] = useState(prefill.cashAccountId ?? '')
  const [targetCashAccountId, setTargetCashAccountId] = useState(prefill.targetCashAccountId ?? '')
  const [paymentMethod, setPaymentMethod] = useState<VoucherPaymentMethod>(prefill.paymentMethod)
  const [isPnlCounted, setIsPnlCounted] = useState(prefill.isPnlCounted)
  const [voucherDate, setVoucherDate] = useState(prefill.voucherDate)
  const [amount, setAmount] = useState(prefill.amount)
  const [paymentDiscountAmount] = useState(prefill.paymentDiscountAmount)
  const [recipientName, setRecipientName] = useState(prefill.recipientName)
  const [recipientAddress, setRecipientAddress] = useState(prefill.recipientAddress)
  const [recipientBankName, setRecipientBankName] = useState(prefill.recipientBankName)
  const [recipientBankAccount, setRecipientBankAccount] = useState(prefill.recipientBankAccount)
  const [reason, setReason] = useState(prefill.reason)
  const initialParsedDocs = useMemo(() => parseAttachedDocRefs(prefill.attachedDocRefs), [prefill.attachedDocRefs])
  const [attachedDocCount, setAttachedDocCount] = useState(prefill.attachedDocCount)
  const [attachedDocText, setAttachedDocText] = useState(initialParsedDocs.textRefs)
  const [attachedFiles, setAttachedFiles] = useState<AttachedDocFile[]>(initialParsedDocs.files)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const autoAttachedGrnRef = useRef(false)
  const [autoAttachingGrnPdf, setAutoAttachingGrnPdf] = useState(false)
  const [uploadDocument, uploadDocState] = useUploadAccountingDocumentMutation()
  const [fetchDocBlob] = useLazyFetchAccountingDocumentBlobQuery()
  const [fetchGoodsReceipt] = useLazyGetGoodsReceiptQuery()
  const [fetchGoodsReceiptPdfBlob] = useLazyFetchGoodsReceiptPdfBlobQuery()
  const [submitImmediately, setSubmitImmediately] = useState(true)
  const [approveAndPayNow, setApproveAndPayNow] = useState(false)
  const [instantBankRef, setInstantBankRef] = useState('')
  const [issues, setIssues] = useState<ValidationIssue[]>([])

  // Tự động lấy chi tiết GRN (địa chỉ/MST NCC, kho, số lượng) và tự đính kèm file PDF phiếu nhập kho làm chứng từ gốc
  useEffect(() => {
    const grnId = prefill.sourceGoodsReceiptId
    if (!grnId || prefill.mode !== 'create' || autoAttachedGrnRef.current) return
    autoAttachedGrnRef.current = true
    let cancelled = false

    async function enrichAndAttachGrn() {
      setAutoAttachingGrnPdf(true)
      try {
        const [detailRes, pdfRes] = await Promise.allSettled([
          fetchGoodsReceipt(grnId!).unwrap(),
          fetchGoodsReceiptPdfBlob(grnId!).unwrap(),
        ])

        if (cancelled) return

        if (detailRes.status === 'fulfilled' && detailRes.value) {
          const grn = detailRes.value
          if (grn.supplierName) {
            setRecipientName(grn.supplierName)
          }
          const addressParts = [
            grn.supplierAddress?.trim(),
            grn.supplierTaxCode?.trim() ? `MST: ${grn.supplierTaxCode.trim()}` : '',
            grn.supplierPhone?.trim() ? `SĐT: ${grn.supplierPhone.trim()}` : '',
          ].filter(Boolean)
          if (addressParts.length > 0) {
            setRecipientAddress(addressParts.join(' · '))
          }

          const qtySummary =
            grn.itemCount && grn.totalQuantity
              ? `, ${grn.itemCount} mặt hàng / SL: ${grn.totalQuantity}`
              : ''
          const whPart = grn.warehouseCode ? `, Kho ${grn.warehouseCode}` : ''
          const invPart = grn.supplierInvoiceNo ? `, HĐ NCC: ${grn.supplierInvoiceNo}` : ''
          const poCode = grn.poCode || prefill.sourcePoCode || ''
          setReason(
            `Thanh toán tiền nhập hàng theo phiếu nhập kho ${grn.receiptCode}` +
              `${poCode ? ` (Đơn mua ${poCode}${whPart}${qtySummary}${invPart})` : ''}`,
          )
        }

        if (pdfRes.status === 'fulfilled' && pdfRes.value && pdfRes.value.size > 0) {
          const pdfName = `PhieuNhapKho_${prefill.sourceGrnCode || grnId}.pdf`
          const pdfFile = new File([pdfRes.value], pdfName, { type: 'application/pdf' })
          const uploaded = await uploadDocument(pdfFile).unwrap()
          if (cancelled) return
          const newDoc: AttachedDocFile = {
            fileName: uploaded.fileName,
            originalFileName: uploaded.originalFileName || pdfName,
          }
          setAttachedFiles((prev) => {
            if (prev.some((f) => f.fileName === newDoc.fileName)) return prev
            const next = [...prev, newDoc]
            setAttachedDocCount((cur) => String(Math.max(next.length, Number.parseInt(cur || '0', 10) || 0)))
            return next
          })
          toast.success(`Đã tự động đính kèm file PDF ${pdfName} vào chứng từ gốc.`, {
            className: OPERATIONAL_TOAST_CLASS,
          })
        }
      } catch {
        // Không chặn thao tác lập phiếu chi nếu tải PDF tự động thất bại; người dùng vẫn tải thủ công được.
      } finally {
        if (!cancelled) setAutoAttachingGrnPdf(false)
      }
    }

    void enrichAndAttachGrn()
    return () => {
      cancelled = true
    }
  }, [
    prefill.sourceGoodsReceiptId,
    prefill.sourceGrnCode,
    prefill.sourcePoCode,
    prefill.mode,
    fetchGoodsReceipt,
    fetchGoodsReceiptPdfBlob,
    uploadDocument,
  ])

  async function handleDocumentFilesChange(e: ChangeEvent<HTMLInputElement>) {
    const selectedFiles = Array.from(e.target.files ?? [])
    if (selectedFiles.length === 0) return
    const uploaded: AttachedDocFile[] = []
    for (const file of selectedFiles) {
      try {
        const res = await uploadDocument(file).unwrap()
        uploaded.push({
          fileName: res.fileName,
          originalFileName: res.originalFileName || file.name,
        })
      } catch (err) {
        toast.error(`Tải tệp "${file.name}" thất bại: ${normalizeApiError(err).message}`, {
          className: OPERATIONAL_TOAST_CLASS,
        })
      }
    }
    if (uploaded.length > 0) {
      const nextFiles = [...attachedFiles, ...uploaded]
      setAttachedFiles(nextFiles)
      const currentCount = Number.parseInt(attachedDocCount || '0', 10) || 0
      if (nextFiles.length > currentCount) {
        setAttachedDocCount(String(nextFiles.length))
      }
      toast.success(`Đã tải lên ${uploaded.length} tệp chứng từ gốc.`, {
        className: OPERATIONAL_TOAST_CLASS,
      })
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleOpenAttachedFile(fileName: string) {
    try {
      const blob = await fetchDocBlob(fileName).unwrap()
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      toast.error(`Không thể mở tệp chứng từ: ${normalizeApiError(err).message}`, {
        className: OPERATIONAL_TOAST_CLASS,
      })
    }
  }

  function handleRemoveAttachedFile(fileName: string) {
    const nextFiles = attachedFiles.filter((f) => f.fileName !== fileName)
    setAttachedFiles(nextFiles)
    if (nextFiles.length > 0) {
      setAttachedDocCount(String(nextFiles.length))
    }
  }

  const [createVoucher, createState] = useCreatePaymentVoucherMutation()
  const [updateVoucher, updateState] = useUpdatePaymentVoucherMutation()
  const [approveVoucher, approveState] = useApprovePaymentVoucherMutation()
  const [confirmPaid, confirmPaidState] = useConfirmPaymentVoucherPaidMutation()
  const saving =
    createState.isLoading ||
    updateState.isLoading ||
    approveState.isLoading ||
    confirmPaidState.isLoading

  const isRefundLocked = Boolean(prefill.linkedRefundTransactionId)
  const isGrnLocked = Boolean(prefill.sourceGoodsReceiptId)
  const grnAutoPdfName = prefill.sourceGoodsReceiptId
    ? `PhieuNhapKho_${prefill.sourceGrnCode || prefill.sourceGoodsReceiptId}.pdf`
    : ''
  const isInternalTransfer = voucherCategory === 'INTERNAL_TRANSFER'
  const isPnlEditable =
    voucherCategory === 'OPERATING_EXPENSE' ||
    voucherCategory === 'FREIGHT_LANDED_COST' ||
    voucherCategory === 'PETTY_CASH'

  function handleCategoryChange(nextCat: PaymentVoucherCategory) {
    setVoucherCategory(nextCat)
    if (nextCat === 'SUPPLIER_PAYMENT') {
      setPayeeType('SUPPLIER')
      setIsPnlCounted(false)
    } else if (nextCat === 'CUSTOMER_REFUND') {
      setPayeeType('CUSTOMER')
      setIsPnlCounted(false)
    } else if (nextCat === 'INTERNAL_TRANSFER') {
      setPayeeType('OTHER')
      setIsPnlCounted(false)
    } else {
      setIsPnlCounted(true)
    }
  }

  function handleCashAccountChange(nextId: string) {
    setCashAccountId(nextId)
    const found = activeCashAccounts.find((a) => a.cashAccountId === nextId)
    if (found) {
      setPaymentMethod(found.accountType === 'BANK' ? 'BANK_TRANSFER' : 'CASH')
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const nextIssues: ValidationIssue[] = []
    if (!cashAccountId) {
      nextIssues.push({ fieldId: 'vf-cashAccount', label: 'Tài khoản chi', message: 'Vui lòng chọn tài khoản quỹ chi tiền.' })
    }
    if (isInternalTransfer && (!targetCashAccountId || targetCashAccountId === cashAccountId)) {
      nextIssues.push({
        fieldId: 'vf-targetCashAccount',
        label: 'Tài khoản nhận chuyển quỹ',
        message: 'Chọn tài khoản nhận khác tài khoản nguồn.',
      })
    }
    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextIssues.push({ fieldId: 'vf-amount', label: 'Số tiền chi', message: 'Số tiền phải lớn hơn 0.' })
    }
    if (!recipientName.trim()) {
      nextIssues.push({ fieldId: 'vf-recipient', label: 'Người nhận tiền', message: 'Vui lòng nhập tên người nhận.' })
    }
    if (!reason.trim()) {
      nextIssues.push({ fieldId: 'vf-reason', label: 'Lý do chi', message: 'Vui lòng nhập lý do chi tiền.' })
    }
    if (nextIssues.length > 0) {
      setIssues(nextIssues)
      return
    }
    setIssues([])

    const payload = {
      voucherBook: voucherBook.trim() || undefined,
      voucherCategory,
      payeeType,
      supplierId: prefill.supplierId,
      customerId: prefill.customerId,
      orderId: prefill.orderId,
      linkedRefundTransactionId: prefill.linkedRefundTransactionId,
      cashAccountId,
      targetCashAccountId: isInternalTransfer ? targetCashAccountId : undefined,
      paymentMethod,
      isPnlCounted: isPnlEditable ? isPnlCounted : false,
      voucherDate: voucherDate || undefined,
      amount: parsedAmount,
      paymentDiscountAmount: Number(paymentDiscountAmount) > 0 ? Number(paymentDiscountAmount) : undefined,
      recipientName: recipientName.trim(),
      recipientAddress: recipientAddress.trim() || undefined,
      recipientBankName: recipientBankName.trim() || undefined,
      recipientBankAccount: recipientBankAccount.trim() || undefined,
      reason: reason.trim(),
      attachedDocCount: Math.max(attachedFiles.length, Number.parseInt(attachedDocCount || '0', 10) || 0),
      attachedDocRefs: serializeAttachedDocRefs(attachedDocText, attachedFiles) || undefined,
    }

    try {
      if (prefill.mode === 'edit' && prefill.voucherId) {
        const res = await updateVoucher({ id: prefill.voucherId, body: payload }).unwrap()
        toast.success('Đã cập nhật phiếu chi nháp.', { className: OPERATIONAL_TOAST_CLASS })
        onSaved(res)
      } else {
        const created = await createVoucher({
          ...payload,
          idempotencyKey,
          submitImmediately: submitImmediately || (isShopOwner && approveAndPayNow),
        }).unwrap()
        if (isShopOwner && approveAndPayNow) {
          await approveVoucher(created.voucherId).unwrap()
          const paid = await confirmPaid({
            id: created.voucherId,
            body: {
              bankReferenceNo: instantBankRef.trim() || undefined,
              paidDate: voucherDate || undefined,
            },
          }).unwrap()
          toast.success('Đã tạo, duyệt và xác nhận thực chi phiếu chi thành công.', {
            className: OPERATIONAL_TOAST_CLASS,
          })
          onSaved(paid)
        } else {
          toast.success(
            submitImmediately ? 'Đã lập và trình duyệt phiếu chi.' : 'Đã lưu nháp phiếu chi.',
            { className: OPERATIONAL_TOAST_CLASS },
          )
          onSaved(created)
        }
      }
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  return (
    <ManagementDialog
      title={prefill.mode === 'edit' ? 'Chỉnh sửa phiếu chi nháp' : 'Lập phiếu chi / Đề nghị thanh toán'}
      onClose={onClose}
      closeDisabled={saving}
      size="wide"
    >
      <ManagementForm
        onSubmit={handleSubmit}
        onClose={onClose}
        closeDisabled={saving}
        submitLoading={saving}
        submitLabel={
          prefill.mode === 'edit'
            ? 'Lưu thay đổi'
            : isShopOwner && approveAndPayNow
              ? 'Tạo & Xác nhận chi ngay'
              : submitImmediately
                ? 'Tạo & Trình duyệt'
                : 'Lưu nháp'
        }
      >
        <ValidationSummary issues={issues} />

        {isRefundLocked && (
          <Notice tone="info" title="Liên kết hoàn tiền khách hàng">
            Phiếu chi gắn với giao dịch hoàn tiền <strong>{prefill.attachedDocRefs}</strong>. Số tiền phải khớp chính xác{' '}
            <strong>{formatVnd(Number(amount))}</strong> để tự động giải khóa yêu cầu đổi/hủy đơn khi xác nhận thực chi.
          </Notice>
        )}

        {prefill.sourceGrnCode && (
          <Notice tone="info" title={`Liên kết phiếu nhập kho ${prefill.sourceGrnCode}`}>
            Hệ thống đã tự động điền và khóa các thông tin gắn với phiếu nhập kho{' '}
            <strong>{prefill.sourceGrnCode}</strong> ({prefill.sourcePoCode}): nhà cung cấp, số tiền{' '}
            <strong>{formatVnd(Number(amount))}</strong>, nội dung thanh toán, mã chứng từ và tệp PDF phiếu nhập kho. Bạn vẫn có thể chọn tài khoản quỹ, phương thức chi và tải thêm chứng từ bổ sung (nếu có).
          </Notice>
        )}

        {Number(amount) > OWNER_APPROVAL_THRESHOLD && (
          <Notice tone="warning" title="Vượt ngưỡng 20.000.000 ₫">
            Phiếu chi trên 20.000.000 ₫ bắt buộc <strong>Chủ cửa hàng (SHOP_OWNER)</strong> phê duyệt trước khi thực chi.
          </Notice>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ManagementFormField id="vf-category" label="Loại chứng từ chi *">
            <select
              id="vf-category"
              value={voucherCategory}
              disabled={isRefundLocked || isGrnLocked}
              onChange={(e) => handleCategoryChange(e.target.value as PaymentVoucherCategory)}
              className={managementFieldClass}
            >
              {(Object.keys(CATEGORY_LABELS) as PaymentVoucherCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
          </ManagementFormField>

          <ManagementFormField id="vf-payeeType" label="Đối tượng nhận tiền *">
            <select
              id="vf-payeeType"
              value={payeeType}
              disabled={isRefundLocked || isGrnLocked}
              onChange={(e) => setPayeeType(e.target.value as PayeeType)}
              className={managementFieldClass}
            >
              {(Object.keys(PAYEE_TYPE_LABELS) as PayeeType[]).map((pt) => (
                <option key={pt} value={pt}>
                  {PAYEE_TYPE_LABELS[pt]}
                </option>
              ))}
            </select>
          </ManagementFormField>

          <ManagementFormField id="vf-date" label="Ngày chứng từ *">
            <input
              id="vf-date"
              type="date"
              value={voucherDate}
              onChange={(e) => setVoucherDate(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>

          <ManagementFormField id="vf-cashAccount" label="Tài khoản quỹ chi tiền *">
            <select
              id="vf-cashAccount"
              value={cashAccountId}
              onChange={(e) => handleCashAccountChange(e.target.value)}
              className={managementFieldClass}
            >
              <option value="">Chọn tài khoản quỹ...</option>
              {activeCashAccounts.map((acc) => (
                <option key={acc.cashAccountId} value={acc.cashAccountId}>
                  {acc.accountCode} · {acc.accountName} ({formatVnd(acc.currentBalance)})
                </option>
              ))}
            </select>
          </ManagementFormField>

          <ManagementFormField id="vf-method" label="Phương thức chi tiền *">
            <select
              id="vf-method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as VoucherPaymentMethod)}
              className={managementFieldClass}
            >
              <option value="CASH">Tiền mặt (Phiếu chi 02-TT · TK 111)</option>
              <option value="BANK_TRANSFER">Chuyển khoản NH (Ủy nhiệm chi UNC · TK 112)</option>
            </select>
          </ManagementFormField>

          {isInternalTransfer ? (
            <ManagementFormField id="vf-targetCashAccount" label="Tài khoản quỹ đích (nhận) *">
              <select
                id="vf-targetCashAccount"
                value={targetCashAccountId}
                onChange={(e) => setTargetCashAccountId(e.target.value)}
                className={managementFieldClass}
              >
                <option value="">Chọn tài khoản nhận...</option>
                {activeCashAccounts
                  .filter((a) => a.cashAccountId !== cashAccountId)
                  .map((acc) => (
                    <option key={acc.cashAccountId} value={acc.cashAccountId}>
                      {acc.accountCode} · {acc.accountName}
                    </option>
                  ))}
              </select>
            </ManagementFormField>
          ) : (
            <ManagementFormField id="vf-book" label="Quyển số">
              <input
                id="vf-book"
                value={voucherBook}
                maxLength={30}
                onChange={(e) => setVoucherBook(e.target.value)}
                className={managementFieldClass}
              />
            </ManagementFormField>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ManagementFormField id="vf-amount" label="Số tiền chi (VND) *">
            <input
              id="vf-amount"
              type="number"
              min="1"
              step="1000"
              disabled={isRefundLocked || isGrnLocked}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>

          <ManagementFormField id="vf-recipient" label="Họ tên / Đơn vị nhận tiền *">
            <input
              id="vf-recipient"
              value={recipientName}
              maxLength={200}
              disabled={isGrnLocked}
              onChange={(e) => setRecipientName(e.target.value)}
              className={managementFieldClass}
              placeholder="Tên người nhận hoặc nhà cung cấp"
            />
          </ManagementFormField>

          <ManagementFormField id="vf-address" label="Địa chỉ / Bộ phận">
            <input
              id="vf-address"
              value={recipientAddress}
              disabled={isGrnLocked}
              onChange={(e) => setRecipientAddress(e.target.value)}
              className={managementFieldClass}
              placeholder="Địa chỉ liên hệ"
            />
          </ManagementFormField>
        </div>

        {paymentMethod === 'BANK_TRANSFER' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <ManagementFormField id="vf-bankName" label="Ngân hàng người nhận">
              <input
                id="vf-bankName"
                value={recipientBankName}
                maxLength={150}
                onChange={(e) => setRecipientBankName(e.target.value)}
                className={managementFieldClass}
                placeholder="VD: Vietcombank - CN Hà Nội"
              />
            </ManagementFormField>
            <ManagementFormField id="vf-bankAcc" label="Số tài khoản người nhận">
              <input
                id="vf-bankAcc"
                value={recipientBankAccount}
                maxLength={60}
                onChange={(e) => setRecipientBankAccount(e.target.value)}
                className={managementFieldClass}
                placeholder="Số tài khoản thụ hưởng"
              />
            </ManagementFormField>
          </div>
        )}

        <ManagementFormField id="vf-reason" label="Lý do chi tiền / Nội dung thanh toán *">
          <textarea
            id="vf-reason"
            rows={3}
            value={reason}
            disabled={isGrnLocked}
            onChange={(e) => setReason(e.target.value)}
            className={managementFieldClass}
            placeholder="Ghi rõ mục đích chi tiền..."
          />
        </ManagementFormField>

        <div className="space-y-3 rounded-card border border-aqs-border bg-aqs-surface-subtle/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-aqs-ink">Tệp chứng từ gốc đính kèm (Phiếu nhập hàng, Hóa đơn NCC, Biên bản...)</p>
              <p className="text-[11px] text-aqs-ink-faint">Hỗ trợ PDF, JPG, PNG, WEBP — có thể tải lên nhiều tệp làm bằng chứng đối chiếu.</p>
            </div>
            <div>
              <input
                ref={fileInputRef}
                id="vf-docFiles"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
                multiple
                className="hidden"
                onChange={(e) => void handleDocumentFilesChange(e)}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={uploadDocState.isLoading || saving}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadDocState.isLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Đang tải tệp...
                  </>
                ) : (
                  <>
                    <Upload className="h-3.5 w-3.5" />
                    Tải tệp chứng từ lên
                  </>
                )}
              </Button>
            </div>
          </div>

          {autoAttachingGrnPdf && (
            <div className="flex items-center gap-2 rounded-control border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-800">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
              Đang tự động lấy thông tin NCC và đính kèm file PDF phiếu nhập kho {prefill.sourceGrnCode}...
            </div>
          )}

          {attachedFiles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachedFiles.map((file) => (
                <div
                  key={file.fileName}
                  className="inline-flex items-center gap-1.5 rounded-chip border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800"
                >
                  <Paperclip className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                  <span className="max-w-[220px] truncate" title={file.originalFileName}>
                    {file.originalFileName}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleOpenAttachedFile(file.fileName)}
                    className="rounded p-0.5 text-sky-700 hover:bg-sky-100"
                    title="Xem tệp chứng từ"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                  {!(isGrnLocked && file.originalFileName === grnAutoPdfName) && (
                    <button
                      type="button"
                      onClick={() => handleRemoveAttachedFile(file.fileName)}
                      className="rounded p-0.5 text-rose-600 hover:bg-rose-100"
                      title="Gỡ tệp"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <ManagementFormField id="vf-docCount" label="Số chứng từ gốc kèm theo">
              <input
                id="vf-docCount"
                type="number"
                min={attachedFiles.length}
                value={attachedDocCount}
                onChange={(e) => setAttachedDocCount(e.target.value)}
                className={managementFieldClass}
              />
            </ManagementFormField>
            <div className="sm:col-span-2">
              <ManagementFormField id="vf-docRefs" label="Ghi chú / Mã chứng từ gốc (tùy chọn)">
                <input
                  id="vf-docRefs"
                  value={attachedDocText}
                  disabled={isGrnLocked}
                  onChange={(e) => setAttachedDocText(e.target.value)}
                  className={managementFieldClass}
                  placeholder="VD: GRN26120815519733 · HĐ NCC: HD-08122026..."
                />
              </ManagementFormField>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-aqs-border bg-aqs-surface-subtle px-4 py-3 text-sm">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-aqs-ink">
            <input
              type="checkbox"
              checked={isPnlEditable ? isPnlCounted : false}
              disabled={!isPnlEditable}
              onChange={(e) => setIsPnlCounted(e.target.checked)}
              className="h-4 w-4 accent-aqs-accent"
            />
            Hạch toán vào Báo cáo KQHĐKD (Chi phí 641/642)
          </label>

          {prefill.mode === 'create' && (
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-aqs-ink">
                <input
                  type="checkbox"
                  checked={submitImmediately || (isShopOwner && approveAndPayNow)}
                  disabled={isShopOwner && approveAndPayNow}
                  onChange={(e) => setSubmitImmediately(e.target.checked)}
                  className="h-4 w-4 accent-aqs-accent"
                />
                Trình duyệt ngay sau khi tạo
              </label>
              {isShopOwner && (
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-aqs-accent-hover">
                  <input
                    type="checkbox"
                    checked={approveAndPayNow}
                    onChange={(e) => {
                      const next = e.target.checked
                      setApproveAndPayNow(next)
                      if (next) setSubmitImmediately(true)
                    }}
                    className="h-4 w-4 accent-aqs-accent"
                  />
                  Duyệt &amp; Xác nhận chi ngay (1 chạm · Owner)
                </label>
              )}
            </div>
          )}
        </div>

        {prefill.mode === 'create' && isShopOwner && approveAndPayNow && paymentMethod === 'BANK_TRANSFER' && (
          <ManagementFormField id="vf-instantBankRef" label="Mã tham chiếu chuyển khoản ngân hàng (tùy chọn)">
            <input
              id="vf-instantBankRef"
              value={instantBankRef}
              onChange={(e) => setInstantBankRef(e.target.value)}
              className={managementFieldClass}
              placeholder="VD: FT2612059999..."
            />
          </ManagementFormField>
        )}
      </ManagementForm>
    </ManagementDialog>
  )
}

function VoucherDetailModal({
  voucherId,
  currentUserId,
  isShopOwner,
  onClose,
  onEditDraft,
  onPrint,
}: {
  voucherId: string
  currentUserId?: string
  isShopOwner: boolean
  onClose: () => void
  onEditDraft: (voucher: PaymentVoucherDetailResponse) => void
  onPrint: (formType: OfficialVoucherFormType, voucher: PaymentVoucherDetailResponse) => void
}) {
  const detailQuery = useGetPaymentVoucherByIdQuery(voucherId)
  const [submitVoucher, submitState] = useSubmitPaymentVoucherMutation()
  const [approveVoucher, approveState] = useApprovePaymentVoucherMutation()
  const [rejectVoucher, rejectState] = useRejectPaymentVoucherMutation()
  const [confirmPaid, confirmState] = useConfirmPaymentVoucherPaidMutation()
  const [voidVoucher, voidState] = useVoidPaymentVoucherMutation()
  const [fetchDetailDocBlob] = useLazyFetchAccountingDocumentBlobQuery()

  async function handleOpenDetailDocFile(fileName: string) {
    try {
      const blob = await fetchDetailDocBlob(fileName).unwrap()
      const url = URL.createObjectURL(blob)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      toast.error(`Không thể mở tệp chứng từ: ${normalizeApiError(err).message}`, {
        className: OPERATIONAL_TOAST_CLASS,
      })
    }
  }

  const [actionMode, setActionMode] = useState<'reject' | 'paid' | 'void' | null>(null)
  const [reasonInput, setReasonInput] = useState('')
  const [bankRefInput, setBankRefInput] = useState('')
  const [paidDateInput, setPaidDateInput] = useState(() => new Date().toISOString().slice(0, 10))

  const busy =
    submitState.isLoading ||
    approveState.isLoading ||
    rejectState.isLoading ||
    confirmState.isLoading ||
    voidState.isLoading

  const v = detailQuery.data

  const overThreshold = Boolean(v && (v.requiresOwnerApproval || v.amount > OWNER_APPROVAL_THRESHOLD))
  const isCreator = Boolean(v && currentUserId && v.createdBy === currentUserId)
  const approveDisabledReason = !v
    ? ''
    : overThreshold && !isShopOwner
      ? 'Phiếu chi > 20.000.000 ₫ bắt buộc Chủ cửa hàng (SHOP_OWNER) phê duyệt.'
      : isCreator && !isShopOwner
        ? 'Không thể tự phê duyệt phiếu chi do chính mình tạo (trừ Chủ cửa hàng).'
        : ''

  async function handleSubmitDraft() {
    if (!v) return
    try {
      await submitVoucher(v.voucherId).unwrap()
      toast.success('Đã trình duyệt phiếu chi.', { className: OPERATIONAL_TOAST_CLASS })
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  async function handleApprove() {
    if (!v || approveDisabledReason) return
    try {
      await approveVoucher(v.voucherId).unwrap()
      toast.success('Đã phê duyệt phiếu chi.', { className: OPERATIONAL_TOAST_CLASS })
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  async function handleActionConfirm(e: FormEvent) {
    e.preventDefault()
    if (!v || !actionMode) return
    try {
      if (actionMode === 'reject') {
        await rejectVoucher({ id: v.voucherId, body: { reason: reasonInput.trim() } }).unwrap()
        toast.success('Đã từ chối duyệt phiếu chi.', { className: OPERATIONAL_TOAST_CLASS })
      } else if (actionMode === 'paid') {
        await confirmPaid({
          id: v.voucherId,
          body: {
            bankReferenceNo: bankRefInput.trim() || undefined,
            paidDate: paidDateInput || undefined,
          },
        }).unwrap()
        toast.success('Đã xác nhận thực chi và ghi sổ quỹ.', { className: OPERATIONAL_TOAST_CLASS })
      } else if (actionMode === 'void') {
        await voidVoucher({ id: v.voucherId, body: { reason: reasonInput.trim() } }).unwrap()
        toast.success('Đã đảo bút toán phiếu chi.', { className: OPERATIONAL_TOAST_CLASS })
      }
      setActionMode(null)
      setReasonInput('')
      setBankRefInput('')
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  return (
    <ManagementDialog
      title={v ? `Chi tiết chứng từ ${v.voucherCode}` : 'Chi tiết chứng từ chi'}
      onClose={onClose}
      closeDisabled={busy}
      size="wide"
    >
      <div className="space-y-5 p-5 sm:p-6">
        {detailQuery.isLoading ? (
          <ManagementTableSkeleton rows={4} columns={3} />
        ) : detailQuery.isError || !v ? (
          <ErrorState
            sectionLabel="Chi tiết phiếu chi"
            title="Không thể tải thông tin phiếu chi"
            message={normalizeApiError(detailQuery.error).message}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
          <>
            {/* Top summary & Print bar */}
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-card border border-aqs-border bg-aqs-surface-subtle p-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CodeChip>{v.voucherCode}</CodeChip>
                  <StatusBadge tone={STATUS_META[v.status]?.tone ?? 'neutral'}>
                    {STATUS_META[v.status]?.label ?? v.status}
                  </StatusBadge>
                  <StatusBadge tone={v.isPnlCounted ? 'accent' : 'neutral'}>
                    {v.isPnlCounted ? 'Hạch toán KQHĐKD' : 'Công nợ / Chuyển quỹ'}
                  </StatusBadge>
                  {overThreshold && <StatusBadge tone="warning">&gt; 20.000.000 ₫ · Chủ CH duyệt</StatusBadge>}
                </div>
                <div className="text-xl font-bold tabular-nums text-aqs-ink">{formatVnd(v.amount)}</div>
                <div className="text-xs italic text-aqs-ink-muted">{v.amountInWords}</div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<Printer />}
                  onClick={() => onPrint('05-TT', v)}
                >
                  In Giấy đề nghị 05-TT
                </Button>
                {v.paymentMethod === 'CASH' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={<Printer />}
                    onClick={() => onPrint('02-TT', v)}
                  >
                    In Phiếu chi 02-TT
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    icon={<Printer />}
                    onClick={() => onPrint('UNC', v)}
                  >
                    In Ủy nhiệm chi UNC
                  </Button>
                )}
              </div>
            </div>

            {/* Key info grid */}
            <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <DetailCell label="Loại chi" value={CATEGORY_LABELS[v.voucherCategory]} />
              <DetailCell label="Ngày chứng từ" value={formatShortDate(v.voucherDate)} />
              <DetailCell
                label="Định khoản"
                value={`Nợ TK ${v.debitAccount ?? '—'} / Có TK ${v.creditAccount ?? '—'}`}
              />
              <DetailCell label="Người / Đơn vị nhận" value={v.recipientName} />
              <DetailCell label="Phương thức chi" value={METHOD_LABELS[v.paymentMethod]} />
              <DetailCell
                label="Tài khoản chi"
                value={`${v.cashAccountCode ?? ''} · ${v.cashAccountName ?? ''}`}
              />
              {v.targetCashAccountName && (
                <DetailCell
                  label="Tài khoản nhận chuyển quỹ"
                  value={`${v.targetCashAccountCode ?? ''} · ${v.targetCashAccountName}`}
                />
              )}
              {v.recipientBankAccount && (
                <DetailCell
                  label="TK ngân hàng nhận"
                  value={`${v.recipientBankAccount} · ${v.recipientBankName ?? ''}`}
                />
              )}
              {v.bankReferenceNo && (
                <DetailCell label="Mã tham chiếu ngân hàng" value={v.bankReferenceNo} />
              )}
              {(() => {
                const parsedDocs = parseAttachedDocRefs(v.attachedDocRefs)
                return (
                  <div className="sm:col-span-2">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-aqs-ink-faint">
                      Chứng từ gốc kèm theo
                    </dt>
                    <dd className="mt-1 space-y-1.5 text-sm font-medium text-aqs-ink">
                      <div>
                        {v.attachedDocCount ?? 0} chứng từ
                        {parsedDocs.textRefs ? ` (${parsedDocs.textRefs})` : ''}
                      </div>
                      {parsedDocs.files.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-0.5">
                          {parsedDocs.files.map((file) => (
                            <button
                              key={file.fileName}
                              type="button"
                              onClick={() => void handleOpenDetailDocFile(file.fileName)}
                              className="inline-flex items-center gap-1.5 rounded-chip border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                            >
                              <Paperclip className="h-3.5 w-3.5 text-sky-600" />
                              <span className="max-w-[240px] truncate">{file.originalFileName}</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </button>
                          ))}
                        </div>
                      )}
                    </dd>
                  </div>
                )
              })()}
              <DetailCell label="Lý do chi" value={v.reason} wide />
            </dl>

            {/* Supplier Allocations if any */}
            {v.supplierAllocations && v.supplierAllocations.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-aqs-ink">Phân bổ trả nợ Hóa đơn nhà cung cấp</h3>
                <div className="overflow-x-auto rounded-card border border-aqs-border">
                  <table className="min-w-full border-collapse text-xs">
                    <thead className="bg-aqs-surface-subtle text-left text-aqs-ink-faint">
                      <tr className="border-b border-aqs-border">
                        <th className="px-3 py-2">Mã hóa đơn HT</th>
                        <th className="px-3 py-2">Số HĐ NCC</th>
                        <th className="px-3 py-2 text-right">Tổng HĐ</th>
                        <th className="px-3 py-2 text-right">Phân bổ chi</th>
                        <th className="px-3 py-2 text-right">Chiết khấu TT</th>
                        <th className="px-3 py-2">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-aqs-divider">
                      {v.supplierAllocations.map((line) => (
                        <tr key={line.allocationId}>
                          <td className="px-3 py-2 font-mono font-semibold">{line.systemInvoiceCode ?? '—'}</td>
                          <td className="px-3 py-2">{line.supplierInvoiceNo ?? '—'}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{formatVnd(line.invoiceTotalAmount)}</td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums">
                            {formatVnd(line.allocatedAmount)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-aqs-positive">
                            {formatVnd(line.discountAmount)}
                          </td>
                          <td className="px-3 py-2">
                            <StatusBadge tone={line.status === 'ACTIVE' ? 'positive' : 'danger'}>
                              {line.status}
                            </StatusBadge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Audit trail */}
            <div className="grid gap-2 rounded-card border border-aqs-border bg-aqs-surface-subtle p-3.5 text-xs text-aqs-ink-muted sm:grid-cols-2">
              <div>
                Người lập: <strong className="text-aqs-ink">{v.createdByName ?? '—'}</strong> ·{' '}
                {formatDateTime(v.createdAt)}
              </div>
              {v.approvedAt && (
                <div>
                  Người duyệt: <strong className="text-aqs-ink">{v.approvedByName ?? '—'}</strong> ·{' '}
                  {formatDateTime(v.approvedAt)}
                </div>
              )}
              {v.paidAt && (
                <div>
                  Người thực chi: <strong className="text-aqs-ink">{v.paidByName ?? '—'}</strong> ·{' '}
                  {formatDateTime(v.paidAt)}
                </div>
              )}
              {v.rejectedAt && (
                <div className="text-aqs-danger sm:col-span-2">
                  Từ chối bởi <strong>{v.rejectedByName ?? '—'}</strong> ({formatDateTime(v.rejectedAt)}):{' '}
                  {v.rejectionReason}
                </div>
              )}
              {v.voidedAt && (
                <div className="text-aqs-danger sm:col-span-2">
                  Đảo phiếu bởi <strong>{v.voidedByName ?? '—'}</strong> ({formatDateTime(v.voidedAt)}):{' '}
                  {v.voidReason}
                </div>
              )}
            </div>

            {/* Inline action confirm form (Reject / Confirm Paid / Void) */}
            {actionMode && (
              <form
                onSubmit={handleActionConfirm}
                className="space-y-3 rounded-card border border-aqs-accent-border bg-aqs-accent-soft/50 p-4"
              >
                <h4 className="text-sm font-bold text-aqs-ink">
                  {actionMode === 'paid'
                    ? 'Xác nhận đã thực chi & ghi sổ quỹ'
                    : actionMode === 'reject'
                      ? 'Từ chối duyệt phiếu chi'
                      : 'Đảo bút toán phiếu chi đã thanh toán (Void)'}
                </h4>

                {actionMode === 'paid' ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <ManagementFormField id="pv-paid-date" label="Ngày thực chi">
                      <input
                        id="pv-paid-date"
                        type="date"
                        value={paidDateInput}
                        onChange={(e) => setPaidDateInput(e.target.value)}
                        className={managementFieldClass}
                      />
                    </ManagementFormField>
                    <ManagementFormField id="pv-bank-ref" label="Số tham chiếu ngân hàng / Giao dịch (nếu có)">
                      <input
                        id="pv-bank-ref"
                        maxLength={100}
                        value={bankRefInput}
                        onChange={(e) => setBankRefInput(e.target.value)}
                        placeholder="FT2612..."
                        className={managementFieldClass}
                      />
                    </ManagementFormField>
                  </div>
                ) : (
                  <ManagementFormField id="pv-action-reason" label="Lý do bắt buộc *">
                    <textarea
                      id="pv-action-reason"
                      required
                      maxLength={1000}
                      rows={2}
                      value={reasonInput}
                      onChange={(e) => setReasonInput(e.target.value)}
                      placeholder="Nhập lý do chi tiết..."
                      className={managementFieldClass}
                    />
                  </ManagementFormField>
                )}

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => setActionMode(null)}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    variant={actionMode === 'paid' ? 'primary' : 'danger'}
                    size="sm"
                    loading={busy}
                    disabled={actionMode !== 'paid' && !reasonInput.trim()}
                  >
                    Xác nhận
                  </Button>
                </div>
              </form>
            )}

            {/* Workflow Action Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-aqs-border pt-4">
              {v.status === 'DRAFT' && (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    icon={<Edit3 />}
                    disabled={busy}
                    onClick={() => onEditDraft(v)}
                  >
                    Chỉnh sửa nháp
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    icon={<Send />}
                    loading={submitState.isLoading}
                    disabled={busy}
                    onClick={() => void handleSubmitDraft()}
                  >
                    Trình duyệt
                  </Button>
                </>
              )}

              {v.status === 'PENDING_APPROVAL' && (
                <>
                  <Button
                    type="button"
                    variant="danger-outline"
                    icon={<X />}
                    disabled={busy}
                    onClick={() => {
                      setReasonInput('')
                      setActionMode('reject')
                    }}
                  >
                    Từ chối
                  </Button>
                  {approveDisabledReason ? (
                    <Tooltip label={approveDisabledReason}>
                      <span className="inline-flex">
                        <Button type="button" variant="primary" icon={<Check />} disabled>
                          Phê duyệt
                        </Button>
                      </span>
                    </Tooltip>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      icon={<Check />}
                      loading={approveState.isLoading}
                      disabled={busy}
                      onClick={() => void handleApprove()}
                    >
                      Phê duyệt
                    </Button>
                  )}
                </>
              )}

              {v.status === 'APPROVED' && (
                <>
                  <Button
                    type="button"
                    variant="danger-outline"
                    icon={<X />}
                    disabled={busy}
                    onClick={() => {
                      setReasonInput('')
                      setActionMode('reject')
                    }}
                  >
                    Từ chối
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    icon={<CheckCircle2 />}
                    disabled={busy}
                    onClick={() => {
                      setBankRefInput(v.bankReferenceNo ?? '')
                      setActionMode('paid')
                    }}
                  >
                    Xác nhận đã thực chi
                  </Button>
                </>
              )}

              {v.status === 'PAID' && isShopOwner && (
                <Button
                  type="button"
                  variant="danger-outline"
                  icon={<ShieldAlert />}
                  disabled={busy}
                  onClick={() => {
                    setReasonInput('')
                    setActionMode('void')
                  }}
                >
                  Đảo phiếu (Void)
                </Button>
              )}

              <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
                Đóng
              </Button>
            </div>
          </>
        )}
      </div>
    </ManagementDialog>
  )
}

function CashAccountModal({
  mode,
  account,
  onClose,
}: {
  mode: 'create' | 'edit'
  account?: CashAccountResponse
  onClose: () => void
}) {
  const [accountCode, setAccountCode] = useState(account?.accountCode ?? '')
  const [accountName, setAccountName] = useState(account?.accountName ?? '')
  const [accountType, setAccountType] = useState<CashAccountType>(account?.accountType ?? 'BANK')
  const [bankName, setBankName] = useState(account?.bankName ?? '')
  const [bankBranch, setBankBranch] = useState(account?.bankBranch ?? '')
  const [bankAccountNo, setBankAccountNo] = useState(account?.bankAccountNo ?? '')
  const [accountHolder, setAccountHolder] = useState(account?.accountHolder ?? '')
  const [openingBalance, setOpeningBalance] = useState(String(account?.openingBalance ?? 0))
  const [minAlertBalance, setMinAlertBalance] = useState(String(account?.minAlertBalance ?? 5000000))
  const [isDefault, setIsDefault] = useState(Boolean(account?.isDefault))
  const [status, setStatus] = useState<CashAccountStatus>(account?.status ?? 'ACTIVE')
  const [note, setNote] = useState(account?.note ?? '')

  const [createAccount, createState] = useCreateCashAccountMutation()
  const [updateAccount, updateState] = useUpdateCashAccountMutation()
  const saving = createState.isLoading || updateState.isLoading

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    try {
      if (mode === 'create') {
        await createAccount({
          accountCode: accountCode.trim(),
          accountName: accountName.trim(),
          accountType,
          bankName: bankName.trim() || undefined,
          bankBranch: bankBranch.trim() || undefined,
          bankAccountNo: bankAccountNo.trim() || undefined,
          accountHolder: accountHolder.trim() || undefined,
          openingBalance: Number(openingBalance) || 0,
          minAlertBalance: Number(minAlertBalance) || 0,
          isDefault,
          note: note.trim() || undefined,
        }).unwrap()
        toast.success('Đã tạo tài khoản quỹ / ngân hàng.', { className: OPERATIONAL_TOAST_CLASS })
      } else if (account) {
        await updateAccount({
          id: account.cashAccountId,
          body: {
            accountName: accountName.trim(),
            bankName: bankName.trim() || undefined,
            bankBranch: bankBranch.trim() || undefined,
            bankAccountNo: bankAccountNo.trim() || undefined,
            accountHolder: accountHolder.trim() || undefined,
            minAlertBalance: Number(minAlertBalance) || 0,
            isDefault,
            status,
            note: note.trim() || undefined,
          },
        }).unwrap()
        toast.success('Đã cập nhật tài khoản quỹ / ngân hàng.', { className: OPERATIONAL_TOAST_CLASS })
      }
      onClose()
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  return (
    <ManagementDialog
      title={mode === 'create' ? 'Tạo tài khoản quỹ / ngân hàng' : `Cập nhật ${account?.accountCode}`}
      onClose={onClose}
      closeDisabled={saving}
      size="wide"
    >
      <ManagementForm
        onSubmit={handleSubmit}
        onClose={onClose}
        closeDisabled={saving}
        submitLoading={saving}
        submitLabel={mode === 'create' ? 'Tạo tài khoản' : 'Lưu cập nhật'}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <ManagementFormField id="ca-code" label="Mã tài khoản quỹ *">
            <input
              id="ca-code"
              required
              disabled={mode === 'edit'}
              maxLength={50}
              value={accountCode}
              onChange={(e) => setAccountCode(e.target.value)}
              placeholder="CASH-MAIN / VCB-001"
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField id="ca-name" label="Tên tài khoản quỹ *">
            <input
              id="ca-name"
              required
              maxLength={150}
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Quỹ tiền mặt cửa hàng / TK Vietcombank"
              className={managementFieldClass}
            />
          </ManagementFormField>

          <ManagementFormField id="ca-type" label="Loại tài khoản *">
            <select
              id="ca-type"
              disabled={mode === 'edit'}
              value={accountType}
              onChange={(e) => setAccountType(e.target.value as CashAccountType)}
              className={managementFieldClass}
            >
              <option value="CASH">Quỹ tiền mặt (111)</option>
              <option value="BANK">Tài khoản ngân hàng (112)</option>
            </select>
          </ManagementFormField>

          {mode === 'create' ? (
            <ManagementFormField id="ca-opening" label="Số dư ban đầu (VND)">
              <input
                id="ca-opening"
                type="number"
                min="0"
                value={openingBalance}
                onChange={(e) => setOpeningBalance(e.target.value)}
                className={managementFieldClass}
              />
            </ManagementFormField>
          ) : (
            <ManagementFormField id="ca-status" label="Trạng thái">
              <select
                id="ca-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as CashAccountStatus)}
                className={managementFieldClass}
              >
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="INACTIVE">Ngưng sử dụng</option>
              </select>
            </ManagementFormField>
          )}
        </div>

        {accountType === 'BANK' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <ManagementFormField id="ca-bankName" label="Tên ngân hàng">
              <input
                id="ca-bankName"
                maxLength={150}
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className={managementFieldClass}
              />
            </ManagementFormField>
            <ManagementFormField id="ca-bankBranch" label="Chi nhánh">
              <input
                id="ca-bankBranch"
                maxLength={150}
                value={bankBranch}
                onChange={(e) => setBankBranch(e.target.value)}
                className={managementFieldClass}
              />
            </ManagementFormField>
            <ManagementFormField id="ca-bankNo" label="Số tài khoản">
              <input
                id="ca-bankNo"
                maxLength={60}
                value={bankAccountNo}
                onChange={(e) => setBankAccountNo(e.target.value)}
                className={managementFieldClass}
              />
            </ManagementFormField>
            <ManagementFormField id="ca-holder" label="Chủ tài khoản">
              <input
                id="ca-holder"
                maxLength={150}
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                className={managementFieldClass}
              />
            </ManagementFormField>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <ManagementFormField id="ca-minAlert" label="Ngưỡng cảnh báo tồn quỹ thấp (VND)">
            <input
              id="ca-minAlert"
              type="number"
              min="0"
              value={minAlertBalance}
              onChange={(e) => setMinAlertBalance(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-aqs-ink">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="h-4 w-4 accent-aqs-accent"
              />
              Đặt làm tài khoản mặc định cho loại này
            </label>
          </div>
        </div>

        <ManagementFormField id="ca-note" label="Ghi chú">
          <textarea
            id="ca-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={managementFieldClass}
          />
        </ManagementFormField>
      </ManagementForm>
    </ManagementDialog>
  )
}

function DetailCell({
  label,
  value,
  wide = false,
}: {
  label: string
  value: string
  wide?: boolean
}) {
  return (
    <div className={`rounded-card border border-aqs-border bg-aqs-surface p-3 ${wide ? 'sm:col-span-2 lg:col-span-3' : ''}`}>
      <dt className="text-[11px] font-bold tracking-wide text-aqs-ink-faint uppercase">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-aqs-ink">{value}</dd>
    </div>
  )
}
