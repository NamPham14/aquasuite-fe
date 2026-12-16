import { useDeferredValue, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2,
  Download,
  Eye,
  FilePlus2,
  GitCompareArrows,
  Landmark,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../../features/iam/hooks/useAuth.ts'
import {
  AccountingDocumentViewButton,
  AccountingFileUploadField,
} from '../../features/finance/components/AccountingFileUploadField.tsx'
import { normalizeApiError } from '../../shared/api/apiError.ts'
import { formatDateTime, formatVnd } from '../../shared/lib/money.ts'
import { CodeChip, Notice, StatusBadge, type StatusTone } from '../../shared/ui/Badge.tsx'
import { Button } from '../../shared/ui/Button.tsx'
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
} from '../../shared/ui/ManagementPage.tsx'
import { ManagementPagination, ManagementTable, ManagementTableSkeleton, type ManagementTableColumn } from '../../shared/ui/ManagementTable.tsx'
import {
  useApproveSupplierDiscrepancyMutation,
  useCreateSupplierInvoiceMutation,
  useGetPoMatchingCandidatesQuery,
  useGetSupplierInvoiceDetailQuery,
  useGetSupplierInvoicesQuery,
  useGetSupplierPayablesQuery,
  useLazyExportSupplierReconciliationPdfQuery,
  useProposeSupplierPaymentVoucherMutation,
  useReEvaluateSupplierInvoiceMatchingMutation,
  useUpdateSupplierFinanceProfileMutation,
} from '../../features/finance/api/accountsPayableApi.ts'
import { useGetCashAccountsQuery } from '../../features/finance/api/paymentVoucherApi.ts'
import type {
  LineMatchStatus,
  PoMatchingCandidateResponse,
  SupplierInvoiceListItemResponse,
  SupplierInvoicePaymentStatus,
  SupplierPayableSummaryResponse,
  ThreeWayMatchStatus,
} from '../../features/finance/types/accountsPayable.types.ts'
import type { VoucherPaymentMethod } from '../../features/finance/types/paymentVoucher.types.ts'

type ActiveTab = 'suppliers' | 'invoices'

const MATCH_STATUS_META: Record<ThreeWayMatchStatus, { label: string; tone: StatusTone }> = {
  MATCHED: { label: 'Khớp 3 chiều (100%)', tone: 'positive' },
  PARTIALLY_MATCHED: { label: 'Khớp một phần PO', tone: 'accent' },
  MISMATCHED: { label: 'Chênh lệch SL / Giá', tone: 'danger' },
  PENDING_REVIEW: { label: 'Chờ rà soát (Không PO)', tone: 'warning' },
}

const LINE_MATCH_META: Record<LineMatchStatus, { label: string; tone: StatusTone }> = {
  MATCHED: { label: 'Khớp', tone: 'positive' },
  QTY_MISMATCH: { label: 'Lệch SL', tone: 'danger' },
  PRICE_MISMATCH: { label: 'Lệch đơn giá', tone: 'warning' },
}

const INVOICE_PAYMENT_META: Record<SupplierInvoicePaymentStatus, { label: string; tone: StatusTone }> = {
  UNPAID: { label: 'Chưa thanh toán', tone: 'warning' },
  PARTIALLY_PAID: { label: 'Trả một phần', tone: 'accent' },
  PAID: { label: 'Đã trả đủ', tone: 'positive' },
}

function formatShortDate(iso?: string | null) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
}

