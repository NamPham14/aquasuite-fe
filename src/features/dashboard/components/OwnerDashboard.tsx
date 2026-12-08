import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  Coins,
  FilePenLine,
  FileText,
  Inbox,
  Landmark,
  ReceiptText,
  RefreshCw,
  Scale,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { normalizeApiError } from '../../../shared/api/apiError.ts'
import { formatVnd } from '../../../shared/lib/money.ts'
import { StatusBadge, type StatusTone } from '../../../shared/ui/Badge.tsx'
import { Button } from '../../../shared/ui/Button.tsx'
import { ErrorState } from '../../../shared/ui/FeedbackStates.tsx'
import { ManagementPanel } from '../../../shared/ui/ManagementPage.tsx'
import { useGetDashboardOverviewQuery } from '../api/dashboardApi.ts'
import {
  compareWithPrevious,
  formatDate,
  formatMoneyShort,
  formatPercent,
  presetRange,
  validateRange,
  type DashboardRangePreset,
  type DateRange,
} from '../lib/dashboardFormat.ts'
import type { DashboardOverview, DashboardPendingWork } from '../types/dashboard.types.ts'
import { ContractAlertsWidget } from '../../purchasing/components/ContractAlertsWidget.tsx'
import { TrendChart } from './TrendChart.tsx'

const PRESETS: { id: DashboardRangePreset; label: string }[] = [
  { id: 'today', label: 'Hôm nay' },
  { id: '7d', label: '7 ngày' },
  { id: 'month', label: 'Tháng này' },
  { id: 'custom', label: 'Tùy chọn' },
]

const segmentClass = (active: boolean) =>
  `h-9 cursor-pointer px-3 text-[13px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-aqs-focus ${
    active ? 'bg-aqs-accent-soft font-semibold text-aqs-accent-ink' : 'text-aqs-ink-muted hover:bg-aqs-surface-hover hover:text-aqs-ink'
  }`

const dateInputClass =
  'h-9 rounded-control border border-aqs-border bg-aqs-surface px-2.5 text-[13px] text-aqs-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-aqs-focus'

