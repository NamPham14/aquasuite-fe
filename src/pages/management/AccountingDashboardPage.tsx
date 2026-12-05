import { useId, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AccountingTaskCenterPage } from './AccountingTaskCenterPage.tsx'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  HandCoins,
  Landmark,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import { useAuth } from '../../features/iam/hooks/useAuth.ts'
import {
  useGetAccountingCashflowQuery,
  useGetAccountingDashboardOverviewQuery,
  useGetDashboardCashAccountsQuery,
} from '../../features/finance/api/accountingDashboardApi.ts'
import type {
  AlertSeverity,
  CashflowGranularity,
} from '../../features/finance/types/accountingDashboard.types.ts'
import { normalizeApiError } from '../../shared/api/apiError.ts'
import { formatVnd } from '../../shared/lib/money.ts'
import { Notice, StatusBadge, type StatusTone } from '../../shared/ui/Badge.tsx'
import { Button } from '../../shared/ui/Button.tsx'
import { EmptyState, ErrorState } from '../../shared/ui/FeedbackStates.tsx'
import {
  filterControlClass,
  ManagementFilterCard,
  ManagementFilterChip,
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
  ManagementSelect,
} from '../../shared/ui/ManagementPage.tsx'

type PeriodPreset = 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'THIS_QUARTER' | 'THIS_YEAR' | 'CUSTOM'

const PERIOD_PRESETS: { value: PeriodPreset; label: string }[] = [
  { value: 'TODAY', label: 'Hôm nay' },
  { value: 'THIS_WEEK', label: 'Tuần này' },
  { value: 'THIS_MONTH', label: 'Tháng này' },
  { value: 'THIS_QUARTER', label: 'Quý này' },
  { value: 'THIS_YEAR', label: 'Năm nay' },
  { value: 'CUSTOM', label: 'Tùy chọn' },
]

const GRANULARITY_OPTIONS: { value: CashflowGranularity; label: string }[] = [
  { value: 'DAY', label: 'Theo ngày' },
  { value: 'WEEK', label: 'Theo tuần' },
  { value: 'MONTH', label: 'Theo tháng' },
  { value: 'QUARTER', label: 'Theo quý' },
  { value: 'YEAR', label: 'Theo năm' },
]

function toIsoDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function computePresetRange(preset: Exclude<PeriodPreset, 'CUSTOM'>): { from: string; to: string } {
  const now = new Date()
  const to = toIsoDate(now)
  if (preset === 'TODAY') {
    return { from: to, to }
  }
  if (preset === 'THIS_WEEK') {
    const d = new Date(now)
    const dayOfWeek = d.getDay()
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
    d.setDate(d.getDate() - diffToMonday)
    return { from: toIsoDate(d), to }
  }
  if (preset === 'THIS_MONTH') {
    return { from: toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to }
  }
  if (preset === 'THIS_QUARTER') {
    const qStartMonth = Math.floor(now.getMonth() / 3) * 3
    return { from: toIsoDate(new Date(now.getFullYear(), qStartMonth, 1)), to }
  }
  return { from: toIsoDate(new Date(now.getFullYear(), 0, 1)), to }
}

function recommendedGranularity(preset: PeriodPreset): CashflowGranularity {
  if (preset === 'THIS_YEAR') return 'MONTH'
  if (preset === 'THIS_QUARTER') return 'WEEK'
  return 'DAY'
}

function severityMeta(severity: AlertSeverity): { label: string; tone: StatusTone } {
  if (severity === 'HIGH') return { label: 'Khẩn cấp', tone: 'danger' }
  if (severity === 'MEDIUM') return { label: 'Cần lưu ý', tone: 'warning' }
  return { label: 'Thông tin', tone: 'accent' }
}

function formatCompactMoney(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} tỷ`
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} tr`
  if (abs >= 1_000) return `${(value / 1_000).toFixed(0)}k`
  return String(Math.round(value))
}

