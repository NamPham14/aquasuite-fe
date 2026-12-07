import { useMemo, useState, type ReactNode } from 'react'
import {
  FileSpreadsheet,
  FileText,
  ReceiptText,
  RefreshCw,
  ShoppingCart,
  Tag,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { normalizeApiError } from '../../../shared/api/apiError.ts'
import { formatVnd } from '../../../shared/lib/money.ts'
import { CodeChip, StatusBadge, type StatusTone } from '../../../shared/ui/Badge.tsx'
import { Button } from '../../../shared/ui/Button.tsx'
import { ErrorState, OPERATIONAL_TOAST_CLASS } from '../../../shared/ui/FeedbackStates.tsx'
import {
  ManagementFilterCard,
  ManagementFilterChip,
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
  ManagementSelect,
  filterControlClass,
} from '../../../shared/ui/ManagementPage.tsx'
import { ManagementTable, type ManagementTableColumn } from '../../../shared/ui/ManagementTable.tsx'
import {
  useExportRevenueReportMutation,
  useGetRevenueReportQuery,
} from '../api/dashboardApi.ts'
import {
  MAX_MONTH_RANGE_DAYS,
  MAX_RANGE_DAYS,
  formatDate,
  formatMoneyShort,
  formatPercent,
  formatSharePercent,
  presetRange,
  triggerBlobDownload,
  validateRange,
  type DateRange,
  type ReportRangePreset,
} from '../lib/dashboardFormat.ts'
import type {
  ReportChannelFilter,
  ReportExportFormat,
  ReportGranularity,
  ReportOrderTypeFilter,
  ReportRevenueBasis,
  RevenueReport,
  RevenueTopProductItem,
} from '../types/dashboard.types.ts'
import { RevenueTrendChart } from './RevenueTrendChart.tsx'

const PRESETS: { id: ReportRangePreset; label: string }[] = [
  { id: 'today', label: 'Hôm nay' },
  { id: '7d', label: '7 ngày' },
  { id: 'month', label: 'Tháng này' },
  { id: 'quarter', label: 'Quý này' },
  { id: 'year', label: 'Năm nay' },
  { id: 'custom', label: 'Tùy chọn' },
]

const CHANNEL_LABELS: Record<string, string> = {
  COUNTER: 'Tại quầy (POS)',
  ONLINE: 'Trực tuyến (Web)',
  DIRECT_SALES: 'Dự án / Báo giá',
}

const ORDER_TYPE_LABELS: Record<string, string> = {
  RETAIL: 'Bán lẻ',
  PROJECT: 'Công trình',
}

const GRANULARITY_LABELS: Record<ReportGranularity, string> = {
  DAY: 'Theo ngày',
  WEEK: 'Theo tuần',
  MONTH: 'Theo tháng',
}

const segmentClass = (active: boolean) =>
  `h-9 cursor-pointer px-3 text-[13px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-aqs-focus ${
    active ? 'bg-aqs-accent-soft font-semibold text-aqs-accent-ink' : 'text-aqs-ink-muted hover:bg-aqs-surface-hover hover:text-aqs-ink'
  }`

/** Màn hình Báo cáo Phân tích Doanh thu (FE-11 — SHOP_OWNER & ACCOUNTANT). */
export function RevenueReportView() {
  const [preset, setPreset] = useState<ReportRangePreset>('month')
  const [customRange, setCustomRange] = useState<DateRange>(() => presetRange('month'))
  const [granularity, setGranularity] = useState<ReportGranularity>('DAY')
  const [basis, setBasis] = useState<ReportRevenueBasis>('ORDER')
  const [channel, setChannel] = useState<ReportChannelFilter>('')
  const [orderType, setOrderType] = useState<ReportOrderTypeFilter>('')
  const [topLimit, setTopLimit] = useState<number>(10)
  const [tableView, setTableView] = useState(false)
  const [exportingFormat, setExportingFormat] = useState<ReportExportFormat | null>(null)

  const range = useMemo(() => (preset === 'custom' ? customRange : presetRange(preset)), [preset, customRange])
  const maxDays = granularity === 'MONTH' ? MAX_MONTH_RANGE_DAYS : MAX_RANGE_DAYS
  const rangeError = validateRange(range, maxDays)

  const queryParams = useMemo(
    () => ({
      from: range.from,
      to: range.to,
      granularity,
      basis,
      channel: channel || undefined,
      orderType: orderType || undefined,
      topLimit,
    }),
    [range, granularity, basis, channel, orderType, topLimit],
  )

  const query = useGetRevenueReportQuery(queryParams, { skip: rangeError != null })
  const [triggerExport] = useExportRevenueReportMutation()

  function choosePreset(next: ReportRangePreset) {
    if (next === 'custom') setCustomRange(range)
    if (next === 'year' && granularity === 'DAY') setGranularity('MONTH')
    setPreset(next)
  }

  function resetFilters() {
    setPreset('month')
    setCustomRange(presetRange('month'))
    setGranularity('DAY')
    setBasis('ORDER')
    setChannel('')
    setOrderType('')
    setTopLimit(10)
  }

  const hasCustomFilters =
    preset !== 'month' || granularity !== 'DAY' || basis !== 'ORDER' || channel !== '' || orderType !== '' || topLimit !== 10

  async function handleExport(format: ReportExportFormat) {
    if (rangeError) return
    setExportingFormat(format)
    try {
      const file = await triggerExport({ ...queryParams, format }).unwrap()
      triggerBlobDownload(file.blob, file.fileName)
      toast.success(`Đã tải xuống ${file.fileName}`, { className: OPERATIONAL_TOAST_CLASS })
    } catch (error) {
      toast.error(normalizeApiError(error).message, { className: OPERATIONAL_TOAST_CLASS })
    } finally {
      setExportingFormat(null)
    }
  }

  const data = query.data
  const showSkeleton = !data && (query.isLoading || query.isFetching)

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        group="Báo cáo & Phân tích"
        breadcrumb="Báo cáo doanh thu"
        title="Báo cáo Phân tích Doanh thu"
        description="Phân tích doanh thu theo thời gian, kênh bán, loại đơn, danh mục, thương hiệu và top SKU biến thể. Chỉ tính đơn đã xác nhận trở đi (PROCESSING, COMPLETED) hoặc hóa đơn đã phát hành (ISSUED)."
        actions={
          <>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={<RefreshCw />}
              disabled={rangeError != null || query.isFetching}
              onClick={() => void query.refetch()}
            >
              {query.isFetching && data ? 'Đang làm mới...' : 'Làm mới'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={<FileSpreadsheet />}
              loading={exportingFormat === 'xlsx'}
              disabled={rangeError != null || exportingFormat != null}
              onClick={() => void handleExport('xlsx')}
            >
              Xuất Excel
            </Button>
            <Button
              type="button"
              size="sm"
              variant="primary"
              icon={<FileText />}
              loading={exportingFormat === 'pdf'}
              disabled={rangeError != null || exportingFormat != null}
              onClick={() => void handleExport('pdf')}
            >
              Xuất PDF
            </Button>
          </>
        }
      />

      <ManagementFilterCard
        headingId="revenue-report-filters"
        title="Bộ lọc báo cáo doanh thu"
        description="Khoảng thời gian tính theo giờ Việt Nam; hệ thống tự động so sánh với kỳ liền trước có cùng độ dài."
        hasActiveFilters={hasCustomFilters}
        onReset={resetFilters}
        summaryChips={
          <>
            <ManagementFilterChip>
              Kỳ: {formatDate(range.from)} – {formatDate(range.to)}
            </ManagementFilterChip>
            <ManagementFilterChip>
              {basis === 'ORDER' ? 'Cơ sở: Đơn hàng xác nhận' : 'Cơ sở: Hóa đơn ISSUED'}
            </ManagementFilterChip>
            <ManagementFilterChip>{GRANULARITY_LABELS[granularity]}</ManagementFilterChip>
            {channel && <ManagementFilterChip>Kênh: {CHANNEL_LABELS[channel] ?? channel}</ManagementFilterChip>}
            {orderType && <ManagementFilterChip>Loại: {ORDER_TYPE_LABELS[orderType] ?? orderType}</ManagementFilterChip>}
          </>
        }
        resultCount={
          data
            ? `So sánh kỳ trước: ${formatDate(data.period.previousFrom)} – ${formatDate(data.period.previousTo)}`
            : undefined
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap overflow-hidden rounded-control border border-aqs-border bg-aqs-surface" role="group" aria-label="Chọn nhanh khoảng thời gian">
              {PRESETS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={preset === item.id}
                  onClick={() => choosePreset(item.id)}
                  className={`${segmentClass(preset === item.id)} ${idx ? 'border-l border-aqs-border' : ''}`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {preset === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-aqs-ink-muted">
                <label htmlFor="rev-from" className="font-medium">Từ</label>
                <input
                  id="rev-from"
                  type="date"
                  value={customRange.from}
                  max={customRange.to || undefined}
                  onChange={(e) => setCustomRange((r) => ({ ...r, from: e.target.value }))}
                  className={`${filterControlClass} !h-9 !w-auto`}
                />
                <label htmlFor="rev-to" className="font-medium">đến</label>
                <input
                  id="rev-to"
                  type="date"
                  value={customRange.to}
                  min={customRange.from || undefined}
                  onChange={(e) => setCustomRange((r) => ({ ...r, to: e.target.value }))}
                  className={`${filterControlClass} !h-9 !w-auto`}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <ManagementSelect
              id="rev-granularity"
              label="Độ phân giải"
              value={granularity}
              onChange={(v) => setGranularity(v as ReportGranularity)}
            >
              <option value="DAY">Theo ngày</option>
              <option value="WEEK">Theo tuần</option>
              <option value="MONTH">Theo tháng</option>
            </ManagementSelect>

            <ManagementSelect
              id="rev-basis"
              label="Cơ sở ghi nhận"
              value={basis}
              onChange={(v) => setBasis(v as ReportRevenueBasis)}
            >
              <option value="ORDER">Đơn hàng đã xác nhận</option>
              <option value="INVOICE">Hóa đơn đã phát hành (ISSUED)</option>
            </ManagementSelect>

            <ManagementSelect
              id="rev-channel"
              label="Kênh bán hàng"
              value={channel}
              onChange={(v) => setChannel(v as ReportChannelFilter)}
            >
              <option value="">Tất cả kênh</option>
              <option value="COUNTER">Tại quầy (POS)</option>
              <option value="ONLINE">Trực tuyến (Web)</option>
              <option value="DIRECT_SALES">Dự án / Báo giá</option>
            </ManagementSelect>

            <ManagementSelect
              id="rev-order-type"
              label="Loại đơn hàng"
              value={orderType}
              onChange={(v) => setOrderType(v as ReportOrderTypeFilter)}
            >
              <option value="">Tất cả loại đơn</option>
              <option value="RETAIL">Bán lẻ</option>
              <option value="PROJECT">Công trình</option>
            </ManagementSelect>

            <ManagementSelect
              id="rev-top-limit"
              label="Số lượng Top SKU"
              value={String(topLimit)}
              onChange={(v) => setTopLimit(Number(v))}
            >
              <option value="10">Top 10 SKU</option>
              <option value="20">Top 20 SKU</option>
              <option value="50">Top 50 SKU</option>
            </ManagementSelect>
          </div>
        </div>
      </ManagementFilterCard>

      {rangeError ? (
        <p role="alert" className="rounded-card border border-aqs-warning-border bg-aqs-warning-soft px-3.5 py-3 text-[13px] text-aqs-warning-ink">
          {rangeError}
        </p>
      ) : query.isError && !data ? (
        <ManagementPanel headingId="revenue-error" title="Báo cáo phân tích doanh thu">
          <ErrorState
            sectionLabel="Báo cáo phân tích doanh thu"
            title="Không tải được báo cáo doanh thu"
            message={normalizeApiError(query.error).message}
            errorCode={normalizeApiError(query.error).code}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        </ManagementPanel>
      ) : showSkeleton || !data ? (
        <RevenueSkeleton />
      ) : (
        <RevenueContent
          data={data}
          refreshing={query.isFetching}
          tableView={tableView}
          onToggleTableView={setTableView}
        />
      )}
    </ManagementPageShell>
  )
}

function RevenueContent({
  data,
  refreshing,
  tableView,
  onToggleTableView,
}: {
  data: RevenueReport
  refreshing: boolean
  tableView: boolean
  onToggleTableView: (value: boolean) => void
}) {
  const s = data.summary
  const isInvoice = data.period.basis === 'INVOICE'

  const topProductColumns: ManagementTableColumn<RevenueTopProductItem>[] = [
    {
      key: 'sku',
      header: 'SKU',
      cell: (row) => <CodeChip>{row.sku}</CodeChip>,
    },
    {
      key: 'product',
      header: 'Sản phẩm / Biến thể',
      cell: (row) => (
        <div>
          <p className="font-semibold text-aqs-ink">{row.productName}</p>
          <p className="text-xs text-aqs-ink-faint">{row.variantName}</p>
        </div>
      ),
    },
    {
      key: 'spec',
      header: 'Màu / Kích thước',
      cell: (row) => (
        <span className="text-xs text-aqs-ink-muted">
          {[row.color, row.size].filter(Boolean).join(' · ') || '—'}
        </span>
      ),
    },
    {
      key: 'catalog',
      header: 'Danh mục / Thương hiệu',
      cell: (row) => (
        <div className="text-xs">
          <p className="font-medium text-aqs-ink">{row.categoryName}</p>
          <p className="text-aqs-ink-faint">{row.brandName}</p>
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'SL bán',
      align: 'right',
      cellClassName: 'tabular-nums font-semibold text-aqs-ink',
      cell: (row) => row.quantitySold.toLocaleString('vi-VN'),
    },
    {
      key: 'docs',
      header: isInvoice ? 'Số HĐ' : 'Số đơn',
      align: 'right',
      cellClassName: 'tabular-nums',
      cell: (row) => row.documentCount.toLocaleString('vi-VN'),
    },
    {
      key: 'revenue',
      header: 'Doanh thu',
      align: 'right',
      cellClassName: 'tabular-nums font-bold text-aqs-ink',
      cell: (row) => formatVnd(row.revenue),
    },
    {
      key: 'share',
      header: 'Tỷ trọng',
      align: 'right',
      cellClassName: 'tabular-nums',
      cell: (row) => (
        <div className="inline-flex flex-col items-end">
          <span className="font-semibold text-aqs-ink">{formatSharePercent(row.sharePercent)}</span>
          <ProportionBar percent={row.sharePercent} />
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Chỉ số doanh thu tổng hợp" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <SummaryCard
          label={isInvoice ? 'Doanh thu hóa đơn' : 'Doanh thu đơn hàng'}
          icon={TrendingUp}
          value={formatMoneyShort(s.primaryRevenue)}
          title={formatVnd(s.primaryRevenue)}
        >
          <GrowthBadge percent={s.revenueGrowthPercent} />
          <span>Kỳ trước {formatMoneyShort(s.previousPrimaryRevenue)}</span>
        </SummaryCard>

        <SummaryCard
          label={isInvoice ? 'Số hóa đơn ISSUED' : 'Số đơn xác nhận'}
          icon={ShoppingCart}
          value={
            <>
              {s.documentCount.toLocaleString('vi-VN')}
              <span className="ml-1 text-sm font-semibold text-aqs-ink-muted">
                {isInvoice ? 'HĐ' : 'đơn'}
              </span>
            </>
          }
        >
          <GrowthBadge percent={s.documentCountGrowthPercent} />
          <span>TB {formatMoneyShort(s.averageDocumentValue)}/CT</span>
        </SummaryCard>

        <SummaryCard
          label="Doanh thu hóa đơn (ISSUED)"
          icon={ReceiptText}
          value={formatMoneyShort(s.invoicedRevenue)}
          title={formatVnd(s.invoicedRevenue)}
        >
          <span>{s.issuedInvoiceCount.toLocaleString('vi-VN')} hóa đơn · thuế {formatMoneyShort(s.invoicedTaxAmount)}</span>
        </SummaryCard>

        <SummaryCard
          label="Tiền thực thu thuần"
          icon={Wallet}
          value={formatMoneyShort(s.netCash)}
          title={formatVnd(s.netCash)}
        >
          <span>Thu {formatMoneyShort(s.collectedCash)} · hoàn {formatMoneyShort(s.refundedCash)}</span>
        </SummaryCard>

        <SummaryCard
          label="Doanh số gộp & Chiết khấu"
          icon={Tag}
          value={formatMoneyShort(s.grossOrderSales)}
          title={formatVnd(s.grossOrderSales)}
        >
          <span>Chiết khấu đơn {formatMoneyShort(s.orderDiscountAmount)}</span>
        </SummaryCard>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <ManagementPanel
          headingId="revenue-trend-heading"
          title={`Xu hướng doanh thu (${GRANULARITY_LABELS[data.period.granularity].toLowerCase()})`}
          description={`${formatDate(data.period.from)} – ${formatDate(data.period.to)}`}
          refreshing={refreshing}
          headerActions={
            <div className="inline-flex overflow-hidden rounded-control border border-aqs-border" role="group" aria-label="Chế độ xem xu hướng">
              <button type="button" aria-pressed={!tableView} onClick={() => onToggleTableView(false)} className={segmentClass(!tableView)}>
                Biểu đồ
              </button>
              <button type="button" aria-pressed={tableView} onClick={() => onToggleTableView(true)} className={`${segmentClass(tableView)} border-l border-aqs-border`}>
                Bảng
              </button>
            </div>
          }
        >
          {tableView ? (
            <div className="max-h-[320px] overflow-auto">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 bg-aqs-surface-subtle text-left text-xs font-semibold text-aqs-ink-faint">
                  <tr>
                    <th className="px-4 py-2.5">Mốc thời gian</th>
                    <th className="px-4 py-2.5 text-right">Số CT</th>
                    <th className="px-4 py-2.5 text-right">Doanh thu</th>
                    <th className="px-4 py-2.5 text-right">Hóa đơn</th>
                    <th className="px-4 py-2.5 text-right">Thực thu</th>
                    <th className="px-4 py-2.5 text-right">Hoàn khách</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aqs-divider tabular-nums">
                  {data.trend.map((p) => (
                    <tr key={p.label} className="hover:bg-aqs-surface-subtle">
                      <td className="px-4 py-2 font-medium text-aqs-ink">{p.label}</td>
                      <td className="px-4 py-2 text-right">{p.documentCount}</td>
                      <td className="px-4 py-2 text-right font-semibold text-aqs-ink">{formatVnd(p.revenue)}</td>
                      <td className="px-4 py-2 text-right">{formatVnd(p.invoicedRevenue)}</td>
                      <td className="px-4 py-2 text-right text-aqs-positive">{formatVnd(p.collectedCash)}</td>
                      <td className="px-4 py-2 text-right text-aqs-danger">{p.refundedCash ? formatVnd(p.refundedCash) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-5 pt-3 pb-4">
              <RevenueTrendChart
                points={data.trend}
                granularity={data.period.granularity}
                basis={data.period.basis}
              />
            </div>
          )}
        </ManagementPanel>

        <ManagementPanel
          headingId="revenue-channel-type-heading"
          title="Theo kênh bán & loại đơn"
          description="Kênh POS / tại quầy đã được chuẩn hóa về COUNTER"
        >
          <div className="divide-y divide-aqs-divider">
            <div className="p-4">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-aqs-ink-faint">Kênh bán hàng</h3>
              {data.byChannel.length === 0 ? (
                <p className="text-xs text-aqs-ink-faint">Chưa có doanh thu theo kênh trong kỳ này.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.byChannel.map((item) => (
                    <li key={item.channel} className="text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-aqs-ink">{CHANNEL_LABELS[item.channel] ?? item.channel}</span>
                        <span className="font-bold tabular-nums text-aqs-ink" title={formatVnd(item.revenue)}>
                          {formatMoneyShort(item.revenue)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-aqs-ink-faint tabular-nums">
                        <span>{item.documentCount} CT · TB {formatMoneyShort(item.averageDocumentValue)}</span>
                        <span>{formatSharePercent(item.sharePercent)}</span>
                      </div>
                      <ProportionBar percent={item.sharePercent} full />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="p-4">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-aqs-ink-faint">Loại đơn hàng</h3>
              {data.byOrderType.length === 0 ? (
                <p className="text-xs text-aqs-ink-faint">Chưa có dữ liệu loại đơn.</p>
              ) : (
                <ul className="space-y-2.5">
                  {data.byOrderType.map((item) => (
                    <li key={item.orderType} className="text-[13px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-aqs-ink">{ORDER_TYPE_LABELS[item.orderType] ?? item.orderType}</span>
                        <span className="font-bold tabular-nums text-aqs-ink" title={formatVnd(item.revenue)}>
                          {formatMoneyShort(item.revenue)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-aqs-ink-faint tabular-nums">
                        <span>{item.documentCount} CT · TB {formatMoneyShort(item.averageDocumentValue)}</span>
                        <span>{formatSharePercent(item.sharePercent)}</span>
                      </div>
                      <ProportionBar percent={item.sharePercent} full />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </ManagementPanel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ManagementPanel
          headingId="revenue-category-heading"
          title="Doanh thu theo danh mục"
          description="Tính theo tổng doanh thu hàng hóa (line_total), đã phân bổ combo theo SKU thành phần"
        >
          {data.byCategory.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-aqs-ink-faint">Không có doanh thu danh mục trong kỳ này.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-aqs-surface-subtle text-left text-xs font-semibold text-aqs-ink-faint">
                  <tr>
                    <th className="px-4 py-2.5">Danh mục</th>
                    <th className="px-4 py-2.5 text-right">SL bán</th>
                    <th className="px-4 py-2.5 text-right">Doanh thu</th>
                    <th className="px-4 py-2.5 text-right">Tỷ trọng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aqs-divider tabular-nums">
                  {data.byCategory.map((c) => (
                    <tr key={c.categoryId} className="hover:bg-aqs-surface-subtle">
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-aqs-ink">{c.categoryName}</p>
                        <p className="text-xs text-aqs-ink-faint">{c.categoryCode} · {c.documentCount} CT</p>
                      </td>
                      <td className="px-4 py-2.5 text-right">{c.quantitySold.toLocaleString('vi-VN')}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-aqs-ink">{formatVnd(c.revenue)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <span className="font-semibold text-aqs-ink">{formatSharePercent(c.sharePercent)}</span>
                        <ProportionBar percent={c.sharePercent} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ManagementPanel>

        <ManagementPanel
          headingId="revenue-brand-heading"
          title="Doanh thu theo thương hiệu"
          description="Sản phẩm chưa gắn thương hiệu được gom vào nhóm Không xác định (UNBRANDED)"
        >
          {data.byBrand.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-aqs-ink-faint">Không có doanh thu thương hiệu trong kỳ này.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="bg-aqs-surface-subtle text-left text-xs font-semibold text-aqs-ink-faint">
                  <tr>
                    <th className="px-4 py-2.5">Thương hiệu</th>
                    <th className="px-4 py-2.5 text-right">SL bán</th>
                    <th className="px-4 py-2.5 text-right">Doanh thu</th>
                    <th className="px-4 py-2.5 text-right">Tỷ trọng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aqs-divider tabular-nums">
                  {data.byBrand.map((b) => (
                    <tr key={b.brandId ?? b.brandCode} className="hover:bg-aqs-surface-subtle">
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-aqs-ink">{b.brandName}</p>
                        <p className="text-xs text-aqs-ink-faint">{b.brandCode} · {b.documentCount} CT</p>
                      </td>
                      <td className="px-4 py-2.5 text-right">{b.quantitySold.toLocaleString('vi-VN')}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-aqs-ink">{formatVnd(b.revenue)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <span className="font-semibold text-aqs-ink">{formatSharePercent(b.sharePercent)}</span>
                        <ProportionBar percent={b.sharePercent} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ManagementPanel>
      </div>

      <ManagementPanel
        headingId="revenue-top-sku-heading"
        title={`Top ${data.filters.topLimit} SKU biến thể bán chạy nhất`}
        description="Gom theo từng SKU biến thể (màu sắc, kích thước) và tính tỷ trọng trên tổng doanh thu hàng hóa toàn kỳ"
      >
        <ManagementTable
          labelledBy="revenue-top-sku-heading"
          columns={topProductColumns}
          rows={data.topProducts}
          rowKey={(row) => row.variantId}
          emptyMessage="Chưa có SKU nào phát sinh doanh thu trong kỳ và bộ lọc đã chọn."
        />
      </ManagementPanel>
    </div>
  )
}

function SummaryCard({
  label,
  icon: Icon,
  value,
  title,
  children,
}: {
  label: string
  icon: LucideIcon
  value: ReactNode
  title?: string
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-card border border-aqs-border bg-aqs-surface px-4 py-3.5">
      <span className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-aqs-ink-muted">
        {label}
        <Icon className="h-4 w-4 shrink-0 text-aqs-ink-faint" aria-hidden="true" />
      </span>
      <strong className="truncate text-2xl font-bold leading-tight tracking-tight tabular-nums text-aqs-ink" title={title}>
        {value}
      </strong>
      <span className="flex flex-wrap items-center gap-1.5 text-xs text-aqs-ink-faint tabular-nums">
        {children}
      </span>
    </div>
  )
}

function GrowthBadge({ percent }: { percent: number | null }) {
  if (percent == null) {
    return <StatusBadge tone="neutral">Chưa có kỳ trước</StatusBadge>
  }
  const tone: StatusTone = Math.abs(percent) < 0.5 ? 'neutral' : percent > 0 ? 'positive' : 'danger'
  const sign = percent > 0 ? '+' : percent < 0 ? '−' : ''
  return <StatusBadge tone={tone}>{sign}{formatPercent(percent)}</StatusBadge>
}

function ProportionBar({ percent, full = false }: { percent: number; full?: boolean }) {
  const width = Math.max(0, Math.min(percent, 100))
  return (
    <span className={`mt-1 block h-1.5 overflow-hidden rounded-full bg-aqs-surface-hover ${full ? 'w-full' : 'ml-auto w-20'}`} aria-hidden="true">
      <span className="block h-full rounded-full bg-aqs-accent" style={{ width: `${width}%` }} />
    </span>
  )
}

function RevenueSkeleton() {
  const bar = (cls: string) => <span className={`aqs-animate-skeleton block rounded bg-aqs-skeleton ${cls}`} aria-hidden="true" />
  return (
    <div className="flex flex-col gap-4" aria-busy="true" role="status" aria-label="Đang tải báo cáo doanh thu">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-card border border-aqs-border bg-aqs-surface px-4 py-3.5">
            {bar('h-3 w-1/2')}{bar('h-7 w-3/4')}{bar('h-3 w-2/3')}
          </div>
        ))}
      </div>
      <div className="rounded-card border border-aqs-border bg-aqs-surface p-5">
        {bar('h-4 w-1/3')}<div className="mt-4">{bar('h-[240px] w-full')}</div>
      </div>
      <span className="sr-only">Đang tải báo cáo doanh thu...</span>
    </div>
  )
}