/** Dashboard tổng quan của Shop Owner, đọc từ GET /api/v1/dashboard/overview. */
export function OwnerDashboard() {
  const [preset, setPreset] = useState<DashboardRangePreset>('month')
  const [customRange, setCustomRange] = useState<DateRange>(() => presetRange('month'))
  const range = useMemo(() => (preset === 'custom' ? customRange : presetRange(preset)), [preset, customRange])
  const rangeError = validateRange(range)
  const query = useGetDashboardOverviewQuery(range, { skip: rangeError != null })

  function choosePreset(next: DashboardRangePreset) {
    if (next === 'custom') setCustomRange(range)
    setPreset(next)
  }

  const data = query.data
  const showSkeleton = !data && (query.isLoading || query.isFetching)

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Khoảng thời gian" className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="inline-flex overflow-hidden rounded-control border border-aqs-border bg-aqs-surface" role="group" aria-label="Chọn nhanh khoảng thời gian">
            {PRESETS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={preset === item.id}
                onClick={() => choosePreset(item.id)}
                className={`${segmentClass(preset === item.id)} ${index ? 'border-l border-aqs-border' : ''}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-aqs-ink-muted">
              <label htmlFor="dashboard-from">Từ</label>
              <input id="dashboard-from" type="date" value={customRange.from} max={customRange.to || undefined}
                onChange={(e) => setCustomRange((r) => ({ ...r, from: e.target.value }))} className={dateInputClass} />
              <label htmlFor="dashboard-to">đến</label>
              <input id="dashboard-to" type="date" value={customRange.to} min={customRange.from || undefined}
                onChange={(e) => setCustomRange((r) => ({ ...r, to: e.target.value }))} className={dateInputClass} />
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {data && (
            <span className="text-xs text-aqs-ink-faint">
              {formatDate(data.period.from)} – {formatDate(data.period.to)} · so với {formatDate(data.period.previousFrom)} – {formatDate(data.period.previousTo)}
            </span>
          )}
          <Button type="button" size="sm" icon={<RefreshCw />} disabled={rangeError != null || query.isFetching} onClick={() => void query.refetch()}>
            {query.isFetching && data ? 'Đang làm mới...' : 'Làm mới'}
          </Button>
        </div>
      </section>

      {rangeError ? (
        <p role="alert" className="rounded-card border border-aqs-warning-border bg-aqs-warning-soft px-3.5 py-3 text-[13px] text-aqs-warning-ink">{rangeError}</p>
      ) : query.isError && !data ? (
        <ManagementPanel headingId="dashboard-error" title="Tổng quan cửa hàng">
          <ErrorState
            sectionLabel="Tổng quan cửa hàng"
            title="Không tải được số liệu tổng quan"
            message={normalizeApiError(query.error).message}
            errorCode={normalizeApiError(query.error).code}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        </ManagementPanel>
      ) : showSkeleton || !data ? (
        <DashboardSkeleton />
      ) : (
        <DashboardContent data={data} />
      )}
    </div>
  )
}

function DashboardContent({ data }: { data: DashboardOverview }) {
  const [tableView, setTableView] = useState(false)
  return (
    <>
      <KpiStrip data={data} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <ManagementPanel
          headingId="dashboard-trend"
          title="Giá trị đơn và tiền thu theo ngày"
          description={`${formatDate(data.period.from)} – ${formatDate(data.period.to)} · đơn đã hủy không được tính`}
          headerActions={
            <div className="inline-flex overflow-hidden rounded-control border border-aqs-border" role="group" aria-label="Cách xem số liệu theo ngày">
              <button type="button" aria-pressed={!tableView} onClick={() => setTableView(false)} className={segmentClass(!tableView)}>Biểu đồ</button>
              <button type="button" aria-pressed={tableView} onClick={() => setTableView(true)} className={`${segmentClass(tableView)} border-l border-aqs-border`}>Bảng</button>
            </div>
          }
        >
          {tableView ? (
            <div className="max-h-[300px] overflow-auto">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-aqs-surface-subtle text-left text-xs uppercase tracking-[0.04em] text-aqs-ink-faint">
                  <tr><th className="px-5 py-2 font-semibold">Ngày</th><th className="px-5 py-2 text-right font-semibold">Số đơn</th><th className="px-5 py-2 text-right font-semibold">Giá trị đơn</th><th className="px-5 py-2 text-right font-semibold">Tiền thu</th></tr>
                </thead>
                <tbody className="divide-y divide-aqs-divider tabular-nums">
                  {data.dailyTrend.map((p) => (
                    <tr key={p.date}><td className="px-5 py-2">{formatDate(p.date)}</td><td className="px-5 py-2 text-right">{p.orderCount}</td><td className="px-5 py-2 text-right">{formatVnd(p.orderValue)}</td><td className="px-5 py-2 text-right">{formatVnd(p.collected)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-5 pt-3 pb-4"><TrendChart points={data.dailyTrend} /></div>
          )}
          <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-aqs-divider px-5 py-2.5 text-xs text-aqs-ink-muted tabular-nums">
            <span>Tổng giá trị đơn <b className="text-aqs-ink">{formatVnd(data.orders.value)}</b></span>
            <span>Tổng tiền thu <b className="text-aqs-ink">{formatVnd(data.cash.collected)}</b></span>
            <span>Trung bình <b className="text-aqs-ink">{(data.orders.count / Math.max(data.dailyTrend.length, 1)).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}</b> đơn/ngày</span>
          </div>
        </ManagementPanel>
        <WorkQueue pending={data.pendingWork} />
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <OverdueCustomersPanel data={data} />
        <LowStockPanel data={data} />
      </div>
      <ContractAlertsWidget />
    </>
  )
}

// ---------------------------------------------------------------- KPI strip

function DeltaChip({ current, previous }: { current: number; previous: number }) {
  const delta = compareWithPrevious(current, previous)
  if (delta.percent == null) {
    return <StatusBadge tone="neutral">{delta.tone === 'flat' ? 'Không đổi' : 'Kỳ trước chưa có số liệu'}</StatusBadge>
  }
  const tone: StatusTone = delta.tone === 'up' ? 'positive' : delta.tone === 'down' ? 'danger' : 'neutral'
  const sign = delta.tone === 'up' ? '+' : delta.tone === 'down' ? '−' : ''
  return <StatusBadge tone={tone}>{sign}{formatPercent(delta.percent)} so với kỳ trước</StatusBadge>
}

function KpiCard({ to, label, icon: Icon, value, title, warn = false, children }: {
  to: string; label: string; icon: LucideIcon; value: ReactNode; title?: string; warn?: boolean; children: ReactNode
}) {
  return (
    <Link
      to={to}
      className={`flex min-w-0 flex-col gap-1.5 rounded-card border bg-aqs-surface px-4 py-3.5 transition-colors hover:border-aqs-accent-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-focus ${warn ? 'border-aqs-warning-border' : 'border-aqs-border'}`}
    >
      <span className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-aqs-ink-muted">
        {label}
        <Icon className="h-4 w-4 shrink-0 text-aqs-ink-faint" aria-hidden="true" />
      </span>
      <strong className="truncate text-2xl font-bold leading-tight tracking-tight tabular-nums text-aqs-ink" title={title}>{value}</strong>
      <span className="flex flex-wrap items-center gap-1.5 text-xs text-aqs-ink-faint tabular-nums">{children}</span>
    </Link>
  )
}

function KpiStrip({ data }: { data: DashboardOverview }) {
  const stockAlerts = data.inventory.lowStockCount + data.inventory.outOfStockCount
  return (
    <section aria-label="Chỉ số tổng quan kinh doanh" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
      <KpiCard to="/app/orders" label="Đơn hàng" icon={ShoppingCart}
        value={<>{data.orders.count.toLocaleString('vi-VN')}<span className="ml-1 text-sm font-semibold text-aqs-ink-muted">đơn</span></>}>
        <DeltaChip current={data.orders.count} previous={data.orders.previousCount} />
        <span>Giá trị {formatMoneyShort(data.orders.value)}</span>
      </KpiCard>
      <KpiCard to="/app/orders" label="Tiền thực thu" icon={Wallet} value={formatMoneyShort(data.cash.net)} title={formatVnd(data.cash.net)}>
        <DeltaChip current={data.cash.net} previous={data.cash.previousNet} />
        <span>Thu {formatMoneyShort(data.cash.collected)} · hoàn {formatMoneyShort(data.cash.refunded)}</span>
      </KpiCard>
      <KpiCard to="/app/orders" label="Doanh thu hóa đơn" icon={ReceiptText} value={formatMoneyShort(data.invoicedRevenue.value)} title={formatVnd(data.invoicedRevenue.value)}>
        <DeltaChip current={data.invoicedRevenue.value} previous={data.invoicedRevenue.previousValue} />
        <span>Hóa đơn đã phát hành</span>
      </KpiCard>
      <KpiCard to="/app/customer-debts" label="Công nợ phải thu" icon={Scale} warn={data.debt.overdueCustomerCount > 0}
        value={formatMoneyShort(data.debt.totalOutstanding)} title={formatVnd(data.debt.totalOutstanding)}>
        {data.debt.overdueCustomerCount > 0
          ? <StatusBadge tone="warning">{data.debt.overdueCustomerCount} khách quá hạn</StatusBadge>
          : <StatusBadge tone="positive">Không có nợ quá hạn</StatusBadge>}
        {data.debt.creditBlockedCustomerCount > 0 && <StatusBadge tone="danger">{data.debt.creditBlockedCustomerCount} bị khóa</StatusBadge>}
      </KpiCard>
      <KpiCard to="/app/inventory" label="Tồn kho cần nhập" icon={Boxes} warn={stockAlerts > 0}
        value={<>{stockAlerts.toLocaleString('vi-VN')}<span className="ml-1 text-sm font-semibold text-aqs-ink-muted">SKU</span></>}>
        <StatusBadge tone={data.inventory.outOfStockCount ? 'danger' : 'neutral'}>{data.inventory.outOfStockCount} hết hàng</StatusBadge>
        <StatusBadge tone={data.inventory.lowStockCount ? 'warning' : 'neutral'}>{data.inventory.lowStockCount} tồn thấp</StatusBadge>
      </KpiCard>
    </section>
  )
}

// ---------------------------------------------------------------- Work queue

interface QueueItem { key: keyof DashboardPendingWork; icon: LucideIcon; title: string; hint: string; to?: string }

/** Hai mục cuối thuộc nghiệp vụ Kế toán: BE chỉ cho ACCOUNTANT mở trang, nên Shop Owner chỉ xem số đếm. */
const QUEUE: QueueItem[] = [
  { key: 'ordersPendingConfirmation', icon: ShoppingCart, title: 'Đơn online chờ xác nhận', hint: 'Xác nhận để giữ hàng cho khách', to: '/app/orders' },
  { key: 'quotationsPendingApproval', icon: FileText, title: 'Báo giá chờ duyệt', hint: 'Giá hoặc chiết khấu vượt quyền nhân viên', to: '/app/quotations' },
  { key: 'orderModificationRequestsPending', icon: FilePenLine, title: 'Yêu cầu sửa / hủy đơn', hint: 'Đang chờ bạn xem xét', to: '/app/order-modification-requests' },
  { key: 'creditProfileRequestsPending', icon: ShieldCheck, title: 'Yêu cầu hạn mức tín dụng', hint: 'Hồ sơ ngoài chính sách tự duyệt', to: '/app/customer-debts/credit-approvals' },
  { key: 'warrantyTicketsOpen', icon: Wrench, title: 'Phiếu bảo hành đang mở', hint: 'Mới tiếp nhận hoặc đang xử lý', to: '/app/warranty-tickets' },
  { key: 'deliveriesWithIssues', icon: Truck, title: 'Giao hàng gặp sự cố', hint: 'Giao thất bại hoặc phải hẹn lại', to: '/app/deliveries' },
  { key: 'purchaseOrdersAwaitingReceipt', icon: Inbox, title: 'Đơn mua chờ nhập kho', hint: 'Đã xác nhận hoặc mới nhận một phần', to: '/app/purchase-orders' },
  { key: 'paymentsPendingVerification', icon: Landmark, title: 'Chuyển khoản chờ xác minh', hint: 'Kế toán xử lý' },
  { key: 'receiptsUnallocated', icon: Coins, title: 'Phiếu thu chưa phân bổ', hint: 'Kế toán xử lý' },
]

function WorkQueue({ pending }: { pending: DashboardPendingWork }) {
  const total = QUEUE.reduce((sum, item) => sum + (pending[item.key] ?? 0), 0)
  return (
    <ManagementPanel headingId="dashboard-work-queue" title="Việc cần xử lý" description={total ? `${total} việc đang chờ · tính tại thời điểm hiện tại` : 'Không có việc nào đang chờ'}>
      <ul className="m-0 list-none p-1.5">
        {QUEUE.map((item) => {
          const count = pending[item.key] ?? 0
          const Icon = item.icon
          const iconTone = count === 0
            ? 'border-aqs-border bg-aqs-surface-subtle text-aqs-ink-faint'
            : count >= 5
              ? 'border-aqs-warning-border bg-aqs-warning-soft text-aqs-warning'
              : 'border-aqs-accent-border bg-aqs-accent-soft text-aqs-accent'
          const body = (
            <>
              <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control border ${iconTone}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold text-aqs-ink">{item.title}</span>
                <span className="block truncate text-xs text-aqs-ink-faint">{item.hint}</span>
              </span>
              <span className="min-w-8 text-right text-[15px] font-bold tabular-nums text-aqs-ink">{count}</span>
            </>
          )
          return (
            <li key={item.key} className={count === 0 ? 'opacity-60' : ''}>
              {item.to ? (
                <Link to={item.to} className="flex items-center gap-2.5 rounded-control px-2.5 py-2 transition-colors hover:bg-aqs-surface-hover focus-visible:outline-2 focus-visible:outline-aqs-focus">
                  {body}
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-aqs-ink-faint" aria-hidden="true" />
                </Link>
              ) : (
                <div className="flex items-center gap-2.5 px-2.5 py-2">{body}<span className="w-3.5 shrink-0" aria-hidden="true" /></div>
              )}
            </li>
          )
        })}
      </ul>
    </ManagementPanel>
  )
}

// ---------------------------------------------------------------- Alert tables

const DEBT_STATUS: Record<string, { tone: StatusTone; label: string }> = {
  OVERDUE: { tone: 'warning', label: 'Quá hạn' },
  CREDIT_BLOCKED: { tone: 'danger', label: 'Khóa tín dụng' },
  BLACKLISTED: { tone: 'danger', label: 'Danh sách đen' },
  BLOCKED: { tone: 'danger', label: 'Đã khóa' },
}
const CUSTOMER_TYPE: Record<string, string> = { CONTRACTOR: 'Nhà thầu', DEALER: 'Đại lý', RETAIL: 'Khách lẻ', PROJECT: 'Công trình' }

function Meter({ ratio, tone }: { ratio: number; tone: 'warning' | 'danger' }) {
  return (
    <span className="mt-1 ml-auto block h-1.5 w-24 overflow-hidden rounded-full bg-aqs-surface-hover" aria-hidden="true">
      <span className={`block h-full rounded-full ${tone === 'danger' ? 'bg-aqs-danger' : 'bg-aqs-warning'}`} style={{ width: `${Math.max(0, Math.min(ratio, 1)) * 100}%` }} />
    </span>
  )
}

function PanelEmpty({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-5 py-10 text-center" role="status">
      <Icon className="h-6 w-6 text-aqs-positive" aria-hidden="true" />
      <p className="m-0 text-sm font-semibold text-aqs-ink">{title}</p>
      <p className="m-0 max-w-[46ch] text-xs text-aqs-ink-faint">{description}</p>
    </div>
  )
}

const thClass = 'px-5 py-2 text-left text-xs font-semibold uppercase tracking-[0.04em] text-aqs-ink-faint whitespace-nowrap'

function OverdueCustomersPanel({ data }: { data: DashboardOverview }) {
  const rows = data.topOverdueCustomers
  const max = Math.max(1, ...rows.map((c) => c.overdueBalance))
  return (
    <ManagementPanel headingId="dashboard-overdue" title="Khách nợ quá hạn nhiều nhất" description="5 khách có số dư quá hạn lớn nhất, tính tại thời điểm hiện tại"
      headerActions={<Link to="/app/customer-debts" className="text-[13px] font-semibold text-aqs-accent hover:text-aqs-accent-hover hover:underline">Xem công nợ</Link>}>
      {rows.length === 0 ? (
        <PanelEmpty icon={CheckCircle2} title="Không có khách nợ quá hạn" description="Mọi khoản phải thu đều còn trong hạn thanh toán." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-aqs-surface-subtle"><tr><th className={thClass}>Khách hàng</th><th className={thClass}>Trạng thái</th><th className={`${thClass} text-right`}>Quá hạn</th><th className={`${thClass} text-right`}>Tổng nợ</th></tr></thead>
            <tbody className="divide-y divide-aqs-divider">
              {rows.map((c) => {
                const status = DEBT_STATUS[c.debtStatus] ?? { tone: 'warning' as const, label: c.debtStatus }
                return (
                  <tr key={c.customerId} className="hover:bg-aqs-surface-subtle">
                    <td className="px-5 py-2.5">
                      <Link to={`/app/customer-debts/${c.customerId}`} className="block font-semibold text-aqs-ink hover:text-aqs-accent-hover hover:underline">{c.customerName}</Link>
                      <span className="text-xs text-aqs-ink-faint">{c.customerCode}{c.customerType ? ` · ${CUSTOMER_TYPE[c.customerType] ?? c.customerType}` : ''}{c.nearestDueDate ? ` · hạn gần nhất ${formatDate(c.nearestDueDate)}` : ''}</span>
                    </td>
                    <td className="px-5 py-2.5"><StatusBadge tone={status.tone}>{status.label}</StatusBadge></td>
                    <td className="px-5 py-2.5 text-right tabular-nums" title={formatVnd(c.overdueBalance)}><b>{formatMoneyShort(c.overdueBalance)}</b><Meter ratio={c.overdueBalance / max} tone="warning" /></td>
                    <td className="px-5 py-2.5 text-right tabular-nums" title={formatVnd(c.outstandingBalance)}>{formatMoneyShort(c.outstandingBalance)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </ManagementPanel>
  )
}

function LowStockPanel({ data }: { data: DashboardOverview }) {
  const rows = data.lowStockItems
  return (
    <ManagementPanel headingId="dashboard-low-stock" title="Sản phẩm cần nhập thêm" description="Hết hàng trước, sau đó đến mã có tồn khả dụng thấp nhất so với mức tối thiểu"
      headerActions={<Link to="/app/inventory" className="text-[13px] font-semibold text-aqs-accent hover:text-aqs-accent-hover hover:underline">Xem tồn kho</Link>}>
      {rows.length === 0 ? (
        <PanelEmpty icon={CheckCircle2} title="Tồn kho ổn định" description="Không có SKU nào dưới mức tối thiểu." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-aqs-surface-subtle"><tr><th className={thClass}>Sản phẩm</th><th className={thClass}>Trạng thái</th><th className={`${thClass} text-right`}>Khả dụng / Tối thiểu</th></tr></thead>
            <tbody className="divide-y divide-aqs-divider">
              {rows.map((s) => {
                const out = s.stockStatus === 'OUT_OF_STOCK'
                return (
                  <tr key={`${s.variantId}-${s.warehouseCode}`} className="hover:bg-aqs-surface-subtle">
                    <td className="px-5 py-2.5"><span className="block font-semibold text-aqs-ink">{s.productName}</span><span className="text-xs text-aqs-ink-faint">{s.sku} · {s.variantName} · {s.warehouseCode}</span></td>
                    <td className="px-5 py-2.5">{out ? <StatusBadge tone="danger">Hết hàng</StatusBadge> : <StatusBadge tone="warning">Tồn thấp</StatusBadge>}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums"><b>{s.availableQty.toLocaleString('vi-VN')}</b> / {s.minimumQty.toLocaleString('vi-VN')}<Meter ratio={s.minimumQty ? s.availableQty / s.minimumQty : 0} tone={out ? 'danger' : 'warning'} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </ManagementPanel>
  )
}

// ---------------------------------------------------------------- Loading

function DashboardSkeleton() {
  const bar = (cls: string) => <span className={`aqs-animate-skeleton block rounded bg-aqs-skeleton ${cls}`} aria-hidden="true" />
  return (
    <div className="flex flex-col gap-4" aria-busy="true" role="status" aria-label="Đang tải số liệu tổng quan">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-card border border-aqs-border bg-aqs-surface px-4 py-3.5">{bar('h-3 w-1/2')}{bar('h-7 w-3/4')}{bar('h-3 w-2/3')}</div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="rounded-card border border-aqs-border bg-aqs-surface p-5">{bar('h-4 w-1/3')}<div className="mt-4">{bar('h-[240px] w-full')}</div></div>
        <div className="rounded-card border border-aqs-border bg-aqs-surface p-5">{bar('h-4 w-1/2')}<div className="mt-4 flex flex-col gap-3">{Array.from({ length: 6 }, (_, i) => <span key={i}>{bar('h-8 w-full')}</span>)}</div></div>
      </div>
      <span className="sr-only">Đang tải số liệu tổng quan...</span>
    </div>
  )
}