export function AccountingDashboardPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab: 'overview' | 'tasks' = searchParams.get('tab') === 'tasks' ? 'tasks' : 'overview'
  const setActiveTab = (next: 'overview' | 'tasks') => {
    setSearchParams(next === 'tasks' ? { tab: 'tasks' } : {}, { replace: true })
  }
  const filterHeadingId = useId()
  const cashflowHeadingId = useId()
  const alertsHeadingId = useId()
  const reconcileHeadingId = useId()
  const granularityId = useId()
  const accountSelectId = useId()
  const fromDateId = useId()
  const toDateId = useId()

  const roles = useMemo(
    () => (user?.roles ?? []).map((r) => r.replace(/^ROLE_/, '').toUpperCase()),
    [user?.roles],
  )
  const isAccountant = roles.includes('ACCOUNTANT')
  const canView = isAccountant || roles.includes('SHOP_OWNER')

  const initialRange = useMemo(() => computePresetRange('THIS_MONTH'), [])
  const [preset, setPreset] = useState<PeriodPreset>('THIS_MONTH')
  const [fromDate, setFromDate] = useState(initialRange.from)
  const [toDate, setToDate] = useState(initialRange.to)
  const [granularity, setGranularity] = useState<CashflowGranularity>('DAY')
  const [cashAccountId, setCashAccountId] = useState('')

  const dateRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate)

  const overviewQuery = useGetAccountingDashboardOverviewQuery(
    {
      from: fromDate || undefined,
      to: toDate || undefined,
      cashAccountId: cashAccountId || undefined,
    },
    { skip: !canView || dateRangeInvalid },
  )

  const cashflowQuery = useGetAccountingCashflowQuery(
    {
      granularity,
      from: fromDate || undefined,
      to: toDate || undefined,
      cashAccountId: cashAccountId || undefined,
    },
    { skip: !canView || dateRangeInvalid },
  )

  const cashAccountsQuery = useGetDashboardCashAccountsQuery(undefined, { skip: !canView })

  const handlePresetChange = (nextPreset: PeriodPreset) => {
    setPreset(nextPreset)
    if (nextPreset !== 'CUSTOM') {
      const range = computePresetRange(nextPreset)
      setFromDate(range.from)
      setToDate(range.to)
      setGranularity(recommendedGranularity(nextPreset))
    }
  }

  const handleResetFilters = () => {
    const resetRange = computePresetRange('THIS_MONTH')
    setPreset('THIS_MONTH')
    setFromDate(resetRange.from)
    setToDate(resetRange.to)
    setGranularity('DAY')
    setCashAccountId('')
  }

  const hasCustomFilters = preset !== 'THIS_MONTH' || cashAccountId !== '' || granularity !== 'DAY'

  const overview = overviewQuery.data
  const cashflow = cashflowQuery.data
  const cashAccounts = cashAccountsQuery.data ?? []

  const totalPendingInboxCount = overview
    ? overview.unreconciledBankTransferCount +
      overview.unallocatedReceiptCount +
      overview.pendingVoucherApprovalCount +
      overview.mismatchedSupplierInvoiceCount +
      overview.pendingRefundCount
    : 0

  const chartScaleMax = useMemo(() => {
    const pts = cashflow?.points ?? []
    let maxVal = 0
    for (const p of pts) {
      if (p.inflow > maxVal) maxVal = p.inflow
      if (p.outflow > maxVal) maxVal = p.outflow
    }
    return maxVal > 0 ? maxVal : 1
  }, [cashflow?.points])

  if (!canView) {
    return (
      <div className="mx-auto mt-8 max-w-md rounded-card border border-aqs-border bg-aqs-surface p-8 text-center">
        <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-aqs-ink-faint" aria-hidden="true" />
        <h2 className="text-base font-bold text-aqs-ink">Không có quyền truy cập</h2>
        <p className="mt-1 text-xs text-aqs-ink-muted">
          Bảng điều khiển Kế toán chỉ dành cho vai trò Kế toán (ACCOUNTANT) hoặc Chủ cửa hàng (SHOP_OWNER).
        </p>
      </div>
    )
  }

  const selectedAccount = cashAccounts.find((a) => a.cashAccountId === cashAccountId)
  const isBusy = overviewQuery.isLoading || overviewQuery.isFetching

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        group="Kế toán & Tài chính"
        breadcrumb="Tổng quan Kế toán"
        title="Bảng điều khiển Kế toán"
        description="Giám sát số dư quỹ tiền mặt & ngân hàng, công nợ phải thu (AR) / phải trả (AP), kết quả kinh doanh tạm tính và dòng tiền thực tế."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={overviewQuery.isFetching || cashflowQuery.isFetching}
              icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => {
                overviewQuery.refetch()
                cashflowQuery.refetch()
              }}
            >
              Làm mới
            </Button>
            <Link
              to="/app/financial-reports"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-control border border-aqs-border-strong bg-aqs-surface px-3 text-[12.5px] font-semibold text-aqs-ink transition-colors hover:bg-aqs-surface-subtle focus-visible:outline-2 focus-visible:outline-aqs-focus"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-aqs-accent" aria-hidden="true" />
              Báo cáo tài chính
            </Link>
          </>
        }
      />

      {/* Chuyển tab Tổng quan & Công việc cần xử lý */}
      <div
        role="tablist"
        aria-label="Phân mục tổng quan kế toán"
        className="flex flex-wrap gap-2 border-b border-aqs-border pb-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className={`inline-flex items-center gap-1.5 rounded-control px-3.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'overview'
              ? 'bg-aqs-accent text-white'
              : 'border border-aqs-border bg-aqs-surface text-aqs-ink-muted hover:bg-aqs-surface-subtle hover:text-aqs-ink'
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
          Tổng quan &amp; Dòng tiền
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'tasks'}
          onClick={() => setActiveTab('tasks')}
          className={`inline-flex items-center gap-1.5 rounded-control px-3.5 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'tasks'
              ? 'bg-aqs-accent text-white'
              : 'border border-aqs-border bg-aqs-surface text-aqs-ink-muted hover:bg-aqs-surface-subtle hover:text-aqs-ink'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
          Công việc cần xử lý
          {totalPendingInboxCount > 0 && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                activeTab === 'tasks' ? 'bg-white/20 text-white' : 'bg-aqs-danger-soft text-aqs-danger'
              }`}
            >
              {totalPendingInboxCount}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'tasks' ? (
        <AccountingTaskCenterPage embedded />
      ) : (
        <>
      {/* Thanh thao tác nhanh theo quy trình kế toán */}
      <section
        aria-label="Lối tắt quy trình kế toán"
        className="flex flex-wrap items-center gap-2 rounded-card border border-aqs-border bg-aqs-surface px-4 py-3"
      >
        <span className="mr-1 text-xs font-bold uppercase tracking-wide text-aqs-ink-faint">
          Quy trình nhanh:
        </span>
        {isAccountant && (
          <>
            <Link
              to="/app/payment-verifications"
              className="inline-flex items-center gap-1.5 rounded-chip border border-aqs-border bg-aqs-surface-subtle px-2.5 py-1 text-xs font-semibold text-aqs-ink transition-colors hover:border-aqs-accent hover:text-aqs-accent"
            >
              1. Xác minh CK
            </Link>
            <Link
              to="/app/payment-allocations"
              className="inline-flex items-center gap-1.5 rounded-chip border border-aqs-border bg-aqs-surface-subtle px-2.5 py-1 text-xs font-semibold text-aqs-ink transition-colors hover:border-aqs-accent hover:text-aqs-accent"
            >
              2. Phân bổ &amp; 01-TT
            </Link>
          </>
        )}
        <Link
          to="/app/payment-vouchers"
          className="inline-flex items-center gap-1.5 rounded-chip border border-aqs-border bg-aqs-surface-subtle px-2.5 py-1 text-xs font-semibold text-aqs-ink transition-colors hover:border-aqs-accent hover:text-aqs-accent"
        >
          3. Phiếu chi &amp; Sổ quỹ
        </Link>
        <Link
          to="/app/accounts-payable"
          className="inline-flex items-center gap-1.5 rounded-chip border border-aqs-border bg-aqs-surface-subtle px-2.5 py-1 text-xs font-semibold text-aqs-ink transition-colors hover:border-aqs-accent hover:text-aqs-accent"
        >
          4. Công nợ NCC &amp; 3-Way
        </Link>
        <Link
          to="/app/invoices"
          className="inline-flex items-center gap-1.5 rounded-chip border border-aqs-border bg-aqs-surface-subtle px-2.5 py-1 text-xs font-semibold text-aqs-ink transition-colors hover:border-aqs-accent hover:text-aqs-accent"
        >
          5. Hóa đơn &amp; HĐĐT
        </Link>
        <Link
          to="/app/financial-reports"
          className="inline-flex items-center gap-1.5 rounded-chip border border-aqs-border bg-aqs-surface-subtle px-2.5 py-1 text-xs font-semibold text-aqs-ink transition-colors hover:border-aqs-accent hover:text-aqs-accent"
        >
          6. Báo cáo B02-DNN
        </Link>
      </section>

      {/* Bộ lọc kỳ & quỹ */}
      <ManagementFilterCard
        headingId={filterHeadingId}
        title="Kỳ phân tích & phạm vi quỹ"
        description="Số liệu Doanh thu, Chi phí và Lợi nhuận tạm tính được đồng bộ trực tiếp với Báo cáo B02-DNN."
        hasActiveFilters={hasCustomFilters}
        onReset={handleResetFilters}
        summaryChips={
          <>
            <ManagementFilterChip>
              Kỳ: {fromDate || '—'} → {toDate || '—'}
            </ManagementFilterChip>
            {selectedAccount && (
              <ManagementFilterChip>
                Quỹ/TK: {selectedAccount.accountCode} · {selectedAccount.accountName}
              </ManagementFilterChip>
            )}
          </>
        }
        resultCount={
          overview ? `${overview.alerts.length} cảnh báo cần chú ý` : undefined
        }
      >
        <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Chọn nhanh kỳ báo cáo">
          {PERIOD_PRESETS.map((item) => {
            const active = preset === item.value
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => handlePresetChange(item.value)}
                className={`min-h-8 cursor-pointer rounded-control border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-aqs-focus ${
                  active
                    ? 'border-aqs-accent bg-aqs-accent-soft text-aqs-accent-hover'
                    : 'border-aqs-border bg-aqs-surface text-aqs-ink-muted hover:bg-aqs-surface-subtle hover:text-aqs-ink'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor={fromDateId} className="mb-1.5 block text-xs font-semibold leading-none text-aqs-ink-muted">
              Từ ngày
            </label>
            <input
              id={fromDateId}
              type="date"
              value={fromDate}
              onChange={(e) => {
                setPreset('CUSTOM')
                setFromDate(e.target.value)
              }}
              className={filterControlClass}
            />
          </div>
          <div>
            <label htmlFor={toDateId} className="mb-1.5 block text-xs font-semibold leading-none text-aqs-ink-muted">
              Đến ngày
            </label>
            <input
              id={toDateId}
              type="date"
              value={toDate}
              onChange={(e) => {
                setPreset('CUSTOM')
                setToDate(e.target.value)
              }}
              className={filterControlClass}
            />
          </div>
          <ManagementSelect
            id={granularityId}
            label="Chu kỳ biểu đồ dòng tiền"
            value={granularity}
            onChange={(val) => setGranularity(val as CashflowGranularity)}
          >
            {GRANULARITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </ManagementSelect>
          <ManagementSelect
            id={accountSelectId}
            label="Lọc theo Quỹ / Tài khoản NH"
            value={cashAccountId}
            onChange={setCashAccountId}
          >
            <option value="">Tất cả quỹ & tài khoản ngân hàng</option>
            {cashAccounts.map((acc) => (
              <option key={acc.cashAccountId} value={acc.cashAccountId}>
                {acc.accountCode} — {acc.accountName}
              </option>
            ))}
          </ManagementSelect>
        </div>

        {dateRangeInvalid && (
          <Notice tone="danger" role="alert" className="mt-3">
            Khoảng ngày không hợp lệ: ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.
          </Notice>
        )}
      </ManagementFilterCard>

      {overviewQuery.isError ? (
        <ErrorState
          sectionLabel="Tổng quan Kế toán"
          title="Không thể tải số liệu bảng điều khiển"
          message={normalizeApiError(overviewQuery.error).message}
          retrying={overviewQuery.isFetching}
          onRetry={() => {
            overviewQuery.refetch()
            cashflowQuery.refetch()
          }}
        />
      ) : (
        <>
          {/* 8 KPI Cards */}
          <section aria-label="Chỉ số tài chính cốt lõi" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Tiền mặt quỹ"
              value={overview?.totalCashBalance}
              loading={overviewQuery.isLoading}
              icon={<WalletCards className="h-4 w-4 text-aqs-accent" aria-hidden="true" />}
              subtitle="Tổng số dư các quỹ tiền mặt hoạt động"
            />
            <KpiCard
              label="Tiền gửi ngân hàng"
              value={overview?.totalBankBalance}
              loading={overviewQuery.isLoading}
              icon={<Landmark className="h-4 w-4 text-aqs-accent" aria-hidden="true" />}
              subtitle="Tổng số dư các tài khoản ngân hàng"
            />
            <KpiCard
              label="Tổng tài sản tiền"
              value={overview?.totalLiquidAssets}
              loading={overviewQuery.isLoading}
              tone={overview && overview.lowBalanceAccountCount > 0 ? 'warning' : 'positive'}
              icon={<CheckCircle2 className="h-4 w-4 text-aqs-positive" aria-hidden="true" />}
              subtitle={
                overview && overview.lowBalanceAccountCount > 0
                  ? `${overview.lowBalanceAccountCount} quỹ/TK dưới ngưỡng tối thiểu`
                  : 'Thanh khoản tiền mặt + ngân hàng'
              }
            />
            <KpiCard
              label="Phải thu khách hàng (AR)"
              value={overview?.totalReceivablesAr}
              loading={overviewQuery.isLoading}
              tone={overview && overview.overdueReceivablesAr > 0 ? 'warning' : 'neutral'}
              icon={<HandCoins className="h-4 w-4 text-aqs-warning" aria-hidden="true" />}
              subtitle={
                overview
                  ? `Quá hạn: ${formatVnd(overview.overdueReceivablesAr)}`
                  : 'Đang đồng bộ tuổi nợ AR...'
              }
            />
            <KpiCard
              label="Phải trả NCC (AP)"
              value={overview?.totalPayablesAp}
              loading={overviewQuery.isLoading}
              tone={overview && overview.overduePayablesAp > 0 ? 'danger' : 'neutral'}
              icon={<ReceiptText className="h-4 w-4 text-aqs-danger" aria-hidden="true" />}
              subtitle={
                overview
                  ? `Quá hạn: ${formatVnd(overview.overduePayablesAp)} · Sắp hạn 7d: ${formatVnd(overview.dueSoonPayablesAp)}`
                  : 'Đang đồng bộ tuổi nợ AP...'
              }
            />
            <KpiCard
              label="Doanh thu thuần"
              value={overview?.periodNetRevenue}
              loading={overviewQuery.isLoading}
              tone="positive"
              icon={<TrendingUp className="h-4 w-4 text-aqs-positive" aria-hidden="true" />}
              subtitle={
                overview
                  ? `Doanh thu gộp: ${formatVnd(overview.periodGrossRevenue)}`
                  : 'Theo kỳ đang chọn'
              }
            />
            <KpiCard
              label="Chi phí hoạt động"
              value={overview?.periodOperatingExpense}
              loading={overviewQuery.isLoading}
              icon={<AlertTriangle className="h-4 w-4 text-aqs-warning" aria-hidden="true" />}
              subtitle="Phiếu chi PAID hạch toán P&L"
            />
            <KpiCard
              label="Lợi nhuận tạm tính"
              value={overview?.periodProvisionalProfit}
              loading={overviewQuery.isLoading}
              tone={
                overview
                  ? overview.periodProvisionalProfit >= 0
                    ? 'positive'
                    : 'danger'
                  : 'neutral'
              }
              icon={<TrendingUp className="h-4 w-4 text-aqs-accent" aria-hidden="true" />}
              subtitle="Trước thuế TNDN (B02-DNN)"
            />
          </section>

          {/* Dòng tiền trong ngày */}
          <section
            aria-label="Dòng tiền hôm nay"
            className="grid grid-cols-1 gap-3 rounded-card border border-aqs-border bg-aqs-surface p-4 md:grid-cols-3"
          >
            <div className="flex items-center justify-between border-b border-aqs-divider pb-3 md:border-b-0 md:border-r md:pr-4 md:pb-0">
              <div>
                <p className="text-xs font-semibold text-aqs-ink-faint">Thu thực tế hôm nay</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-aqs-positive">
                  {overviewQuery.isLoading ? '—' : `+${formatVnd(overview?.todayCashIn)}`}
                </p>
              </div>
              <StatusBadge tone="positive">Thu vào</StatusBadge>
            </div>
            <div className="flex items-center justify-between border-b border-aqs-divider pb-3 md:border-b-0 md:border-r md:px-4 md:pb-0">
              <div>
                <p className="text-xs font-semibold text-aqs-ink-faint">Chi thực tế hôm nay</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-aqs-danger">
                  {overviewQuery.isLoading ? '—' : `-${formatVnd(overview?.todayCashOut)}`}
                </p>
              </div>
              <StatusBadge tone="danger">Chi ra</StatusBadge>
            </div>
            <div className="flex items-center justify-between md:pl-4">
              <div>
                <p className="text-xs font-semibold text-aqs-ink-faint">Dòng tiền thuần hôm nay</p>
                <p
                  className={`mt-1 text-lg font-bold tabular-nums ${
                    (overview?.todayNetCashflow ?? 0) >= 0 ? 'text-aqs-accent-hover' : 'text-aqs-danger'
                  }`}
                >
                  {overviewQuery.isLoading ? '—' : formatVnd(overview?.todayNetCashflow)}
                </p>
              </div>
              <StatusBadge tone={(overview?.todayNetCashflow ?? 0) >= 0 ? 'accent' : 'danger'}>
                Thuần ngày
              </StatusBadge>
            </div>
          </section>

          {/* Biểu đồ Dòng tiền + Cảnh báo thông minh & Đối soát */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Cashflow Chart Panel */}
            <div className="xl:col-span-7">
              <ManagementPanel
                headingId={cashflowHeadingId}
                title="Biểu đồ dòng tiền Thu – Chi – Thuần"
                description="Tổng hợp từ phiếu thu đã xác minh (VERIFIED) và phiếu chi đã thực chi (PAID)."
                refreshing={cashflowQuery.isFetching}
                busy={cashflowQuery.isLoading}
                headerActions={
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-aqs-positive">
                      <span className="h-2.5 w-2.5 rounded-xs bg-aqs-positive" aria-hidden="true" />
                      Thu vào
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-aqs-danger">
                      <span className="h-2.5 w-2.5 rounded-xs bg-aqs-danger" aria-hidden="true" />
                      Chi ra
                    </span>
                  </div>
                }
              >
                {cashflowQuery.isError ? (
                  <ErrorState
                    compact
                    sectionLabel="Biểu đồ dòng tiền"
                    title="Không thể tải biểu đồ dòng tiền"
                    message={normalizeApiError(cashflowQuery.error).message}
                    retrying={cashflowQuery.isFetching}
                    onRetry={() => cashflowQuery.refetch()}
                  />
                ) : cashflowQuery.isLoading ? (
                  <div className="space-y-3 p-5">
                    <div className="aqs-animate-skeleton h-48 w-full rounded-card bg-aqs-skeleton" />
                    <div className="aqs-animate-skeleton h-10 w-full rounded bg-aqs-skeleton" />
                  </div>
                ) : !cashflow || cashflow.points.length === 0 ? (
                  <EmptyState
                    title="Chưa có phát sinh dòng tiền trong kỳ"
                    description="Hãy thử mở rộng khoảng thời gian hoặc chuyển bộ lọc quỹ tài khoản."
                    hasFilters={hasCustomFilters}
                    onResetFilters={handleResetFilters}
                  />
                ) : (
                  <div className="p-5">
                    {/* Summary strip */}
                    <div className="mb-4 grid grid-cols-1 gap-2.5 rounded-card bg-aqs-surface-subtle p-3 sm:grid-cols-3">
                      <div>
                        <span className="text-[11px] font-semibold text-aqs-ink-faint">Tổng thu kỳ</span>
                        <p className="text-sm font-bold tabular-nums text-aqs-positive">
                          +{formatVnd(cashflow.totalInflow)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold text-aqs-ink-faint">Tổng chi kỳ</span>
                        <p className="text-sm font-bold tabular-nums text-aqs-danger">
                          -{formatVnd(cashflow.totalOutflow)}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] font-semibold text-aqs-ink-faint">Dòng tiền thuần kỳ</span>
                        <p
                          className={`text-sm font-bold tabular-nums ${
                            cashflow.netCashflow >= 0 ? 'text-aqs-accent-hover' : 'text-aqs-danger'
                          }`}
                        >
                          {formatVnd(cashflow.netCashflow)}
                        </p>
                      </div>
                    </div>

                    {/* Pure Tailwind / SVG paired bar chart */}
                    <div className="overflow-x-auto pb-2">
                      <div
                        className="flex h-56 min-w-[420px] items-end gap-2 border-b border-aqs-border px-2 pt-6"
                        role="img"
                        aria-label="Biểu đồ cột so sánh thu và chi theo kỳ"
                      >
                        {cashflow.points.map((point) => {
                          const inflowPct =
                            point.inflow > 0 ? Math.max(4, Math.round((point.inflow / chartScaleMax) * 100)) : 0
                          const outflowPct =
                            point.outflow > 0 ? Math.max(4, Math.round((point.outflow / chartScaleMax) * 100)) : 0
                          return (
                            <div
                              key={point.periodKey}
                              className="group flex min-w-[34px] flex-1 flex-col items-center gap-1.5"
                              title={`${point.periodLabel}\nThu: ${formatVnd(point.inflow)}\nChi: ${formatVnd(point.outflow)}\nThuần: ${formatVnd(point.netFlow)}`}
                            >
                              <div className="flex h-44 w-full items-end justify-center gap-1">
                                <div className="relative flex h-full w-2.5 items-end rounded-t bg-aqs-surface-subtle sm:w-3">
                                  {inflowPct > 0 && (
                                    <div
                                      className="w-full rounded-t bg-aqs-positive transition-all duration-200 group-hover:brightness-95"
                                      style={{ height: `${inflowPct}%` }}
                                    />
                                  )}
                                </div>
                                <div className="relative flex h-full w-2.5 items-end rounded-t bg-aqs-surface-subtle sm:w-3">
                                  {outflowPct > 0 && (
                                    <div
                                      className="w-full rounded-t bg-aqs-danger transition-all duration-200 group-hover:brightness-95"
                                      style={{ height: `${outflowPct}%` }}
                                    />
                                  )}
                                </div>
                              </div>
                              <span className="max-w-[54px] truncate text-[10.5px] font-medium tabular-nums text-aqs-ink-faint">
                                {point.periodLabel}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Compact breakdown table */}
                    <div className="mt-4 max-h-56 overflow-y-auto rounded-control border border-aqs-border">
                      <table className="w-full border-collapse text-xs">
                        <thead className="sticky top-0 bg-aqs-surface-subtle text-aqs-ink-faint">
                          <tr className="border-b border-aqs-border">
                            <th className="px-3 py-2 text-left font-semibold">Kỳ</th>
                            <th className="px-3 py-2 text-right font-semibold">Thu vào</th>
                            <th className="px-3 py-2 text-right font-semibold">Chi ra</th>
                            <th className="px-3 py-2 text-right font-semibold">Thuần</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-aqs-divider">
                          {cashflow.points.map((point) => (
                            <tr key={point.periodKey} className="hover:bg-aqs-surface-subtle">
                              <td className="px-3 py-2 font-medium text-aqs-ink">{point.periodLabel}</td>
                              <td className="px-3 py-2 text-right tabular-nums text-aqs-positive">
                                {point.inflow > 0 ? `+${formatCompactMoney(point.inflow)}` : '0'}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums text-aqs-danger">
                                {point.outflow > 0 ? `-${formatCompactMoney(point.outflow)}` : '0'}
                              </td>
                              <td
                                className={`px-3 py-2 text-right font-semibold tabular-nums ${
                                  point.netFlow >= 0 ? 'text-aqs-ink' : 'text-aqs-danger'
                                }`}
                              >
                                {formatVnd(point.netFlow)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </ManagementPanel>
            </div>

            {/* Right column: Smart Alerts & Reconciliation */}
            <div className="flex flex-col gap-5 xl:col-span-5">
              <ManagementPanel
                headingId={alertsHeadingId}
                title="Cảnh báo thông minh"
                description="Tự động phát hiện rủi ro tồn quỹ, nợ quá hạn, lệch 3 chiều và chứng từ tồn đọng."
                refreshing={isBusy}
              >
                <div className="divide-y divide-aqs-divider">
                  {overviewQuery.isLoading ? (
                    <div className="space-y-3 p-4">
                      <div className="aqs-animate-skeleton h-14 w-full rounded bg-aqs-skeleton" />
                      <div className="aqs-animate-skeleton h-14 w-full rounded bg-aqs-skeleton" />
                    </div>
                  ) : !overview || overview.alerts.length === 0 ? (
                    <div className="p-5">
                      <Notice tone="success" title="Không có cảnh báo bất thường">
                        Quỹ tiền, công nợ và các chứng từ kế toán hiện đang ở trạng thái ổn định.
                      </Notice>
                    </div>
                  ) : (
                    overview.alerts.map((alert) => {
                      const meta = severityMeta(alert.severity)
                      return (
                        <div
                          key={alert.alertCode}
                          className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-aqs-surface-subtle sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                              <span className="text-[13px] font-bold text-aqs-ink">{alert.title}</span>
                            </div>
                            <p className="mt-1 text-xs text-aqs-ink-muted">{alert.description}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs tabular-nums text-aqs-ink-faint">
                              <span>Số lượng: <strong className="text-aqs-ink">{alert.count}</strong></span>
                              {alert.amount > 0 && (
                                <span>Giá trị: <strong className="text-aqs-ink">{formatVnd(alert.amount)}</strong></span>
                              )}
                            </div>
                          </div>
                          <Link
                            to={alert.targetRoute}
                            className="inline-flex shrink-0 items-center gap-1 self-start rounded-control border border-aqs-border bg-aqs-surface px-2.5 py-1.5 text-xs font-semibold text-aqs-accent-hover transition-colors hover:border-aqs-accent hover:bg-aqs-accent-soft sm:self-center"
                          >
                            Xử lý
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </div>
                      )
                    })
                  )}
                </div>
              </ManagementPanel>

              <ManagementPanel
                headingId={reconcileHeadingId}
                title="Tình trạng đối soát & chứng từ"
                description="Bấm vào từng mục để đi thẳng tới màn hình nghiệp vụ tương ứng."
                headerActions={
                  <Link
                    to="/app/accounting-tasks"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-aqs-accent-hover hover:underline"
                  >
                    Mở hộp thư đầu việc
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                }
              >
                <div className="grid grid-cols-1 divide-y divide-aqs-divider">
                  <ReconcileRow
                    label="Chuyển khoản khách chờ xác minh"
                    count={overview?.unreconciledBankTransferCount ?? 0}
                    loading={overviewQuery.isLoading}
                    to="/app/payment-verifications"
                    tone="warning"
                  />
                  <ReconcileRow
                    label="Phiếu thu đã xác minh chờ phân bổ"
                    count={overview?.unallocatedReceiptCount ?? 0}
                    loading={overviewQuery.isLoading}
                    to="/app/payment-allocations"
                    tone="accent"
                  />
                  <ReconcileRow
                    label="Phiếu chi đang chờ phê duyệt"
                    count={overview?.pendingVoucherApprovalCount ?? 0}
                    loading={overviewQuery.isLoading}
                    to="/app/payment-vouchers"
                    tone="warning"
                  />
                  <ReconcileRow
                    label="Hóa đơn NCC lệch đối chiếu 3 chiều"
                    count={overview?.mismatchedSupplierInvoiceCount ?? 0}
                    loading={overviewQuery.isLoading}
                    to="/app/accounts-payable"
                    tone="danger"
                  />
                  <ReconcileRow
                    label="Hoàn tiền khách hàng chờ lập phiếu chi"
                    count={overview?.pendingRefundCount ?? 0}
                    loading={overviewQuery.isLoading}
                    to="/app/payment-vouchers"
                    tone="danger"
                  />
                </div>
              </ManagementPanel>
            </div>
          </div>
        </>
      )}
        </>
      )}
    </ManagementPageShell>
  )
}

function KpiCard({
  label,
  value,
  subtitle,
  icon,
  loading = false,
  tone = 'neutral',
}: {
  label: string
  value?: number
  subtitle?: string
  icon: React.ReactNode
  loading?: boolean
  tone?: 'neutral' | 'positive' | 'warning' | 'danger'
}) {
  const valueClass =
    tone === 'positive'
      ? 'text-aqs-positive'
      : tone === 'warning'
        ? 'text-aqs-warning'
        : tone === 'danger'
          ? 'text-aqs-danger'
          : 'text-aqs-ink'

  return (
    <article className="flex flex-col justify-between gap-2 rounded-card border border-aqs-border bg-aqs-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-aqs-ink-muted">{label}</span>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control bg-aqs-surface-subtle">
          {icon}
        </span>
      </div>
      {loading ? (
        <div className="aqs-animate-skeleton h-7 w-32 rounded bg-aqs-skeleton" aria-hidden="true" />
      ) : (
        <strong className={`text-xl font-bold leading-tight tracking-tight tabular-nums ${valueClass}`}>
          {value != null ? formatVnd(value) : '—'}
        </strong>
      )}
      {subtitle && <p className="text-[11.5px] leading-snug text-aqs-ink-faint">{subtitle}</p>}
    </article>
  )
}

function ReconcileRow({
  label,
  count,
  to,
  tone,
  loading,
}: {
  label: string
  count: number
  to: string
  tone: StatusTone
  loading?: boolean
}) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between gap-3 px-4 py-3 text-[13px] transition-colors hover:bg-aqs-surface-subtle"
    >
      <span className="font-medium text-aqs-ink">{label}</span>
      <span className="flex items-center gap-2">
        {loading ? (
          <span className="aqs-animate-skeleton inline-block h-5 w-10 rounded bg-aqs-skeleton" />
        ) : (
          <StatusBadge tone={count > 0 ? tone : 'neutral'}>{count.toLocaleString('vi-VN')}</StatusBadge>
        )}
        <ArrowRight className="h-3.5 w-3.5 text-aqs-ink-faint" aria-hidden="true" />
      </span>
    </Link>
  )
}