export function AccountsPayablePage() {
  const { user } = useAuth()
  const roles = user?.roles ?? []
  const isShopOwner = roles.some((r) => ['SHOP_OWNER', 'ROLE_SHOP_OWNER'].includes(r.toUpperCase()))

  const [tab, setTab] = useState<ActiveTab>('suppliers')

  // Tab 1 filters
  const [supplierKeyword, setSupplierKeyword] = useState('')
  const deferredSupplierKeyword = useDeferredValue(supplierKeyword.trim())
  const [hasDebtOnly, setHasDebtOnly] = useState(false)
  const [supplierPage, setSupplierPage] = useState(0)

  // Tab 2 filters
  const [invKeyword, setInvKeyword] = useState('')
  const deferredInvKeyword = useDeferredValue(invKeyword.trim())
  const [invSupplierId, setInvSupplierId] = useState('')
  const [invMatchStatus, setInvMatchStatus] = useState<'' | ThreeWayMatchStatus>('')
  const [invPaymentStatus, setInvPaymentStatus] = useState<'' | SupplierInvoicePaymentStatus>('')
  const [invOverdueOnly, setInvOverdueOnly] = useState(false)
  const [invPage, setInvPage] = useState(0)

  // Modals
  const [profileTarget, setProfileTarget] = useState<SupplierPayableSummaryResponse | null>(null)
  const [proposeTarget, setProposeTarget] = useState<SupplierPayableSummaryResponse | null>(null)
  const [createInvoiceOpen, setCreateInvoiceOpen] = useState(false)
  const [prefillCandidate, setPrefillCandidate] = useState<PoMatchingCandidateResponse | null>(null)
  const [detailInvoiceId, setDetailInvoiceId] = useState<string | null>(null)

  // Queries
  const suppliersQuery = useGetSupplierPayablesQuery({
    page: supplierPage,
    size: 20,
    hasDebtOnly,
    ...(deferredSupplierKeyword ? { keyword: deferredSupplierKeyword } : {}),
    sortBy: 'totalRemaining',
    direction: 'desc',
  })

  const allSupplierOptionsQuery = useGetSupplierPayablesQuery({
    page: 0,
    size: 200,
    hasDebtOnly: false,
    sortBy: 'supplierName',
    direction: 'asc',
  })

  const invoicesQuery = useGetSupplierInvoicesQuery({
    page: invPage,
    size: 20,
    ...(invSupplierId ? { supplierId: invSupplierId } : {}),
    ...(invMatchStatus ? { matchingStatus: invMatchStatus } : {}),
    ...(invPaymentStatus ? { paymentStatus: invPaymentStatus } : {}),
    overdueOnly: invOverdueOnly,
    ...(deferredInvKeyword ? { keyword: deferredInvKeyword } : {}),
    sortBy: 'invoiceDate',
    direction: 'desc',
  })

  const [exportReconciliationPdf, pdfState] = useLazyExportSupplierReconciliationPdfQuery()
  const pendingPoCandidatesQuery = useGetPoMatchingCandidatesQuery(undefined)

  const suppliers = useMemo(() => suppliersQuery.data?.items ?? [], [suppliersQuery.data])
  const supplierOptions = useMemo(() => allSupplierOptionsQuery.data?.items ?? [], [allSupplierOptionsQuery.data])
  const invoices = useMemo(() => invoicesQuery.data?.items ?? [], [invoicesQuery.data])
  const awaitingInvoicePos = useMemo(
    () =>
      (pendingPoCandidatesQuery.data ?? []).filter(
        (po) =>
          po.confirmedGrns.length > 0 &&
          po.items.some((item) => item.remainingToInvoiceQty > 0),
      ),
    [pendingPoCandidatesQuery.data],
  )

  // KPI Aggregates computed from all suppliers snapshot
  const kpis = useMemo(() => {
    const all = supplierOptions
    let totalRemaining = 0
    let overdueAmount = 0
    let openInvoices = 0
    let mismatchedInvoices = 0
    let suppliersWithDebt = 0
    for (const s of all) {
      totalRemaining += s.totalRemaining ?? 0
      overdueAmount += s.overdueAmount ?? 0
      openInvoices += s.openInvoiceCount ?? 0
      mismatchedInvoices += s.mismatchedInvoiceCount ?? 0
      if ((s.totalRemaining ?? 0) > 0) suppliersWithDebt += 1
    }
    return { totalRemaining, overdueAmount, openInvoices, mismatchedInvoices, suppliersWithDebt }
  }, [supplierOptions])

  async function handleDownloadReconciliationPdf(supplier: SupplierPayableSummaryResponse) {
    try {
      const blob = await exportReconciliationPdf({ supplierId: supplier.supplierId }).unwrap()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `bien-ban-doi-chieu-cong-no-${supplier.supplierCode}.pdf`
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      toast.success(`Đã tải biên bản đối chiếu công nợ ${supplier.supplierName}.`, {
        className: OPERATIONAL_TOAST_CLASS,
      })
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  const supplierColumns: ManagementTableColumn<SupplierPayableSummaryResponse>[] = [
    {
      key: 'supplier',
      header: 'Nhà cung cấp',
      cell: (row) => (
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <CodeChip>{row.supplierCode}</CodeChip>
            <span className="font-semibold text-aqs-ink">{row.supplierName}</span>
          </div>
          <div className="text-xs text-aqs-ink-faint">
            {row.taxCode ? `MST: ${row.taxCode}` : ''}
            {row.phone ? ` · ${row.phone}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'profile',
      header: 'Tài khoản NH & Kỳ hạn',
      cell: (row) => (
        <div className="space-y-0.5 text-xs">
          <div className="font-medium text-aqs-ink">
            {row.bankAccountNo ? `${row.bankAccountNo} · ${row.bankName ?? ''}` : 'Chưa cập nhật STK'}
          </div>
          <div className="text-aqs-ink-faint">
            Kỳ hạn nợ: <strong>{row.defaultPaymentTermDays ?? 30} ngày</strong>
          </div>
        </div>
      ),
    },
    {
      key: 'totals',
      header: 'Phát sinh / Đã trả',
      align: 'right',
      cell: (row) => (
        <div className="space-y-0.5 text-xs tabular-nums">
          <div className="text-aqs-ink">HĐ: {formatVnd(row.totalInvoiced)}</div>
          <div className="text-aqs-positive">Đã trả: {formatVnd(row.totalPaid)}</div>
        </div>
      ),
    },
    {
      key: 'remaining',
      header: 'Còn phải trả',
      align: 'right',
      cell: (row) => (
        <div className="space-y-1">
          <div className="font-bold tabular-nums text-aqs-ink">{formatVnd(row.totalRemaining)}</div>
          <div className="flex flex-wrap justify-end gap-1">
            {row.overdueAmount > 0 && (
              <StatusBadge tone="danger">Quá hạn {formatVnd(row.overdueAmount)}</StatusBadge>
            )}
            {row.mismatchedInvoiceCount > 0 && (
              <StatusBadge tone="warning">{row.mismatchedInvoiceCount} HĐ lệch 3 chiều</StatusBadge>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      cell: (row) => (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<Landmark />}
            onClick={() => setProfileTarget(row)}
          >
            Hồ sơ TK & Kỳ hạn
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<Download />}
            loading={pdfState.isFetching}
            onClick={() => void handleDownloadReconciliationPdf(row)}
          >
            Biên bản đối chiếu PDF
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={<Wallet />}
            disabled={row.totalRemaining <= 0}
            onClick={() => setProposeTarget(row)}
          >
            Đề xuất phiếu chi
          </Button>
        </div>
      ),
    },
  ]

  const invoiceColumns: ManagementTableColumn<SupplierInvoiceListItemResponse>[] = [
    {
      key: 'code',
      header: 'Mã HĐ HT & Số HĐ NCC',
      cell: (row) => (
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <CodeChip>{row.systemInvoiceCode}</CodeChip>
            {row.poCode && (
              <span className="rounded-chip border border-aqs-border bg-aqs-surface-subtle px-1.5 py-0.5 font-mono text-[11px] font-semibold text-aqs-ink-muted">
                PO: {row.poCode}
              </span>
            )}
          </div>
          <div className="text-xs font-medium text-aqs-ink">
            Số HĐ NCC: <span className="font-mono">{row.supplierInvoiceNo}</span>
            {row.invoiceSymbol ? ` (${row.invoiceSymbol})` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'supplier',
      header: 'Nhà cung cấp & Ngày',
      cell: (row) => (
        <div className="space-y-0.5">
          <div className="font-semibold text-aqs-ink">{row.supplierName ?? row.supplierCode ?? '—'}</div>
          <div className="text-xs tabular-nums text-aqs-ink-faint">
            Ngày HĐ: {formatShortDate(row.invoiceDate)} · Hạn: {formatShortDate(row.dueDate)}
            {row.overdue && (
              <span className="ml-1.5 font-semibold text-aqs-danger">(Quá hạn)</span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'matching',
      header: 'Đối chiếu 3 chiều',
      cell: (row) => {
        const meta = MATCH_STATUS_META[row.matchingStatus]
        return (
          <div className="space-y-1">
            <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
            {(row.matchingStatus === 'MISMATCHED' || row.matchingStatus === 'PENDING_REVIEW') && (
              <div>
                {row.discrepancyApproved ? (
                  <StatusBadge tone="positive">Chủ CH đã duyệt ngoại lệ</StatusBadge>
                ) : (
                  <span className="text-[11px] font-semibold text-aqs-danger">Chặn chi tiền</span>
                )}
              </div>
            )}
          </div>
        )
      },
    },
    {
      key: 'amount',
      header: 'Tổng tiền & Còn nợ',
      align: 'right',
      cell: (row) => (
        <div className="space-y-0.5 tabular-nums">
          <div className="font-bold text-aqs-ink">{formatVnd(row.totalAmount)}</div>
          <div className="text-xs text-aqs-ink-muted">Còn nợ: {formatVnd(row.remainingAmount)}</div>
          {row.landedCostAmount > 0 && (
            <div className="text-[11px] text-aqs-ink-faint">
              Gồm CP mua: {formatVnd(row.landedCostAmount)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'payment',
      header: 'Thanh toán',
      cell: (row) => {
        const pMeta = INVOICE_PAYMENT_META[row.paymentStatus]
        return <StatusBadge tone={pMeta.tone}>{pMeta.label}</StatusBadge>
      },
    },
    {
      key: 'actions',
      header: 'Thao tác',
      align: 'right',
      cell: (row) => (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon={<Eye />}
          onClick={() => setDetailInvoiceId(row.supplierInvoiceId)}
        >
          Đối chiếu & Chi tiết
        </Button>
      ),
    },
  ]

  const hasInvFilters = Boolean(
    invKeyword.trim() || invSupplierId || invMatchStatus || invPaymentStatus || invOverdueOnly,
  )

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        group="Tài chính & Kế toán"
        breadcrumb="Công nợ phải trả NCC"
        title="Công nợ Nhà cung cấp & Đối chiếu 3 chiều (3-Way Matching)"
        description="Theo dõi công nợ phải trả theo nhà cung cấp, nhập hóa đơn đầu vào đối chiếu 3 chiều PO ↔ GRN ↔ Invoice, xuất biên bản đối chiếu PDF và đề xuất phiếu chi."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/app/payment-vouchers"
              className="inline-flex min-h-10 items-center gap-2 rounded-control border border-aqs-border-strong bg-aqs-surface px-3.5 text-sm font-semibold text-aqs-ink hover:bg-aqs-surface-subtle"
            >
              <Wallet className="h-4 w-4" />
              Mở Phiếu chi &amp; Sổ quỹ
            </Link>
            <Button
              type="button"
              variant="primary"
              icon={<FilePlus2 />}
              onClick={() => setCreateInvoiceOpen(true)}
            >
              Nhập Hóa đơn NCC
            </Button>
          </div>
        }
      />

      {/* KPI Cards */}
      <section aria-label="Tổng quan công nợ nhà cung cấp" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ManagementStatCard
          label="NCC còn dư nợ"
          value={kpis.suppliersWithDebt}
          loading={allSupplierOptionsQuery.isLoading}
          tone="accent"
          active={tab === 'suppliers' && hasDebtOnly}
          onClick={() => {
            setTab('suppliers')
            setHasDebtOnly((v) => !v)
            setSupplierPage(0)
          }}
        />
        <ManagementStatCard
          label="Hóa đơn chưa trả hết"
          value={kpis.openInvoices}
          loading={allSupplierOptionsQuery.isLoading}
          tone="warning"
          active={tab === 'invoices' && invPaymentStatus === 'UNPAID'}
          onClick={() => {
            setTab('invoices')
            setInvPaymentStatus(invPaymentStatus === 'UNPAID' ? '' : 'UNPAID')
            setInvPage(0)
          }}
        />
        <ManagementStatCard
          label="HĐ lệch đối chiếu 3 chiều"
          value={kpis.mismatchedInvoices}
          loading={allSupplierOptionsQuery.isLoading}
          tone={kpis.mismatchedInvoices > 0 ? 'danger' : 'positive'}
          active={tab === 'invoices' && invMatchStatus === 'MISMATCHED'}
          onClick={() => {
            setTab('invoices')
            setInvMatchStatus(invMatchStatus === 'MISMATCHED' ? '' : 'MISMATCHED')
            setInvPage(0)
          }}
        />
        <div className="flex flex-col justify-between gap-1.5 rounded-card border border-aqs-border bg-aqs-surface px-4 py-3.5">
          <span className="text-[12.5px] font-semibold text-aqs-ink-muted">Tổng công nợ phải trả NCC</span>
          <strong className="text-[22px] font-bold tabular-nums text-aqs-ink">
            {formatVnd(kpis.totalRemaining)}
          </strong>
          <span className="text-xs tabular-nums text-aqs-danger">
            Quá hạn: {formatVnd(kpis.overdueAmount)}
          </span>
        </div>
      </section>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Phân hệ Công nợ phải trả"
        className="flex flex-wrap gap-2 border-b border-aqs-border pb-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'suppliers'}
          onClick={() => setTab('suppliers')}
          className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-control border px-3.5 text-sm font-semibold transition-colors ${
            tab === 'suppliers'
              ? 'border-aqs-accent bg-aqs-accent text-white'
              : 'border-aqs-border bg-aqs-surface text-aqs-ink-muted hover:bg-aqs-surface-subtle hover:text-aqs-ink'
          }`}
        >
          <Building2 className="h-4 w-4" />
          Công nợ theo Nhà cung cấp
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'invoices'}
          onClick={() => setTab('invoices')}
          className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-control border px-3.5 text-sm font-semibold transition-colors ${
            tab === 'invoices'
              ? 'border-aqs-accent bg-aqs-accent text-white'
              : 'border-aqs-border bg-aqs-surface text-aqs-ink-muted hover:bg-aqs-surface-subtle hover:text-aqs-ink'
          }`}
        >
          <GitCompareArrows className="h-4 w-4" />
          Hóa đơn đầu vào &amp; Đối chiếu 3 chiều
        </button>
      </div>

      {/* TAB 1: Công nợ theo Nhà cung cấp */}
      {tab === 'suppliers' && (
        <>
          <ManagementFilterCard
            headingId="ap-supplier-filter"
            title="Tìm kiếm Nhà cung cấp"
            hasActiveFilters={Boolean(supplierKeyword.trim() || hasDebtOnly)}
            onReset={() => {
              setSupplierKeyword('')
              setHasDebtOnly(false)
              setSupplierPage(0)
            }}
            resultCount={
              suppliersQuery.data
                ? `Hiển thị ${suppliers.length} / ${suppliersQuery.data.totalElements.toLocaleString('vi-VN')} NCC`
                : undefined
            }
          >
            <div className="flex flex-wrap items-end gap-4">
              <ManagementSearch
                id="ap-sup-kw"
                label="Tìm nhà cung cấp"
                value={supplierKeyword}
                onChange={(val) => {
                  setSupplierKeyword(val)
                  setSupplierPage(0)
                }}
                placeholder="Mã NCC, tên NCC, mã số thuế, SĐT, email..."
              />
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-control border border-aqs-border-strong bg-aqs-surface px-3 text-sm font-medium text-aqs-ink">
                <input
                  type="checkbox"
                  checked={hasDebtOnly}
                  onChange={(e) => {
                    setHasDebtOnly(e.target.checked)
                    setSupplierPage(0)
                  }}
                  className="h-4 w-4 accent-aqs-accent"
                />
                Chỉ hiện NCC còn dư nợ
              </label>
            </div>
          </ManagementFilterCard>

          <ManagementPanel
            headingId="ap-supplier-table"
            title="Bảng tổng hợp công nợ theo Nhà cung cấp"
            description="Cập nhật thông tin tài khoản thụ hưởng & kỳ hạn nợ mặc định, xuất biên bản đối chiếu PDF hoặc đề xuất lập phiếu chi trả nợ."
            refreshing={suppliersQuery.isFetching && !suppliersQuery.isLoading}
            busy={suppliersQuery.isFetching}
            headerActions={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<RefreshCw />}
                onClick={() => void suppliersQuery.refetch()}
              >
                Làm mới
              </Button>
            }
          >
            {suppliersQuery.isLoading ? (
              <ManagementTableSkeleton rows={6} columns={5} />
            ) : suppliersQuery.isError ? (
              <ErrorState
                sectionLabel="Công nợ NCC"
                title="Không thể tải danh sách công nợ nhà cung cấp"
                message={normalizeApiError(suppliersQuery.error).message}
                retrying={suppliersQuery.isFetching}
                onRetry={() => void suppliersQuery.refetch()}
              />
            ) : suppliers.length === 0 ? (
              <EmptyState
                title="Không có nhà cung cấp phù hợp"
                search={supplierKeyword}
                hasFilters={hasDebtOnly}
                onClearSearch={() => setSupplierKeyword('')}
                onResetFilters={() => {
                  setSupplierKeyword('')
                  setHasDebtOnly(false)
                }}
              />
            ) : (
              <>
                <ManagementTable
                  labelledBy="ap-supplier-table"
                  columns={supplierColumns}
                  rows={suppliers}
                  rowKey={(row) => row.supplierId}
                  emptyMessage="Không có dữ liệu."
                />
                {suppliersQuery.data && (
                  <ManagementPagination
                    page={suppliersQuery.data.page}
                    totalPages={suppliersQuery.data.totalPages}
                    totalElements={suppliersQuery.data.totalElements}
                    shownCount={suppliers.length}
                    noun="nhà cung cấp"
                    disabled={suppliersQuery.isFetching}
                    onPageChange={setSupplierPage}
                  />
                )}
              </>
            )}
          </ManagementPanel>
        </>
      )}

      {/* TAB 2: Hóa đơn đầu vào & Đối chiếu 3 chiều */}
      {tab === 'invoices' && (
        <>
          {awaitingInvoicePos.length > 0 && (
            <section
              aria-label="Đơn mua hàng đã nhập kho chờ hóa đơn NCC"
              className="rounded-card border border-aqs-accent-border bg-aqs-accent-soft/50 p-4"
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-aqs-ink">
                    PO đã nhập kho chờ nhận Hóa đơn NCC ({awaitingInvoicePos.length})
                  </h2>
                  <p className="text-xs text-aqs-ink-muted">
                    Các đơn mua hàng đã có phiếu nhập kho (GRN) xác nhận nhưng chưa lên đủ hóa đơn đầu vào. Bấm để mở form điền sẵn 3 chiều.
                  </p>
                </div>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {awaitingInvoicePos.slice(0, 6).map((po) => {
                  const unlinkedGrns = po.confirmedGrns.filter((g) => !g.alreadyLinkedToInvoice).length
                  return (
                    <div
                      key={po.purchaseOrderId}
                      className="flex items-center justify-between gap-3 rounded-control border border-aqs-border bg-aqs-surface px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <CodeChip>{po.poCode}</CodeChip>
                          <StatusBadge tone="warning">
                            {unlinkedGrns > 0 ? `${unlinkedGrns} GRN mới` : `${po.confirmedGrns.length} GRN`}
                          </StatusBadge>
                        </div>
                        <p className="mt-1 truncate text-xs font-medium text-aqs-ink">
                          {po.supplierName ?? po.supplierCode ?? 'Nhà cung cấp'}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        icon={<FilePlus2 />}
                        onClick={() => {
                          setPrefillCandidate(po)
                          setCreateInvoiceOpen(true)
                        }}
                      >
                        Nhập HĐ
                      </Button>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          <ManagementFilterCard
            headingId="ap-inv-filter"
            title="Lọc Hóa đơn đầu vào & Trạng thái đối chiếu 3 chiều"
            hasActiveFilters={hasInvFilters}
            onReset={() => {
              setInvKeyword('')
              setInvSupplierId('')
              setInvMatchStatus('')
              setInvPaymentStatus('')
              setInvOverdueOnly(false)
              setInvPage(0)
            }}
            resultCount={
              invoicesQuery.data
                ? `Tìm thấy ${invoicesQuery.data.totalElements.toLocaleString('vi-VN')} hóa đơn`
                : undefined
            }
            summaryChips={
              <>
                {invMatchStatus && (
                  <ManagementFilterChip>Đối chiếu: {MATCH_STATUS_META[invMatchStatus].label}</ManagementFilterChip>
                )}
                {invPaymentStatus && (
                  <ManagementFilterChip>
                    Thanh toán: {INVOICE_PAYMENT_META[invPaymentStatus].label}
                  </ManagementFilterChip>
                )}
                {invOverdueOnly && <ManagementFilterChip>Chỉ quá hạn</ManagementFilterChip>}
              </>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <ManagementSearch
                id="ap-inv-kw"
                label="Tìm kiếm"
                value={invKeyword}
                onChange={(val) => {
                  setInvKeyword(val)
                  setInvPage(0)
                }}
                placeholder="Mã SINV, số HĐ NCC, ký hiệu..."
              />
              <ManagementSelect
                id="ap-inv-sup"
                label="Nhà cung cấp"
                value={invSupplierId}
                onChange={(val) => {
                  setInvSupplierId(val)
                  setInvPage(0)
                }}
              >
                <option value="">Tất cả nhà cung cấp</option>
                {supplierOptions.map((s) => (
                  <option key={s.supplierId} value={s.supplierId}>
                    {s.supplierCode} · {s.supplierName}
                  </option>
                ))}
              </ManagementSelect>
              <ManagementSelect
                id="ap-inv-match"
                label="Trạng thái 3-Way Match"
                value={invMatchStatus}
                onChange={(val) => {
                  setInvMatchStatus(val as '' | ThreeWayMatchStatus)
                  setInvPage(0)
                }}
              >
                <option value="">Tất cả trạng thái</option>
                {(Object.keys(MATCH_STATUS_META) as ThreeWayMatchStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {MATCH_STATUS_META[st].label}
                  </option>
                ))}
              </ManagementSelect>
              <ManagementSelect
                id="ap-inv-pay"
                label="Trạng thái thanh toán"
                value={invPaymentStatus}
                onChange={(val) => {
                  setInvPaymentStatus(val as '' | SupplierInvoicePaymentStatus)
                  setInvPage(0)
                }}
              >
                <option value="">Tất cả</option>
                {(Object.keys(INVOICE_PAYMENT_META) as SupplierInvoicePaymentStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {INVOICE_PAYMENT_META[st].label}
                  </option>
                ))}
              </ManagementSelect>
              <div className="flex items-end">
                <label className="inline-flex h-10 w-full cursor-pointer items-center gap-2 rounded-control border border-aqs-border-strong bg-aqs-surface px-3 text-sm font-medium text-aqs-ink">
                  <input
                    type="checkbox"
                    checked={invOverdueOnly}
                    onChange={(e) => {
                      setInvOverdueOnly(e.target.checked)
                      setInvPage(0)
                    }}
                    className="h-4 w-4 accent-aqs-accent"
                  />
                  Chỉ quá hạn thanh toán
                </label>
              </div>
            </div>
          </ManagementFilterCard>

          <ManagementPanel
            headingId="ap-inv-table"
            title="Danh sách Hóa đơn Nhà cung cấp"
            description="Hóa đơn có trạng thái Chênh lệch (MISMATCHED) hoặc Chờ rà soát (PENDING_REVIEW) bị chặn thanh toán cho tới khi chạy lại đối chiếu khớp hoặc được Chủ cửa hàng phê duyệt ngoại lệ."
            refreshing={invoicesQuery.isFetching && !invoicesQuery.isLoading}
            busy={invoicesQuery.isFetching}
            headerActions={
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<RefreshCw />}
                onClick={() => void invoicesQuery.refetch()}
              >
                Làm mới
              </Button>
            }
          >
            {invoicesQuery.isLoading ? (
              <ManagementTableSkeleton rows={6} columns={6} />
            ) : invoicesQuery.isError ? (
              <ErrorState
                sectionLabel="Hóa đơn NCC"
                title="Không thể tải danh sách hóa đơn nhà cung cấp"
                message={normalizeApiError(invoicesQuery.error).message}
                retrying={invoicesQuery.isFetching}
                onRetry={() => void invoicesQuery.refetch()}
              />
            ) : invoices.length === 0 ? (
              <EmptyState
                title="Chưa có hóa đơn nhà cung cấp phù hợp"
                search={invKeyword}
                hasFilters={hasInvFilters}
                onClearSearch={() => setInvKeyword('')}
                onResetFilters={() => {
                  setInvKeyword('')
                  setInvSupplierId('')
                  setInvMatchStatus('')
                  setInvPaymentStatus('')
                  setInvOverdueOnly(false)
                }}
              />
            ) : (
              <>
                <ManagementTable
                  labelledBy="ap-inv-table"
                  columns={invoiceColumns}
                  rows={invoices}
                  rowKey={(row) => row.supplierInvoiceId}
                  emptyMessage="Không có hóa đơn."
                />
                {invoicesQuery.data && (
                  <ManagementPagination
                    page={invoicesQuery.data.page}
                    totalPages={invoicesQuery.data.totalPages}
                    totalElements={invoicesQuery.data.totalElements}
                    shownCount={invoices.length}
                    noun="hóa đơn"
                    disabled={invoicesQuery.isFetching}
                    onPageChange={setInvPage}
                  />
                )}
              </>
            )}
          </ManagementPanel>
        </>
      )}

      {/* Modals */}
      {profileTarget && (
        <SupplierFinanceProfileModal
          supplier={profileTarget}
          onClose={() => setProfileTarget(null)}
        />
      )}

      {proposeTarget && (
        <ProposePaymentVoucherModal
          supplier={proposeTarget}
          onClose={() => setProposeTarget(null)}
        />
      )}

      {createInvoiceOpen && (
        <CreateSupplierInvoiceModal
          suppliers={supplierOptions}
          initialCandidate={prefillCandidate}
          onClose={() => {
            setCreateInvoiceOpen(false)
            setPrefillCandidate(null)
          }}
          onCreated={(invoiceId) => {
            setCreateInvoiceOpen(false)
            setPrefillCandidate(null)
            setTab('invoices')
            setDetailInvoiceId(invoiceId)
          }}
        />
      )}

      {detailInvoiceId && (
        <SupplierInvoiceDetailModal
          invoiceId={detailInvoiceId}
          isShopOwner={isShopOwner}
          onClose={() => setDetailInvoiceId(null)}
        />
      )}
    </ManagementPageShell>
  )
}

function SupplierFinanceProfileModal({
  supplier,
  onClose,
}: {
  supplier: SupplierPayableSummaryResponse
  onClose: () => void
}) {
  const [bankName, setBankName] = useState(supplier.bankName ?? '')
  const [bankBranch, setBankBranch] = useState('')
  const [bankAccountNo, setBankAccountNo] = useState(supplier.bankAccountNo ?? '')
  const [bankAccountHolder, setBankAccountHolder] = useState(supplier.bankAccountHolder ?? '')
  const [termDays, setTermDays] = useState(String(supplier.defaultPaymentTermDays ?? 30))
  const [creditLimit, setCreditLimit] = useState('')
  const [note, setNote] = useState('')

  const [updateProfile, state] = useUpdateSupplierFinanceProfileMutation()

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    try {
      await updateProfile({
        supplierId: supplier.supplierId,
        body: {
          bankName: bankName.trim() || undefined,
          bankBranch: bankBranch.trim() || undefined,
          bankAccountNo: bankAccountNo.trim() || undefined,
          bankAccountHolder: bankAccountHolder.trim() || undefined,
          defaultPaymentTermDays: Math.max(0, Number.parseInt(termDays || '30', 10) || 0),
          creditLimit: creditLimit.trim() ? Number(creditLimit) : undefined,
          note: note.trim() || undefined,
        },
      }).unwrap()
      toast.success('Đã cập nhật hồ sơ tài chính nhà cung cấp.', {
        className: OPERATIONAL_TOAST_CLASS,
      })
      onClose()
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  return (
    <ManagementDialog
      title={`Hồ sơ TK & Kỳ hạn nợ · ${supplier.supplierCode} — ${supplier.supplierName}`}
      onClose={onClose}
      closeDisabled={state.isLoading}
      size="wide"
    >
      <ManagementForm
        onSubmit={handleSubmit}
        onClose={onClose}
        closeDisabled={state.isLoading}
        submitLoading={state.isLoading}
        submitLabel="Lưu hồ sơ tài chính"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <ManagementFormField id="sfp-bank" label="Ngân hàng thụ hưởng">
            <input
              id="sfp-bank"
              maxLength={150}
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="VD: Techcombank / Vietcombank"
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField id="sfp-branch" label="Chi nhánh ngân hàng">
            <input
              id="sfp-branch"
              maxLength={150}
              value={bankBranch}
              onChange={(e) => setBankBranch(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField id="sfp-accNo" label="Số tài khoản ngân hàng">
            <input
              id="sfp-accNo"
              maxLength={60}
              value={bankAccountNo}
              onChange={(e) => setBankAccountNo(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField id="sfp-holder" label="Tên chủ tài khoản">
            <input
              id="sfp-holder"
              maxLength={150}
              value={bankAccountHolder}
              onChange={(e) => setBankAccountHolder(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField id="sfp-term" label="Kỳ hạn thanh toán mặc định (ngày)">
            <input
              id="sfp-term"
              type="number"
              min="0"
              value={termDays}
              onChange={(e) => setTermDays(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField id="sfp-limit" label="Hạn mức công nợ NCC (VND, tùy chọn)">
            <input
              id="sfp-limit"
              type="number"
              min="0"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
        </div>
        <ManagementFormField id="sfp-note" label="Ghi chú">
          <textarea
            id="sfp-note"
            rows={2}
            maxLength={2000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={managementFieldClass}
          />
        </ManagementFormField>
      </ManagementForm>
    </ManagementDialog>
  )
}

function ProposePaymentVoucherModal({
  supplier,
  onClose,
}: {
  supplier: SupplierPayableSummaryResponse
  onClose: () => void
}) {
  const cashAccountsQuery = useGetCashAccountsQuery()
  const activeAccounts = useMemo(
    () => (cashAccountsQuery.data ?? []).filter((a) => a.status === 'ACTIVE'),
    [cashAccountsQuery.data],
  )
  const invoicesQuery = useGetSupplierInvoicesQuery({
    supplierId: supplier.supplierId,
    page: 0,
    size: 100,
    sortBy: 'dueDate',
    direction: 'asc',
  })

  const openInvoices = useMemo(
    () =>
      (invoicesQuery.data?.items ?? []).filter(
        (inv) => inv.status === 'CONFIRMED' && inv.paymentStatus !== 'PAID' && inv.remainingAmount > 0,
      ),
    [invoicesQuery.data],
  )

  const [cashAccountId, setCashAccountId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<VoucherPaymentMethod>('BANK_TRANSFER')
  const [allocationMode, setAllocationMode] = useState<'FIFO' | 'SPECIFIC'>('FIFO')
  const [totalPayAmount, setTotalPayAmount] = useState(String(Math.round(supplier.totalRemaining)))
  const [totalDiscountAmount, setTotalDiscountAmount] = useState('0')
  const [specificLines, setSpecificLines] = useState<
    Record<string, { selected: boolean; allocatedAmount: string; discountAmount: string }>
  >({})
  const [reason, setReason] = useState('')
  const [submitImmediately, setSubmitImmediately] = useState(true)

  const effectiveCashAccountId = cashAccountId || activeAccounts[0]?.cashAccountId || ''

  const [proposeVoucher, state] = useProposeSupplierPaymentVoucherMutation()

  const specificTotals = useMemo(() => {
    let pay = 0
    let disc = 0
    const lines: { supplierInvoiceId: string; allocatedAmount: number; discountAmount: number }[] = []
    for (const inv of openInvoices) {
      const entry = specificLines[inv.supplierInvoiceId]
      if (!entry?.selected) continue
      const amt = Number(entry.allocatedAmount || 0)
      const d = Number(entry.discountAmount || 0)
      if (amt > 0 || d > 0) {
        pay += amt
        disc += d
        lines.push({ supplierInvoiceId: inv.supplierInvoiceId, allocatedAmount: amt, discountAmount: d })
      }
    }
    return { pay, disc, lines }
  }, [openInvoices, specificLines])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!effectiveCashAccountId) {
      toast.error('Vui lòng chọn tài khoản quỹ chi tiền.', { className: OPERATIONAL_TOAST_CLASS })
      return
    }
    try {
      const body =
        allocationMode === 'FIFO'
          ? {
              supplierId: supplier.supplierId,
              cashAccountId: effectiveCashAccountId,
              paymentMethod,
              allocationMode: 'FIFO' as const,
              totalPayAmount: Number(totalPayAmount),
              totalDiscountAmount: Number(totalDiscountAmount) > 0 ? Number(totalDiscountAmount) : undefined,
              reason: reason.trim() || undefined,
              submitImmediately,
            }
          : {
              supplierId: supplier.supplierId,
              cashAccountId: effectiveCashAccountId,
              paymentMethod,
              allocationMode: 'SPECIFIC' as const,
              totalPayAmount: specificTotals.pay,
              totalDiscountAmount: specificTotals.disc > 0 ? specificTotals.disc : undefined,
              specificLines: specificTotals.lines,
              reason: reason.trim() || undefined,
              submitImmediately,
            }

      const res = await proposeVoucher(body).unwrap()
      toast.success(
        `Đã tạo đề nghị thanh toán ${res.voucherCode} (${formatVnd(res.amount)}, ${res.allocatedInvoiceCount} hóa đơn).`,
        { className: OPERATIONAL_TOAST_CLASS },
      )
      onClose()
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  const effectivePay = allocationMode === 'FIFO' ? Number(totalPayAmount || 0) : specificTotals.pay

  return (
    <ManagementDialog
      title={`Đề xuất lập phiếu chi trả nợ · ${supplier.supplierName}`}
      onClose={onClose}
      closeDisabled={state.isLoading}
      size="wide"
    >
      <ManagementForm
        onSubmit={handleSubmit}
        onClose={onClose}
        closeDisabled={state.isLoading}
        submitLoading={state.isLoading}
        submitDisabled={effectivePay <= 0}
        submitLabel="Tạo đề nghị phiếu chi"
      >
        {supplier.mismatchedInvoiceCount > 0 && (
          <Notice tone="warning" title="Lưu ý đối chiếu 3 chiều">
            Nhà cung cấp có {supplier.mismatchedInvoiceCount} hóa đơn đang lệch đối chiếu 3 chiều chưa được Chủ cửa hàng phê duyệt ngoại lệ; hệ thống sẽ tự động bỏ qua các hóa đơn này khi lập phiếu chi.
          </Notice>
        )}

        {effectivePay > 20_000_000 && (
          <Notice tone="warning" title="Yêu cầu Chủ cửa hàng duyệt">
            Số tiền đề nghị chi vượt 20.000.000 ₫ — phiếu chi sinh ra sẽ cần Chủ cửa hàng (SHOP_OWNER) phê duyệt trước khi chi tiền.
          </Notice>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <ManagementFormField id="pp-account" label="Tài khoản quỹ chi tiền *">
            <select
              id="pp-account"
              value={effectiveCashAccountId}
              onChange={(e) => {
                const nextId = e.target.value
                setCashAccountId(nextId)
                const acc = activeAccounts.find((a) => a.cashAccountId === nextId)
                if (acc) setPaymentMethod(acc.accountType === 'BANK' ? 'BANK_TRANSFER' : 'CASH')
              }}
              className={managementFieldClass}
            >
              {activeAccounts.map((acc) => (
                <option key={acc.cashAccountId} value={acc.cashAccountId}>
                  {acc.accountCode} · {acc.accountName} ({formatVnd(acc.currentBalance)})
                </option>
              ))}
            </select>
          </ManagementFormField>

          <ManagementFormField id="pp-method" label="Phương thức chi tiền *">
            <select
              id="pp-method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as VoucherPaymentMethod)}
              className={managementFieldClass}
            >
              <option value="BANK_TRANSFER">Chuyển khoản NH (Ủy nhiệm chi UNC)</option>
              <option value="CASH">Tiền mặt (Phiếu chi 02-TT)</option>
            </select>
          </ManagementFormField>
        </div>

        {/* Mode Selector */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-aqs-ink-muted">Chế độ phân bổ trả nợ hóa đơn</div>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                {
                  id: 'FIFO',
                  title: 'FIFO tự động (Đến hạn trước trả trước)',
                  desc: 'Hệ thống tự phân bổ số tiền chi vào các hóa đơn hợp lệ cũ nhất trước.',
                },
                {
                  id: 'SPECIFIC',
                  title: 'Chọn đích danh từng hóa đơn',
                  desc: 'Chỉ định chính xác số tiền thực trả & chiết khấu cho từng hóa đơn.',
                },
              ] as const
            ).map((opt) => {
              const active = allocationMode === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAllocationMode(opt.id)}
                  className={`cursor-pointer rounded-card border p-3 text-left transition-colors ${
                    active
                      ? 'border-aqs-accent bg-aqs-accent-soft/60 ring-1 ring-inset ring-aqs-accent'
                      : 'border-aqs-border bg-aqs-surface hover:bg-aqs-surface-subtle'
                  }`}
                >
                  <div className="text-sm font-bold text-aqs-ink">{opt.title}</div>
                  <div className="mt-0.5 text-xs text-aqs-ink-muted">{opt.desc}</div>
                </button>
              )
            })}
          </div>
        </div>

        {allocationMode === 'FIFO' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <ManagementFormField
              id="pp-fifo-pay"
              label="Tổng số tiền thực chi (VND) *"
              hint={`Tổng còn nợ hiện tại: ${formatVnd(supplier.totalRemaining)}`}
            >
              <input
                id="pp-fifo-pay"
                type="number"
                min="1"
                value={totalPayAmount}
                onChange={(e) => setTotalPayAmount(e.target.value)}
                className={managementFieldClass}
              />
            </ManagementFormField>
            <ManagementFormField id="pp-fifo-disc" label="Chiết khấu thanh toán được hưởng (VND)">
              <input
                id="pp-fifo-disc"
                type="number"
                min="0"
                value={totalDiscountAmount}
                onChange={(e) => setTotalDiscountAmount(e.target.value)}
                className={managementFieldClass}
              />
            </ManagementFormField>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="overflow-x-auto rounded-card border border-aqs-border">
              <table className="min-w-full border-collapse text-xs">
                <thead className="bg-aqs-surface-subtle text-left text-aqs-ink-faint">
                  <tr className="border-b border-aqs-border">
                    <th className="px-3 py-2">Chọn</th>
                    <th className="px-3 py-2">Hóa đơn</th>
                    <th className="px-3 py-2">3-Way Match</th>
                    <th className="px-3 py-2 text-right">Còn nợ</th>
                    <th className="px-3 py-2 text-right">Số tiền trả</th>
                    <th className="px-3 py-2 text-right">Chiết khấu TT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aqs-divider">
                  {openInvoices.map((inv) => {
                    const blocked =
                      (inv.matchingStatus === 'MISMATCHED' || inv.matchingStatus === 'PENDING_REVIEW') &&
                      !inv.discrepancyApproved
                    const line = specificLines[inv.supplierInvoiceId] ?? {
                      selected: false,
                      allocatedAmount: String(inv.remainingAmount),
                      discountAmount: '0',
                    }
                    return (
                      <tr key={inv.supplierInvoiceId} className={blocked ? 'bg-aqs-danger-soft/30 opacity-70' : ''}>
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            disabled={blocked}
                            checked={line.selected}
                            onChange={(e) =>
                              setSpecificLines((prev) => ({
                                ...prev,
                                [inv.supplierInvoiceId]: {
                                  ...line,
                                  selected: e.target.checked,
                                },
                              }))
                            }
                            className="h-4 w-4 accent-aqs-accent"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-mono font-bold text-aqs-ink">{inv.systemInvoiceCode}</div>
                          <div className="text-[11px] text-aqs-ink-faint">
                            NCC: {inv.supplierInvoiceNo} · Hạn {formatShortDate(inv.dueDate)}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <StatusBadge tone={MATCH_STATUS_META[inv.matchingStatus].tone}>
                            {MATCH_STATUS_META[inv.matchingStatus].label}
                          </StatusBadge>
                          {blocked && (
                            <div className="mt-0.5 text-[10.5px] font-semibold text-aqs-danger">
                              Chặn chi (chưa duyệt ngoại lệ)
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {formatVnd(inv.remainingAmount)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min="0"
                            disabled={blocked || !line.selected}
                            value={line.allocatedAmount}
                            onChange={(e) =>
                              setSpecificLines((prev) => ({
                                ...prev,
                                [inv.supplierInvoiceId]: { ...line, allocatedAmount: e.target.value },
                              }))
                            }
                            className="h-8 w-32 rounded-control border border-aqs-border-strong bg-aqs-surface px-2 text-right tabular-nums disabled:bg-aqs-surface-subtle"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min="0"
                            disabled={blocked || !line.selected}
                            value={line.discountAmount}
                            onChange={(e) =>
                              setSpecificLines((prev) => ({
                                ...prev,
                                [inv.supplierInvoiceId]: { ...line, discountAmount: e.target.value },
                              }))
                            }
                            className="h-8 w-28 rounded-control border border-aqs-border-strong bg-aqs-surface px-2 text-right tabular-nums disabled:bg-aqs-surface-subtle"
                          />
                        </td>
                      </tr>
                    )
                  })}
                  {openInvoices.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-aqs-ink-muted">
                        Không có hóa đơn mở nào của nhà cung cấp này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap justify-end gap-4 text-xs font-semibold text-aqs-ink">
              <span>Tổng thực chi: {formatVnd(specificTotals.pay)}</span>
              <span className="text-aqs-positive">Tổng chiết khấu: {formatVnd(specificTotals.disc)}</span>
            </div>
          </div>
        )}

        <ManagementFormField id="pp-reason" label="Nội dung chi (tự sinh nếu bỏ trống)">
          <input
            id="pp-reason"
            maxLength={2000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={`Thanh toán công nợ NCC ${supplier.supplierName}...`}
            className={managementFieldClass}
          />
        </ManagementFormField>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-aqs-ink">
          <input
            type="checkbox"
            checked={submitImmediately}
            onChange={(e) => setSubmitImmediately(e.target.checked)}
            className="h-4 w-4 accent-aqs-accent"
          />
          Trình duyệt ngay phiếu chi sau khi đề xuất
        </label>
      </ManagementForm>
    </ManagementDialog>
  )
}

interface InvoiceLineDraft {
  key: string
  purchaseOrderItemId?: string
  variantId: string
  sku: string
  productName: string
  unit: string
  invoicedQty: string
  invoicedUnitCost: string
  discountAmount: string
  vatRate: string
}

function CreateSupplierInvoiceModal({
  suppliers,
  initialCandidate,
  onClose,
  onCreated,
}: {
  suppliers: SupplierPayableSummaryResponse[]
  initialCandidate?: PoMatchingCandidateResponse | null
  onClose: () => void
  onCreated: (invoiceId: string) => void
}) {
  const [supplierId, setSupplierId] = useState(initialCandidate?.supplierId ?? '')
  const [purchaseOrderId, setPurchaseOrderId] = useState(initialCandidate?.purchaseOrderId ?? '')
  const [selectedGrnIds, setSelectedGrnIds] = useState<string[]>(() => {
    if (!initialCandidate) return []
    const preferred = initialCandidate.confirmedGrns.filter((g) => !g.alreadyLinkedToInvoice)
    return (preferred.length > 0 ? preferred : initialCandidate.confirmedGrns).map((g) => g.goodsReceiptId)
  })
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('')
  const [invoiceSymbol, setInvoiceSymbol] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [dueDate, setDueDate] = useState('')
  const [headerDiscount, setHeaderDiscount] = useState('0')
  const [landedCostAmount, setLandedCostAmount] = useState('0')
  const [attachmentUrl, setAttachmentUrl] = useState('')
  const [note, setNote] = useState('')
  const [lines, setLines] = useState<InvoiceLineDraft[]>(() => {
    if (!initialCandidate) return []
    return initialCandidate.items.map((item, idx) => ({
      key: `${item.purchaseOrderItemId}-${idx}`,
      purchaseOrderItemId: item.purchaseOrderItemId,
      variantId: item.variantId,
      sku: item.sku,
      productName: item.productName,
      unit: item.unit ?? '',
      invoicedQty: String(item.remainingToInvoiceQty > 0 ? item.remainingToInvoiceQty : item.quantityOrdered),
      invoicedUnitCost: String(item.unitCost),
      discountAmount: '0',
      vatRate: '0',
    }))
  })
  const [issues, setIssues] = useState<ValidationIssue[]>([])

  const poCandidatesQuery = useGetPoMatchingCandidatesQuery(supplierId || undefined, {
    skip: !supplierId,
  })
  const poCandidates = useMemo(() => poCandidatesQuery.data ?? [], [poCandidatesQuery.data])
  const selectedPo: PoMatchingCandidateResponse | undefined = useMemo(
    () => poCandidates.find((po) => po.purchaseOrderId === purchaseOrderId),
    [poCandidates, purchaseOrderId],
  )

  const [createInvoice, createState] = useCreateSupplierInvoiceMutation()

  function handleSupplierChange(nextId: string) {
    setSupplierId(nextId)
    setPurchaseOrderId('')
    setSelectedGrnIds([])
    setLines([])
  }

  function handlePoChange(nextPoId: string) {
    setPurchaseOrderId(nextPoId)
    const po = poCandidates.find((p) => p.purchaseOrderId === nextPoId)
    if (!po) {
      setSelectedGrnIds([])
      setLines([])
      return
    }
    const preferredGrns = po.confirmedGrns.filter((g) => !g.alreadyLinkedToInvoice)
    setSelectedGrnIds(
      (preferredGrns.length > 0 ? preferredGrns : po.confirmedGrns).map((g) => g.goodsReceiptId),
    )
    setLines(
      po.items.map((item, idx) => ({
        key: `${item.purchaseOrderItemId}-${idx}`,
        purchaseOrderItemId: item.purchaseOrderItemId,
        variantId: item.variantId,
        sku: item.sku,
        productName: item.productName,
        unit: item.unit ?? '',
        invoicedQty: String(item.remainingToInvoiceQty > 0 ? item.remainingToInvoiceQty : item.quantityOrdered),
        invoicedUnitCost: String(item.unitCost),
        discountAmount: '0',
        vatRate: '0',
      })),
    )
  }

  function updateLine(key: string, patch: Partial<InvoiceLineDraft>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  }

  function removeLine(key: string) {
    setLines((prev) => prev.filter((l) => l.key !== key))
  }

  const totals = useMemo(() => {
    let goodsSubtotal = 0
    let totalVat = 0
    for (const l of lines) {
      const qty = Number(l.invoicedQty) || 0
      const cost = Number(l.invoicedUnitCost) || 0
      const disc = Number(l.discountAmount) || 0
      const vatRate = Number(l.vatRate) || 0
      const net = Math.max(0, qty * cost - disc)
      const vat = (net * vatRate) / 100
      goodsSubtotal += net
      totalVat += vat
    }
    const hDisc = Number(headerDiscount) || 0
    const landed = Number(landedCostAmount) || 0
    const grandTotal = Math.max(0, goodsSubtotal - hDisc + totalVat + landed)
    return { goodsSubtotal, totalVat, landed, grandTotal }
  }, [headerDiscount, landedCostAmount, lines])

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const nextIssues: ValidationIssue[] = []
    if (!supplierId) {
      nextIssues.push({ fieldId: 'ci-sup', label: 'Nhà cung cấp', message: 'Chọn nhà cung cấp.' })
    }
    if (!supplierInvoiceNo.trim()) {
      nextIssues.push({ fieldId: 'ci-invNo', label: 'Số hóa đơn NCC', message: 'Nhập số hóa đơn.' })
    }
    if (!invoiceDate) {
      nextIssues.push({ fieldId: 'ci-invDate', label: 'Ngày hóa đơn', message: 'Chọn ngày lập hóa đơn.' })
    }
    if (lines.length === 0) {
      nextIssues.push({
        fieldId: 'ci-po',
        label: 'Dòng hàng hóa',
        message: 'Chọn đơn mua hàng (PO) để nạp các dòng hàng cần ghi nhận hóa đơn.',
      })
    }
    if (nextIssues.length > 0) {
      setIssues(nextIssues)
      return
    }
    setIssues([])

    try {
      const created = await createInvoice({
        supplierId,
        purchaseOrderId: purchaseOrderId || undefined,
        goodsReceiptIds: purchaseOrderId && selectedGrnIds.length > 0 ? selectedGrnIds : undefined,
        supplierInvoiceNo: supplierInvoiceNo.trim(),
        invoiceSymbol: invoiceSymbol.trim() || undefined,
        invoiceDate,
        dueDate: dueDate || undefined,
        discountAmount: Number(headerDiscount) || 0,
        landedCostAmount: Number(landedCostAmount) || 0,
        attachmentUrl: attachmentUrl.trim() || undefined,
        note: note.trim() || undefined,
        items: lines.map((l) => ({
          purchaseOrderItemId: l.purchaseOrderItemId,
          variantId: l.variantId,
          invoicedQty: Number(l.invoicedQty),
          invoicedUnitCost: Number(l.invoicedUnitCost),
          discountAmount: Number(l.discountAmount) || 0,
          vatRate: Number(l.vatRate) || 0,
        })),
      }).unwrap()

      toast.success(`Đã ghi nhận hóa đơn ${created.systemInvoiceCode} và chạy đối chiếu 3 chiều.`, {
        className: OPERATIONAL_TOAST_CLASS,
      })
      onCreated(created.supplierInvoiceId)
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  return (
    <ManagementDialog
      title="Nhập Hóa đơn Nhà cung cấp & Đối chiếu 3 chiều"
      onClose={onClose}
      closeDisabled={createState.isLoading}
      size="xl"
    >
      <ManagementForm
        onSubmit={handleSubmit}
        onClose={onClose}
        closeDisabled={createState.isLoading}
        submitLoading={createState.isLoading}
        submitLabel="Ghi nhận hóa đơn & Đối chiếu 3 chiều"
      >
        <ValidationSummary issues={issues} />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <ManagementFormField id="ci-sup" label="Nhà cung cấp *">
            <select
              id="ci-sup"
              value={supplierId}
              onChange={(e) => handleSupplierChange(e.target.value)}
              className={managementFieldClass}
            >
              <option value="">Chọn nhà cung cấp...</option>
              {suppliers.map((s) => (
                <option key={s.supplierId} value={s.supplierId}>
                  {s.supplierCode} · {s.supplierName}
                </option>
              ))}
            </select>
          </ManagementFormField>

          <div className="sm:col-span-2">
            <ManagementFormField
              id="ci-po"
              label="Đơn mua hàng (PO) đối chiếu"
              hint={
                supplierId && poCandidatesQuery.isLoading
                  ? 'Đang tải danh sách PO & phiếu nhập kho (GRN)...'
                  : 'Chọn PO để tự động nạp dòng hàng & phiếu nhập kho đã xác nhận (CONFIRMED).'
              }
            >
              <select
                id="ci-po"
                value={purchaseOrderId}
                disabled={!supplierId || poCandidatesQuery.isLoading}
                onChange={(e) => handlePoChange(e.target.value)}
                className={managementFieldClass}
              >
                <option value="">Chọn PO đối chiếu...</option>
                {poCandidates.map((po) => (
                  <option key={po.purchaseOrderId} value={po.purchaseOrderId}>
                    {po.poCode} · {formatShortDate(po.orderDate)} · {formatVnd(po.totalAmount)} ({po.confirmedGrns.length} GRN xác nhận)
                  </option>
                ))}
              </select>
            </ManagementFormField>
          </div>
        </div>

        {/* Confirmed GRNs selector */}
        {selectedPo && (
          <div className="rounded-card border border-aqs-border bg-aqs-surface-subtle p-3.5">
            <div className="mb-2 text-xs font-bold text-aqs-ink">
              Phiếu nhập kho (GRN CONFIRMED) gắn với {selectedPo.poCode}
            </div>
            {selectedPo.confirmedGrns.length === 0 ? (
              <p className="text-xs font-medium text-aqs-danger">
                PO này chưa có phiếu nhập kho (GRN) xác nhận — nếu lập hóa đơn ngay sẽ bị đánh dấu MISMATCHED.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectedPo.confirmedGrns.map((grn) => {
                  const checked = selectedGrnIds.includes(grn.goodsReceiptId)
                  return (
                    <label
                      key={grn.goodsReceiptId}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-control border px-3 py-1.5 text-xs font-medium ${
                        checked
                          ? 'border-aqs-accent bg-aqs-accent-soft text-aqs-accent-hover'
                          : 'border-aqs-border bg-aqs-surface text-aqs-ink-muted'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedGrnIds((prev) =>
                            e.target.checked
                              ? [...prev, grn.goodsReceiptId]
                              : prev.filter((id) => id !== grn.goodsReceiptId),
                          )
                        }
                        className="h-3.5 w-3.5 accent-aqs-accent"
                      />
                      <span className="font-mono font-bold">{grn.receiptCode}</span>
                      <span>({formatShortDate(grn.receiptDate)})</span>
                      {grn.alreadyLinkedToInvoice && (
                        <span className="text-[10.5px] text-aqs-warning">Đã liên kết HĐ trước</span>
                      )}
                    </label>
                  )
                })}
              </div>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ManagementFormField id="ci-invNo" label="Số hóa đơn NCC *">
            <input
              id="ci-invNo"
              maxLength={100}
              value={supplierInvoiceNo}
              onChange={(e) => setSupplierInvoiceNo(e.target.value)}
              placeholder="0001234"
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField id="ci-symbol" label="Ký hiệu hóa đơn">
            <input
              id="ci-symbol"
              maxLength={30}
              value={invoiceSymbol}
              onChange={(e) => setInvoiceSymbol(e.target.value)}
              placeholder="1C26TAA"
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField id="ci-invDate" label="Ngày lập hóa đơn *">
            <input
              id="ci-invDate"
              type="date"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField id="ci-dueDate" label="Hạn thanh toán (tự tính nếu trống)">
            <input
              id="ci-dueDate"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
        </div>

        {/* Line Items */}
        {lines.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-aqs-ink">Chi tiết dòng hàng trên hóa đơn</div>
            <div className="overflow-x-auto rounded-card border border-aqs-border">
              <table className="min-w-[820px] w-full border-collapse text-xs">
                <thead className="bg-aqs-surface-subtle text-left text-aqs-ink-faint">
                  <tr className="border-b border-aqs-border">
                    <th className="px-3 py-2">SKU / Hàng hóa</th>
                    <th className="px-3 py-2 text-right">SL hóa đơn *</th>
                    <th className="px-3 py-2 text-right">Đơn giá HĐ *</th>
                    <th className="px-3 py-2 text-right">Chiết khấu dòng</th>
                    <th className="px-3 py-2 text-right">VAT (%)</th>
                    <th className="px-3 py-2 text-right">Thành tiền sau VAT</th>
                    <th className="px-2 py-2 text-center">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aqs-divider">
                  {lines.map((line) => {
                    const qty = Number(line.invoicedQty) || 0
                    const cost = Number(line.invoicedUnitCost) || 0
                    const disc = Number(line.discountAmount) || 0
                    const vatRate = Number(line.vatRate) || 0
                    const net = Math.max(0, qty * cost - disc)
                    const total = net + (net * vatRate) / 100
                    return (
                      <tr key={line.key}>
                        <td className="px-3 py-2">
                          <div className="font-mono font-bold text-aqs-ink">{line.sku}</div>
                          <div className="text-[11px] text-aqs-ink-muted">
                            {line.productName} {line.unit ? `(${line.unit})` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={line.invoicedQty}
                            onChange={(e) => updateLine(line.key, { invoicedQty: e.target.value })}
                            className="h-8 w-24 rounded-control border border-aqs-border-strong px-2 text-right tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min="0"
                            step="100"
                            value={line.invoicedUnitCost}
                            onChange={(e) => updateLine(line.key, { invoicedUnitCost: e.target.value })}
                            className="h-8 w-32 rounded-control border border-aqs-border-strong px-2 text-right tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min="0"
                            value={line.discountAmount}
                            onChange={(e) => updateLine(line.key, { discountAmount: e.target.value })}
                            className="h-8 w-24 rounded-control border border-aqs-border-strong px-2 text-right tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={line.vatRate}
                            onChange={(e) => updateLine(line.key, { vatRate: e.target.value })}
                            className="h-8 w-20 rounded-control border border-aqs-border-strong px-2 text-right tabular-nums"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums text-aqs-ink">
                          {formatVnd(total)}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => removeLine(line.key)}
                            aria-label={`Xóa dòng ${line.sku}`}
                            className="cursor-pointer rounded p-1 text-aqs-danger hover:bg-aqs-danger-soft"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ManagementFormField id="ci-hDisc" label="Chiết khấu tổng hóa đơn (VND)">
            <input
              id="ci-hDisc"
              type="number"
              min="0"
              value={headerDiscount}
              onChange={(e) => setHeaderDiscount(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField
            id="ci-landed"
            label="Chi phí mua hàng phân bổ (Landed Cost)"
            hint="Phân bổ theo tỷ trọng giá trị dòng hàng."
          >
            <input
              id="ci-landed"
              type="number"
              min="0"
              value={landedCostAmount}
              onChange={(e) => setLandedCostAmount(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
          <ManagementFormField id="ci-attach" label="Bản scan Hóa đơn NCC (tùy chọn)">
            <AccountingFileUploadField
              id="ci-attach"
              value={attachmentUrl}
              onChange={setAttachmentUrl}
              disabled={createState.isLoading}
              placeholderLabel="Tải lên bản scan PDF hoặc ảnh hóa đơn (tối đa 5MB)"
            />
          </ManagementFormField>
          <ManagementFormField id="ci-note" label="Ghi chú">
            <input
              id="ci-note"
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={managementFieldClass}
            />
          </ManagementFormField>
        </div>

        {/* Summary */}
        <div className="grid gap-3 rounded-card border border-aqs-border bg-aqs-surface-subtle p-3.5 text-xs sm:grid-cols-4">
          <div>
            Tiền hàng thuần: <strong className="block text-sm tabular-nums">{formatVnd(totals.goodsSubtotal)}</strong>
          </div>
          <div>
            Thuế VAT: <strong className="block text-sm tabular-nums">{formatVnd(totals.totalVat)}</strong>
          </div>
          <div>
            Landed Cost: <strong className="block text-sm tabular-nums">{formatVnd(totals.landed)}</strong>
          </div>
          <div>
            Tổng giá trị hóa đơn:{' '}
            <strong className="block text-base tabular-nums text-aqs-accent-hover">
              {formatVnd(totals.grandTotal)}
            </strong>
          </div>
        </div>
      </ManagementForm>
    </ManagementDialog>
  )
}

function SupplierInvoiceDetailModal({
  invoiceId,
  isShopOwner,
  onClose,
}: {
  invoiceId: string
  isShopOwner: boolean
  onClose: () => void
}) {
  const detailQuery = useGetSupplierInvoiceDetailQuery(invoiceId)
  const [reEvaluate, reEvalState] = useReEvaluateSupplierInvoiceMatchingMutation()
  const [approveDiscrepancy, approveState] = useApproveSupplierDiscrepancyMutation()

  const [showApproveForm, setShowApproveForm] = useState(false)
  const [approvalNote, setApprovalNote] = useState('')

  const inv = detailQuery.data
  const busy = reEvalState.isLoading || approveState.isLoading
  const needsDiscrepancyApproval = Boolean(
    inv &&
      (inv.matchingStatus === 'MISMATCHED' || inv.matchingStatus === 'PENDING_REVIEW') &&
      !inv.discrepancyApproved,
  )

  async function handleReEvaluate() {
    if (!inv) return
    try {
      await reEvaluate(inv.supplierInvoiceId).unwrap()
      toast.success('Đã chạy lại đối chiếu 3 chiều cho hóa đơn.', {
        className: OPERATIONAL_TOAST_CLASS,
      })
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  async function handleApproveDiscrepancy(e: FormEvent) {
    e.preventDefault()
    if (!inv || !approvalNote.trim()) return
    try {
      await approveDiscrepancy({
        id: inv.supplierInvoiceId,
        body: { approvalNote: approvalNote.trim() },
      }).unwrap()
      toast.success('Đã phê duyệt giải trình chênh lệch 3 chiều — hóa đơn đã mở khóa thanh toán.', {
        className: OPERATIONAL_TOAST_CLASS,
      })
      setShowApproveForm(false)
      setApprovalNote('')
    } catch (err) {
      toast.error(normalizeApiError(err).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  return (
    <ManagementDialog
      title={inv ? `Chi tiết Hóa đơn NCC · ${inv.systemInvoiceCode}` : 'Chi tiết Hóa đơn Nhà cung cấp'}
      onClose={onClose}
      closeDisabled={busy}
      size="xl"
    >
      <div className="space-y-5 p-5 sm:p-6">
        {detailQuery.isLoading ? (
          <ManagementTableSkeleton rows={5} columns={5} />
        ) : detailQuery.isError || !inv ? (
          <ErrorState
            sectionLabel="Hóa đơn NCC"
            title="Không thể tải chi tiết hóa đơn"
            message={normalizeApiError(detailQuery.error).message}
            onRetry={() => void detailQuery.refetch()}
          />
        ) : (
          <>
            {/* Blocking Warning */}
            {needsDiscrepancyApproval && (
              <Notice tone="danger" title="Đang chặn thanh toán do chênh lệch đối chiếu 3 chiều">
                Hóa đơn đang ở trạng thái <strong>{MATCH_STATUS_META[inv.matchingStatus].label}</strong> và chưa được Chủ cửa hàng phê duyệt ngoại lệ. Không thể lập phiếu chi cho hóa đơn này cho đến khi nhập đủ GRN rồi chạy lại đối chiếu, hoặc Chủ cửa hàng (SHOP_OWNER) phê duyệt giải trình chênh lệch.
              </Notice>
            )}

            {inv.discrepancyApproved && inv.discrepancyApprovalNote && (
              <Notice tone="success" title="Đã phê duyệt giải trình chênh lệch (SHOP_OWNER)">
                Lý do giải trình: <strong>{inv.discrepancyApprovalNote}</strong> ·{' '}
                {formatDateTime(inv.discrepancyApprovedAt)}
              </Notice>
            )}

            {/* Header summary */}
            <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-card border border-aqs-border bg-aqs-surface-subtle p-3">
                <div className="text-[11px] font-bold text-aqs-ink-faint uppercase">Hóa đơn &amp; NCC</div>
                <div className="mt-1 font-mono font-bold text-aqs-ink">{inv.systemInvoiceCode}</div>
                <div className="text-xs text-aqs-ink-muted">
                  Số HĐ NCC: {inv.supplierInvoiceNo} {inv.invoiceSymbol ? `(${inv.invoiceSymbol})` : ''}
                </div>
                <div className="text-xs font-medium text-aqs-ink">{inv.supplierName}</div>
                {inv.attachmentUrl && (
                  <div className="mt-2">
                    <AccountingDocumentViewButton fileUrl={inv.attachmentUrl} label="Xem bản scan HĐ" />
                  </div>
                )}
              </div>
              <div className="rounded-card border border-aqs-border bg-aqs-surface-subtle p-3">
                <div className="text-[11px] font-bold text-aqs-ink-faint uppercase">PO &amp; GRN liên kết</div>
                <div className="mt-1 font-mono font-semibold text-aqs-ink">PO: {inv.poCode ?? 'Không gắn PO'}</div>
                <div className="text-xs text-aqs-ink-muted">
                  GRN: {inv.linkedGrnCodes && inv.linkedGrnCodes.length > 0 ? inv.linkedGrnCodes.join(', ') : 'Chưa gắn GRN'}
                </div>
                <div className="text-xs text-aqs-ink-faint">
                  Ngày HĐ: {formatShortDate(inv.invoiceDate)} · Hạn: {formatShortDate(inv.dueDate)}
                </div>
              </div>
              <div className="rounded-card border border-aqs-border bg-aqs-surface-subtle p-3">
                <div className="text-[11px] font-bold text-aqs-ink-faint uppercase">Trạng thái 3-Way Match</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <StatusBadge tone={MATCH_STATUS_META[inv.matchingStatus].tone}>
                    {MATCH_STATUS_META[inv.matchingStatus].label}
                  </StatusBadge>
                  <StatusBadge tone={INVOICE_PAYMENT_META[inv.paymentStatus].tone}>
                    {INVOICE_PAYMENT_META[inv.paymentStatus].label}
                  </StatusBadge>
                </div>
              </div>
              <div className="rounded-card border border-aqs-border bg-aqs-surface-subtle p-3">
                <div className="text-[11px] font-bold text-aqs-ink-faint uppercase">Giá trị &amp; Dư nợ</div>
                <div className="mt-1 text-base font-bold tabular-nums text-aqs-ink">
                  {formatVnd(inv.totalAmount)}
                </div>
                <div className="text-xs tabular-nums text-aqs-positive">Đã trả: {formatVnd(inv.paidAmount)}</div>
                <div className="text-xs font-semibold tabular-nums text-aqs-danger">
                  Còn nợ: {formatVnd(inv.remainingAmount)}
                </div>
              </div>
            </div>

            {/* 3-Way Matching Table */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-aqs-ink">
                Bảng so sánh Đối chiếu 3 chiều theo từng dòng hàng (PO ↔ GRN ↔ Hóa đơn)
              </h3>
              <div className="overflow-x-auto rounded-card border border-aqs-border">
                <table className="min-w-[960px] w-full border-collapse text-xs">
                  <thead className="bg-aqs-surface-subtle text-left text-aqs-ink-faint">
                    <tr className="border-b border-aqs-border">
                      <th className="px-3 py-2">SKU / Hàng hóa</th>
                      <th className="px-3 py-2 text-right">SL PO</th>
                      <th className="px-3 py-2 text-right">SL GRN</th>
                      <th className="px-3 py-2 text-right">SL Hóa đơn</th>
                      <th className="px-3 py-2 text-right">Đơn giá PO</th>
                      <th className="px-3 py-2 text-right">Đơn giá HĐ</th>
                      <th className="px-3 py-2 text-right">Landed Cost</th>
                      <th className="px-3 py-2 text-right">Thành tiền</th>
                      <th className="px-3 py-2">Kết quả đối chiếu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-aqs-divider">
                    {inv.items.map((line) => {
                      const lm = LINE_MATCH_META[line.lineMatchStatus]
                      const qtyDiff = line.invoicedQty > line.grnQtySnapshot
                      const priceDiff =
                        line.poUnitCostSnapshot > 0 && line.invoicedUnitCost !== line.poUnitCostSnapshot
                      return (
                        <tr
                          key={line.supplierInvoiceItemId}
                          className={line.lineMatchStatus !== 'MATCHED' ? 'bg-aqs-warning-soft/30' : ''}
                        >
                          <td className="px-3 py-2.5">
                            <div className="font-mono font-bold text-aqs-ink">{line.sku ?? '—'}</div>
                            <div className="text-[11px] text-aqs-ink-muted">{line.itemName}</div>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{line.poQtySnapshot}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums font-semibold">
                            {line.grnQtySnapshot}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right tabular-nums font-bold ${
                              qtyDiff ? 'text-aqs-danger' : 'text-aqs-ink'
                            }`}
                          >
                            {line.invoicedQty}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {formatVnd(line.poUnitCostSnapshot)}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right tabular-nums font-bold ${
                              priceDiff ? 'text-aqs-warning' : 'text-aqs-ink'
                            }`}
                          >
                            {formatVnd(line.invoicedUnitCost)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {formatVnd(line.allocatedLandedCost)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold tabular-nums text-aqs-ink">
                            {formatVnd(line.lineTotal)}
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusBadge tone={lm.tone}>{lm.label}</StatusBadge>
                            {line.matchNote && (
                              <div className="mt-1 max-w-[220px] text-[11px] text-aqs-ink-muted">
                                {line.matchNote}
                              </div>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Payment History */}
            {inv.paymentHistory && inv.paymentHistory.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-aqs-ink">Lịch sử phiếu chi trả nợ cho hóa đơn này</h3>
                <div className="overflow-x-auto rounded-card border border-aqs-border">
                  <table className="min-w-full border-collapse text-xs">
                    <thead className="bg-aqs-surface-subtle text-left text-aqs-ink-faint">
                      <tr className="border-b border-aqs-border">
                        <th className="px-3 py-2">Số phiếu chi</th>
                        <th className="px-3 py-2">Ngày chứng từ</th>
                        <th className="px-3 py-2">Trạng thái phiếu</th>
                        <th className="px-3 py-2 text-right">Phân bổ chi</th>
                        <th className="px-3 py-2 text-right">Chiết khấu</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-aqs-divider">
                      {inv.paymentHistory.map((ph) => (
                        <tr key={ph.allocationId}>
                          <td className="px-3 py-2 font-mono font-semibold">{ph.voucherCode ?? '—'}</td>
                          <td className="px-3 py-2 tabular-nums">{formatShortDate(ph.voucherDate)}</td>
                          <td className="px-3 py-2">{ph.voucherStatus ?? '—'}</td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums">
                            {formatVnd(ph.allocatedAmount)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-aqs-positive">
                            {formatVnd(ph.discountAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Owner discrepancy approval form */}
            {showApproveForm && (
              <form
                onSubmit={handleApproveDiscrepancy}
                className="space-y-3 rounded-card border border-aqs-warning-border bg-aqs-warning-soft/40 p-4"
              >
                <h4 className="text-sm font-bold text-aqs-ink">
                  Phê duyệt ngoại lệ chênh lệch đối chiếu 3 chiều (Chủ cửa hàng)
                </h4>
                <ManagementFormField
                  id="ap-discrepancy-note"
                  label="Lý do giải trình / Căn cứ phê duyệt *"
                >
                  <textarea
                    id="ap-discrepancy-note"
                    required
                    maxLength={2000}
                    rows={2}
                    value={approvalNote}
                    onChange={(e) => setApprovalNote(e.target.value)}
                    placeholder="VD: Đã xác nhận với NCC về điều chỉnh đơn giá đợt nhập hàng..."
                    className={managementFieldClass}
                  />
                </ManagementFormField>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => setShowApproveForm(false)}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={approveState.isLoading}
                    disabled={!approvalNote.trim()}
                  >
                    Xác nhận mở khóa thanh toán
                  </Button>
                </div>
              </form>
            )}

            {/* Footer actions */}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-aqs-border pt-4">
              {inv.status !== 'VOIDED' && (
                <Button
                  type="button"
                  variant="secondary"
                  icon={<GitCompareArrows />}
                  loading={reEvalState.isLoading}
                  disabled={busy}
                  onClick={() => void handleReEvaluate()}
                >
                  Chạy lại đối chiếu 3 chiều
                </Button>
              )}

              {needsDiscrepancyApproval && isShopOwner && !showApproveForm && (
                <Button
                  type="button"
                  variant="primary"
                  icon={<ShieldCheck />}
                  disabled={busy}
                  onClick={() => setShowApproveForm(true)}
                >
                  Phê duyệt giải trình chênh lệch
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
