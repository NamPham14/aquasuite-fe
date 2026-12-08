import { useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BarChart3,
  Building2,
  CalendarRange,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Layers,
  Package,
  RefreshCw,
  Scale,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../../features/iam/hooks/useAuth'
import {
  useGetDebtAgingReportQuery,
  useGetFinancialInventoryValuationReportQuery,
  useGetPnlDrilldownQuery,
  useGetPnlReportQuery,
  useGetFinancialRevenueReportQuery,
  useLazyExportFinancialReportExcelQuery,
  useLazyExportFinancialReportPdfQuery,
} from '../../features/finance/api/financialReportApi'
import type {
  DebtAgingPartnerRowResponse,
  DebtAgingType,
  FinancialReportExportParams,
  InventoryValuationRowResponse,
  PnlDrilldownItemResponse,
  PnlLineItemResponse,
  RevenueDimensionRowResponse,
  RevenueGroupBy,
} from '../../features/finance/types/financialReport.types'
import { normalizeApiError } from '../../shared/api/apiError'
import { formatVnd } from '../../shared/lib/money'
import { CodeChip, Notice, StatusBadge, type StatusTone } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { EmptyState, ErrorState } from '../../shared/ui/FeedbackStates'
import { ManagementDialog } from '../../shared/ui/ManagementDialog'
import {
  filterControlClass,
  ManagementFilterBar,
  ManagementFilterCard,
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
  ManagementSearch,
  ManagementSelect,
} from '../../shared/ui/ManagementPage'
import {
  ManagementTable,
  ManagementTableSkeleton,
  type ManagementTableColumn,
} from '../../shared/ui/ManagementTable'

type ReportTab = 'revenue' | 'pnl' | 'aging' | 'inventory'

const REVENUE_GROUP_OPTIONS: readonly { value: RevenueGroupBy; label: string }[] = [
  { value: 'DAY', label: 'Theo ngày' },
  { value: 'WEEK', label: 'Theo tuần' },
  { value: 'MONTH', label: 'Theo tháng' },
  { value: 'QUARTER', label: 'Theo quý' },
  { value: 'YEAR', label: 'Theo năm' },
  { value: 'CATEGORY', label: 'Theo danh mục' },
  { value: 'BRAND', label: 'Theo thương hiệu' },
  { value: 'PRODUCT', label: 'Theo sản phẩm SKU' },
  { value: 'STAFF', label: 'Theo nhân viên' },
  { value: 'CHANNEL', label: 'Theo kênh bán' },
]

const PNL_SUMMARY_LINES = new Set(['10', '20', '30', '50'])

function toIsoDateInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function getDefaultMonthStart(): string {
  const now = new Date()
  return toIsoDateInput(new Date(now.getFullYear(), now.getMonth(), 1))
}

function getTodayIso(): string {
  return toIsoDateInput(new Date())
}

function num(value?: number | null): number {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function formatNumber(value?: number | null, maxDigits = 2): string {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: maxDigits }).format(num(value))
}

function formatPercent(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(Number(value))}%`
}

function formatVnDate(iso?: string | null): string {
  if (!iso) return '—'
  const parts = iso.split('-')
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`
  }
  return iso
}

function drilldownDocTypeMeta(docType: string): { label: string; tone: StatusTone } {
  const upper = (docType || '').toUpperCase()
  if (upper === 'SALES_ORDER') return { label: 'Đơn bán hàng', tone: 'accent' }
  if (upper === 'PAYMENT_VOUCHER') return { label: 'Phiếu chi P&L', tone: 'warning' }
  if (upper === 'SUPPLIER_DISCOUNT' || upper === 'AP_DISCOUNT') {
    return { label: 'Chiết khấu NCC', tone: 'positive' }
  }
  return { label: docType || 'Chứng từ', tone: 'neutral' }
}

function agingOverdueTone(days: number): StatusTone {
  if (days <= 0) return 'positive'
  if (days <= 30) return 'warning'
  return 'danger'
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

function KpiMetricCard({
  label,
  value,
  subValue,
  tone = 'neutral',
  loading = false,
}: {
  label: string
  value: string
  subValue?: string
  tone?: 'neutral' | 'accent' | 'positive' | 'warning' | 'danger'
  loading?: boolean
}) {
  const dotClass =
    tone === 'accent'
      ? 'bg-aqs-accent'
      : tone === 'positive'
        ? 'bg-aqs-positive'
        : tone === 'warning'
          ? 'bg-aqs-warning'
          : tone === 'danger'
            ? 'bg-aqs-danger'
            : 'bg-aqs-ink-faint'

  return (
    <div className="flex flex-col justify-between gap-1.5 rounded-card border border-aqs-border bg-aqs-surface px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-aqs-ink-muted">{label}</span>
        <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
      </div>
      {loading ? (
        <span className="aqs-animate-skeleton inline-block h-7 w-28 rounded bg-aqs-skeleton" aria-hidden="true" />
      ) : (
        <strong className="text-lg font-bold tracking-tight tabular-nums text-aqs-ink sm:text-xl">{value}</strong>
      )}
      {subValue && !loading && <span className="text-[11px] text-aqs-ink-faint">{subValue}</span>}
    </div>
  )
}

export function FinancialReportsPage() {
  const { user } = useAuth()
  const roles = useMemo(
    () => (user?.roles ?? []).map((r) => r.replace(/^ROLE_/, '').toUpperCase()),
    [user?.roles],
  )
  const canView = roles.includes('ACCOUNTANT') || roles.includes('SHOP_OWNER')

  const filterHeadingId = useId()
  const revenueTableId = useId()
  const pnlTableId = useId()
  const agingTableId = useId()
  const inventoryTableId = useId()
  const drilldownTableId = useId()

  const [activeTab, setActiveTab] = useState<ReportTab>('revenue')

  // Tab 1 & 2 date range
  const [fromDate, setFromDate] = useState<string>(getDefaultMonthStart)
  const [toDate, setToDate] = useState<string>(getTodayIso)
  const [revenueGroupBy, setRevenueGroupBy] = useState<RevenueGroupBy>('DAY')

  // Tab 2 drill-down modal
  const [drilldownLine, setDrilldownLine] = useState<PnlLineItemResponse | null>(null)

  // Tab 3 aging
  const [agingType, setAgingType] = useState<DebtAgingType>('AR')
  const [asOfDate, setAsOfDate] = useState<string>(getTodayIso)

  // Tab 4 inventory
  const [warehouseCodeInput, setWarehouseCodeInput] = useState('')
  const [inventoryKeywordInput, setInventoryKeywordInput] = useState('')
  const [debouncedWarehouse, setDebouncedWarehouse] = useState('')
  const [debouncedInventoryKeyword, setDebouncedInventoryKeyword] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedWarehouse(warehouseCodeInput.trim())
      setDebouncedInventoryKeyword(inventoryKeywordInput.trim())
    }, 300)
    return () => window.clearTimeout(timer)
  }, [warehouseCodeInput, inventoryKeywordInput])

  const dateRangeInvalid = Boolean(fromDate && toDate && fromDate > toDate)

  const revenueQuery = useGetFinancialRevenueReportQuery(
    {
      from: fromDate || undefined,
      to: toDate || undefined,
      groupBy: revenueGroupBy,
    },
    { skip: !canView || activeTab !== 'revenue' || dateRangeInvalid },
  )

  const pnlQuery = useGetPnlReportQuery(
    {
      from: fromDate || undefined,
      to: toDate || undefined,
    },
    { skip: !canView || activeTab !== 'pnl' || dateRangeInvalid },
  )

  const drilldownQuery = useGetPnlDrilldownQuery(
    {
      lineCode: drilldownLine?.lineCode ?? '01',
      from: fromDate || undefined,
      to: toDate || undefined,
    },
    { skip: !canView || !drilldownLine || dateRangeInvalid },
  )

  const agingQuery = useGetDebtAgingReportQuery(
    {
      type: agingType,
      asOfDate: asOfDate || undefined,
    },
    { skip: !canView || activeTab !== 'aging' },
  )

  const inventoryQuery = useGetFinancialInventoryValuationReportQuery(
    {
      warehouseCode: debouncedWarehouse || undefined,
      keyword: debouncedInventoryKeyword || undefined,
    },
    { skip: !canView || activeTab !== 'inventory' },
  )

  const [triggerExportExcel, exportExcelState] = useLazyExportFinancialReportExcelQuery()
  const [triggerExportPdf, exportPdfState] = useLazyExportFinancialReportPdfQuery()

  const applyDatePreset = (preset: 'this_month' | 'last_month' | 'this_quarter' | 'this_year') => {
    const now = new Date()
    if (preset === 'this_month') {
      setFromDate(toIsoDateInput(new Date(now.getFullYear(), now.getMonth(), 1)))
      setToDate(toIsoDateInput(now))
      return
    }
    if (preset === 'last_month') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const end = new Date(now.getFullYear(), now.getMonth(), 0)
      setFromDate(toIsoDateInput(start))
      setToDate(toIsoDateInput(end))
      return
    }
    if (preset === 'this_quarter') {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3
      setFromDate(toIsoDateInput(new Date(now.getFullYear(), quarterStartMonth, 1)))
      setToDate(toIsoDateInput(now))
      return
    }
    setFromDate(toIsoDateInput(new Date(now.getFullYear(), 0, 1)))
    setToDate(toIsoDateInput(now))
  }

  const buildExportRequest = (): { params: FinancialReportExportParams; baseName: string } => {
    if (activeTab === 'revenue') {
      return {
        params: {
          type: 'REVENUE',
          from: fromDate || undefined,
          to: toDate || undefined,
          groupBy: revenueGroupBy,
        },
        baseName: `bao-cao-doanh-thu-${revenueGroupBy.toLowerCase()}-${fromDate || 'all'}-${toDate || 'now'}`,
      }
    }
    if (activeTab === 'pnl') {
      return {
        params: {
          type: 'PNL',
          from: fromDate || undefined,
          to: toDate || undefined,
        },
        baseName: `bao-cao-ket-qua-hdkd-b02-dnn-${fromDate || 'all'}-${toDate || 'now'}`,
      }
    }
    if (activeTab === 'aging') {
      return {
        params: {
          type: agingType === 'AP' ? 'AP_AGING' : 'AR_AGING',
          asOfDate: asOfDate || undefined,
        },
        baseName: `bao-cao-tuoi-no-${agingType.toLowerCase()}-${asOfDate || getTodayIso()}`,
      }
    }
    return {
      params: {
        type: 'INVENTORY',
        warehouseCode: debouncedWarehouse || undefined,
        keyword: debouncedInventoryKeyword || undefined,
      },
      baseName: `bao-cao-dinh-gia-ton-kho-${getTodayIso()}`,
    }
  }

  const handleExport = async (format: 'excel' | 'pdf') => {
    if ((activeTab === 'revenue' || activeTab === 'pnl') && dateRangeInvalid) {
      toast.error('Ngày bắt đầu không được lớn hơn ngày kết thúc.')
      return
    }
    const { params, baseName } = buildExportRequest()
    try {
      const blob =
        format === 'excel'
          ? await triggerExportExcel(params).unwrap()
          : await triggerExportPdf(params).unwrap()
      const ext = format === 'excel' ? 'xlsx' : 'pdf'
      triggerBlobDownload(blob, `${baseName}.${ext}`)
      toast.success(`Đã xuất báo cáo ${format === 'excel' ? 'Excel (.xlsx)' : 'PDF (.pdf)'} thành công.`)
    } catch (err) {
      toast.error(normalizeApiError(err).message || 'Không thể xuất file báo cáo.')
    }
  }

  const handleRefreshActive = () => {
    if (activeTab === 'revenue') void revenueQuery.refetch()
    else if (activeTab === 'pnl') void pnlQuery.refetch()
    else if (activeTab === 'aging') void agingQuery.refetch()
    else void inventoryQuery.refetch()
  }

  const isRefreshingActive =
    (activeTab === 'revenue' && revenueQuery.isFetching) ||
    (activeTab === 'pnl' && pnlQuery.isFetching) ||
    (activeTab === 'aging' && agingQuery.isFetching) ||
    (activeTab === 'inventory' && inventoryQuery.isFetching)

  const exportBusy = exportExcelState.isFetching || exportPdfState.isFetching

  // Columns for Tab 1: Revenue
  const revenueColumns: ManagementTableColumn<RevenueDimensionRowResponse>[] = [
    {
      key: 'dimension',
      header: 'Phân nhóm',
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold text-aqs-ink">{row.dimensionLabel || row.dimensionKey}</span>
          {row.dimensionKey && row.dimensionKey !== row.dimensionLabel && (
            <span className="font-mono text-[11px] text-aqs-ink-faint">{row.dimensionKey}</span>
          )}
        </div>
      ),
    },
    {
      key: 'orderCount',
      header: 'Số đơn',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatNumber(row.orderCount, 0)}</span>,
    },
    {
      key: 'quantitySold',
      header: 'SL bán',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatNumber(row.quantitySold)}</span>,
    },
    {
      key: 'grossRevenue',
      header: 'Doanh thu gộp',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatVnd(num(row.grossRevenue))}</span>,
    },
    {
      key: 'discountAmount',
      header: 'Giảm trừ',
      align: 'right',
      cell: (row) => <span className="tabular-nums text-aqs-ink-faint">{formatVnd(num(row.discountAmount))}</span>,
    },
    {
      key: 'netRevenue',
      header: 'Doanh thu thuần',
      align: 'right',
      cell: (row) => <span className="font-semibold tabular-nums text-aqs-ink">{formatVnd(num(row.netRevenue))}</span>,
    },
    {
      key: 'cogs',
      header: 'Giá vốn (COGS)',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatVnd(num(row.cogs))}</span>,
    },
    {
      key: 'grossProfit',
      header: 'Lợi nhuận gộp',
      align: 'right',
      cell: (row) => {
        const profit = num(row.grossProfit)
        return (
          <span className={`font-semibold tabular-nums ${profit < 0 ? 'text-aqs-danger' : 'text-aqs-positive'}`}>
            {formatVnd(profit)}
          </span>
        )
      },
    },
    {
      key: 'grossMarginPercent',
      header: 'Biên LN gộp',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatPercent(row.grossMarginPercent)}</span>,
    },
    {
      key: 'revenueSharePercent',
      header: 'Tỷ trọng DT',
      align: 'right',
      cell: (row) => <CodeChip tone="neutral">{formatPercent(row.revenueSharePercent)}</CodeChip>,
    },
  ]

  // Columns for Tab 2: P&L (B02-DNN)
  const pnlColumns: ManagementTableColumn<PnlLineItemResponse>[] = [
    {
      key: 'lineName',
      header: 'Chỉ tiêu (Mẫu B02-DNN)',
      cellClassName: 'whitespace-normal',
      headerClassName: 'min-w-[260px]',
      cell: (row) => {
        const isSummary = PNL_SUMMARY_LINES.has(row.lineCode)
        return (
          <div className="flex flex-col gap-0.5">
            <span className={isSummary ? 'font-bold text-aqs-ink' : 'font-medium text-aqs-ink'}>
              {row.lineName}
            </span>
            {row.formulaNote && <span className="text-[11px] text-aqs-ink-faint">{row.formulaNote}</span>}
            {row.detailNote && <span className="text-[11px] text-aqs-ink-muted">{row.detailNote}</span>}
          </div>
        )
      },
    },
    {
      key: 'lineCode',
      header: 'Mã số',
      align: 'center',
      cell: (row) => (
        <CodeChip tone={PNL_SUMMARY_LINES.has(row.lineCode) ? 'accent' : 'neutral'}>{row.lineCode}</CodeChip>
      ),
    },
    {
      key: 'currentPeriodAmount',
      header: 'Kỳ này',
      align: 'right',
      cell: (row) => {
        const isSummary = PNL_SUMMARY_LINES.has(row.lineCode)
        const val = num(row.currentPeriodAmount)
        return (
          <span
            className={`tabular-nums ${isSummary ? 'font-bold text-aqs-ink' : 'font-semibold text-aqs-ink'} ${
              val < 0 ? 'text-aqs-danger' : ''
            }`}
          >
            {formatVnd(val)}
          </span>
        )
      },
    },
    {
      key: 'previousPeriodAmount',
      header: 'Kỳ trước',
      align: 'right',
      cell: (row) => <span className="tabular-nums text-aqs-ink-muted">{formatVnd(num(row.previousPeriodAmount))}</span>,
    },
    {
      key: 'changePercent',
      header: 'Tăng / Giảm %',
      align: 'right',
      cell: (row) => {
        const delta = num(row.changeAmount)
        const pct = row.changePercent
        const tone: StatusTone = delta > 0 ? 'positive' : delta < 0 ? 'danger' : 'neutral'
        return (
          <div className="flex flex-col items-end gap-0.5 tabular-nums">
            <StatusBadge tone={tone}>
              {delta > 0 ? '+' : ''}
              {formatPercent(pct)}
            </StatusBadge>
            <span className="text-[11px] text-aqs-ink-faint">
              {delta > 0 ? '+' : ''}
              {formatVnd(delta)}
            </span>
          </div>
        )
      },
    },
    {
      key: 'revenueSharePercent',
      header: 'Tỷ trọng / DT thuần %',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatPercent(row.revenueSharePercent)}</span>,
    },
    {
      key: 'drilldown',
      header: 'Chứng từ nguồn',
      align: 'right',
      cell: (row) =>
        row.drilldownAvailable ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<Eye />}
            onClick={() => setDrilldownLine(row)}
          >
            Drill-down
          </Button>
        ) : (
          <span className="text-xs text-aqs-ink-faint">Tổng hợp</span>
        ),
    },
  ]

  // Columns for Drill-down Modal
  const drilldownColumns: ManagementTableColumn<PnlDrilldownItemResponse>[] = [
    {
      key: 'documentType',
      header: 'Loại chứng từ',
      cell: (row) => {
        const meta = drilldownDocTypeMeta(row.documentType)
        return <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
      },
    },
    {
      key: 'documentCode',
      header: 'Mã chứng từ',
      cell: (row) => {
        if (row.documentType === 'SALES_ORDER' && row.documentId) {
          return (
            <Link
              to={`/app/orders/${row.documentId}`}
              className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-aqs-accent hover:text-aqs-accent-hover hover:underline"
            >
              {row.documentCode || row.documentId.slice(0, 8)}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>
          )
        }
        return <CodeChip tone="neutral">{row.documentCode || '—'}</CodeChip>
      },
    },
    {
      key: 'documentDate',
      header: 'Ngày chứng từ',
      cell: (row) => <span className="tabular-nums">{formatVnDate(row.documentDate)}</span>,
    },
    {
      key: 'partnerName',
      header: 'Đối tác',
      cell: (row) => <span className="font-medium text-aqs-ink">{row.partnerName || '—'}</span>,
    },
    {
      key: 'categoryOrChannel',
      header: 'Kênh / Phân loại',
      cell: (row) => <span className="text-xs text-aqs-ink-muted">{row.categoryOrChannel || '—'}</span>,
    },
    {
      key: 'amount',
      header: 'Số tiền',
      align: 'right',
      cell: (row) => <span className="font-semibold tabular-nums text-aqs-ink">{formatVnd(num(row.amount))}</span>,
    },
    {
      key: 'description',
      header: 'Diễn giải',
      cell: (row) => (
        <span className="block max-w-[260px] truncate text-xs text-aqs-ink-muted" title={row.description || ''}>
          {row.description || '—'}
        </span>
      ),
    },
  ]

  // Columns for Tab 3: Debt Aging
  const agingColumns: ManagementTableColumn<DebtAgingPartnerRowResponse>[] = [
    {
      key: 'partner',
      header: agingType === 'AR' ? 'Khách hàng' : 'Nhà cung cấp',
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          {agingType === 'AR' ? (
            <Link
              to={`/app/customer-debts/${row.partnerId}`}
              className="inline-flex items-center gap-1 font-semibold text-aqs-accent hover:text-aqs-accent-hover hover:underline"
            >
              {row.partnerName}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>
          ) : (
            <span className="font-semibold text-aqs-ink">{row.partnerName}</span>
          )}
          <div className="flex items-center gap-2 text-[11px] text-aqs-ink-faint">
            {row.partnerCode && <span className="font-mono">{row.partnerCode}</span>}
            {row.phone && <span>{row.phone}</span>}
          </div>
        </div>
      ),
    },
    {
      key: 'openInvoiceCount',
      header: 'HĐ mở',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatNumber(row.openInvoiceCount, 0)}</span>,
    },
    {
      key: 'earliestDueDate',
      header: 'Hạn sớm nhất',
      cell: (row) => <span className="tabular-nums">{formatVnDate(row.earliestDueDate)}</span>,
    },
    {
      key: 'maxOverdueDays',
      header: 'Quá hạn tối đa',
      align: 'center',
      cell: (row) => (
        <StatusBadge tone={agingOverdueTone(num(row.maxOverdueDays))}>
          {num(row.maxOverdueDays) > 0 ? `${num(row.maxOverdueDays)} ngày` : 'Trong hạn'}
        </StatusBadge>
      ),
    },
    {
      key: 'currentAmount',
      header: 'Trong hạn',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatVnd(num(row.currentAmount))}</span>,
    },
    {
      key: 'overdue1To30',
      header: '1–30 ngày',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatVnd(num(row.overdue1To30))}</span>,
    },
    {
      key: 'overdue31To60',
      header: '31–60 ngày',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatVnd(num(row.overdue31To60))}</span>,
    },
    {
      key: 'overdue61To90',
      header: '61–90 ngày',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatVnd(num(row.overdue61To90))}</span>,
    },
    {
      key: 'overdueOver90',
      header: '> 90 ngày',
      align: 'right',
      cell: (row) => (
        <span className={`tabular-nums ${num(row.overdueOver90) > 0 ? 'font-semibold text-aqs-danger' : ''}`}>
          {formatVnd(num(row.overdueOver90))}
        </span>
      ),
    },
    {
      key: 'totalRemaining',
      header: 'Tổng còn lại',
      align: 'right',
      cell: (row) => <span className="font-bold tabular-nums text-aqs-ink">{formatVnd(num(row.totalRemaining))}</span>,
    },
  ]

  // Columns for Tab 4: Inventory Valuation
  const inventoryColumns: ManagementTableColumn<InventoryValuationRowResponse>[] = [
    {
      key: 'sku',
      header: 'Sản phẩm / SKU',
      cell: (row) => (
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <CodeChip>{row.sku}</CodeChip>
            {row.unit && <span className="text-[11px] text-aqs-ink-faint">({row.unit})</span>}
          </div>
          <span className="font-semibold text-aqs-ink">{row.productName}</span>
          {row.variantName && <span className="text-xs text-aqs-ink-muted">{row.variantName}</span>}
        </div>
      ),
    },
    {
      key: 'categoryBrand',
      header: 'Danh mục & Thương hiệu',
      cell: (row) => (
        <div className="flex flex-col gap-0.5 text-xs">
          <span className="text-aqs-ink">{row.categoryName || '—'}</span>
          <span className="text-aqs-ink-faint">{row.brandName || '—'}</span>
        </div>
      ),
    },
    {
      key: 'warehouseCode',
      header: 'Kho',
      cell: (row) => <CodeChip tone="neutral">{row.warehouseCode || 'MAIN'}</CodeChip>,
    },
    {
      key: 'onHandQty',
      header: 'Tồn thực tế',
      align: 'right',
      cell: (row) => <span className="font-semibold tabular-nums text-aqs-ink">{formatNumber(row.onHandQty)}</span>,
    },
    {
      key: 'reservedQty',
      header: 'Đang giữ chỗ',
      align: 'right',
      cell: (row) => <span className="tabular-nums text-aqs-ink-muted">{formatNumber(row.reservedQty)}</span>,
    },
    {
      key: 'availableQty',
      header: 'Khả dụng',
      align: 'right',
      cell: (row) => <span className="tabular-nums text-aqs-positive">{formatNumber(row.availableQty)}</span>,
    },
    {
      key: 'unitCost',
      header: 'Giá vốn đơn vị',
      align: 'right',
      cell: (row) => <span className="tabular-nums">{formatVnd(num(row.unitCost))}</span>,
    },
    {
      key: 'totalStockValue',
      header: 'Giá trị tồn kho',
      align: 'right',
      cell: (row) => (
        <span className="font-bold tabular-nums text-aqs-ink">{formatVnd(num(row.totalStockValue))}</span>
      ),
    },
    {
      key: 'valueSharePercent',
      header: 'Tỷ trọng GT',
      align: 'right',
      cell: (row) => {
        const share = Math.min(100, Math.max(0, num(row.valueSharePercent)))
        return (
          <div className="flex items-center justify-end gap-2">
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-aqs-surface-subtle" aria-hidden="true">
              <div className="h-full rounded-full bg-aqs-accent" style={{ width: `${share}%` }} />
            </div>
            <span className="w-12 text-right text-xs tabular-nums">{formatPercent(row.valueSharePercent)}</span>
          </div>
        )
      },
    },
  ]

  if (!canView) {
    return (
      <ManagementPageShell>
        <Notice tone="danger">
          Bạn không có quyền truy cập Báo cáo Tài chính & Quản trị (chỉ dành cho Kế toán và Chủ cửa hàng).
        </Notice>
      </ManagementPageShell>
    )
  }

  const revenueData = revenueQuery.data
  const revenueRows = revenueData?.rows ?? []
  const pnlData = pnlQuery.data
  const pnlLines = pnlData?.lines ?? []
  const agingData = agingQuery.data
  const agingRows = agingData?.rows ?? []
  const inventoryData = inventoryQuery.data
  const inventoryRows = inventoryData?.rows ?? []

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title="Báo cáo Tài chính & Quản trị"
        description="Phân tích doanh thu đa chiều, Báo cáo Kết quả hoạt động kinh doanh (Mẫu B02-DNN), Tuổi nợ AR/AP và Định giá tồn kho theo thời gian thực."
        breadcrumb="Báo cáo tài chính"
        group="Tài chính & Công nợ"
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              icon={<RefreshCw />}
              disabled={isRefreshingActive}
              onClick={handleRefreshActive}
            >
              Làm mới
            </Button>
            <Button
              type="button"
              variant="secondary"
              icon={<FileSpreadsheet />}
              loading={exportExcelState.isFetching}
              disabled={exportBusy || ((activeTab === 'revenue' || activeTab === 'pnl') && dateRangeInvalid)}
              onClick={() => void handleExport('excel')}
            >
              Xuất Excel (.xlsx)
            </Button>
            <Button
              type="button"
              variant="primary"
              icon={<Download />}
              loading={exportPdfState.isFetching}
              disabled={exportBusy || ((activeTab === 'revenue' || activeTab === 'pnl') && dateRangeInvalid)}
              onClick={() => void handleExport('pdf')}
            >
              Xuất PDF (.pdf)
            </Button>
          </>
        }
      />

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Danh mục báo cáo tài chính"
        className="flex flex-wrap gap-1 rounded-card border border-aqs-border bg-aqs-surface p-1.5"
      >
        {(
          [
            { id: 'revenue', label: 'Báo cáo Doanh thu đa chiều', icon: <BarChart3 className="h-4 w-4" /> },
            { id: 'pnl', label: 'Kết quả HĐKD (Mẫu B02-DNN)', icon: <FileText className="h-4 w-4" /> },
            { id: 'aging', label: 'Báo cáo Tuổi nợ (AR / AP)', icon: <Scale className="h-4 w-4" /> },
            { id: 'inventory', label: 'Định giá Tồn kho', icon: <Package className="h-4 w-4" /> },
          ] as const
        ).map((tab) => {
          const selected = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-control px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-focus sm:text-[13px] ${
                selected
                  ? 'bg-aqs-accent text-white shadow-xs'
                  : 'text-aqs-ink-muted hover:bg-aqs-surface-subtle hover:text-aqs-ink'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Filters by Active Tab */}
      {(activeTab === 'revenue' || activeTab === 'pnl') && (
        <ManagementFilterCard
          headingId={filterHeadingId}
          title="Tham số kỳ báo cáo"
          description="Chọn khoảng thời gian phát sinh đơn hàng (PROCESSING / COMPLETED) và chứng từ hạch toán."
          hasActiveFilters={
            fromDate !== getDefaultMonthStart() ||
            toDate !== getTodayIso() ||
            (activeTab === 'revenue' && revenueGroupBy !== 'DAY')
          }
          onReset={() => {
            setFromDate(getDefaultMonthStart())
            setToDate(getTodayIso())
            setRevenueGroupBy('DAY')
          }}
        >
          <div className="space-y-3">
            <ManagementFilterBar>
              <div className="min-w-[160px]">
                <label htmlFor="report-from-date" className="mb-1.5 block text-xs font-semibold leading-none text-aqs-ink-muted">
                  Từ ngày
                </label>
                <input
                  id="report-from-date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className={filterControlClass}
                />
              </div>
              <div className="min-w-[160px]">
                <label htmlFor="report-to-date" className="mb-1.5 block text-xs font-semibold leading-none text-aqs-ink-muted">
                  Đến ngày
                </label>
                <input
                  id="report-to-date"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className={filterControlClass}
                />
              </div>
              {activeTab === 'revenue' && (
                <ManagementSelect
                  id="report-revenue-groupby"
                  label="Nhóm dữ liệu theo"
                  value={revenueGroupBy}
                  onChange={(val) => setRevenueGroupBy(val as RevenueGroupBy)}
                  className="min-w-[210px]"
                >
                  {REVENUE_GROUP_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </ManagementSelect>
              )}
              <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
                <CalendarRange className="h-4 w-4 text-aqs-ink-faint" aria-hidden="true" />
                {(
                  [
                    { id: 'this_month', label: 'Tháng này' },
                    { id: 'last_month', label: 'Tháng trước' },
                    { id: 'this_quarter', label: 'Quý này' },
                    { id: 'this_year', label: 'Năm nay' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyDatePreset(preset.id)}
                    className="cursor-pointer rounded-chip border border-aqs-border bg-aqs-surface-subtle px-2.5 py-1.5 text-xs font-medium text-aqs-ink-muted transition-colors hover:border-aqs-accent-border hover:bg-aqs-accent-soft hover:text-aqs-accent-hover"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </ManagementFilterBar>
            {dateRangeInvalid && (
              <Notice tone="danger" role="alert">
                Ngày bắt đầu ({formatVnDate(fromDate)}) không được lớn hơn ngày kết thúc ({formatVnDate(toDate)}).
              </Notice>
            )}
          </div>
        </ManagementFilterCard>
      )}

      {activeTab === 'aging' && (
        <ManagementFilterCard
          headingId={filterHeadingId}
          title="Tham số Phân tích Tuổi nợ"
          description="Chọn loại công nợ (Phải thu Khách hàng AR hoặc Phải trả Nhà cung cấp AP) và ngày chốt số dư."
          hasActiveFilters={agingType !== 'AR' || asOfDate !== getTodayIso()}
          onReset={() => {
            setAgingType('AR')
            setAsOfDate(getTodayIso())
          }}
        >
          <ManagementFilterBar>
            <div className="min-w-[280px]">
              <span className="mb-1.5 block text-xs font-semibold leading-none text-aqs-ink-muted">
                Loại công nợ
              </span>
              <div className="inline-flex rounded-control border border-aqs-border bg-aqs-surface-subtle p-1">
                <button
                  type="button"
                  aria-pressed={agingType === 'AR'}
                  onClick={() => setAgingType('AR')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-semibold transition-colors ${
                    agingType === 'AR'
                      ? 'bg-aqs-accent text-white'
                      : 'text-aqs-ink-muted hover:text-aqs-ink'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Phải thu khách hàng (AR)
                </button>
                <button
                  type="button"
                  aria-pressed={agingType === 'AP'}
                  onClick={() => setAgingType('AP')}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-semibold transition-colors ${
                    agingType === 'AP'
                      ? 'bg-aqs-accent text-white'
                      : 'text-aqs-ink-muted hover:text-aqs-ink'
                  }`}
                >
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Phải trả Nhà cung cấp (AP)
                </button>
              </div>
            </div>
            <div className="min-w-[180px]">
              <label htmlFor="report-aging-asof" className="mb-1.5 block text-xs font-semibold leading-none text-aqs-ink-muted">
                Tính đến ngày (As-of Date)
              </label>
              <input
                id="report-aging-asof"
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className={filterControlClass}
              />
            </div>
          </ManagementFilterBar>
        </ManagementFilterCard>
      )}

      {activeTab === 'inventory' && (
        <ManagementFilterCard
          headingId={filterHeadingId}
          title="Lọc Định giá Tồn kho"
          description="Tính tổng giá trị tồn kho theo công thức Số lượng tồn thực tế (onHandQty) × Giá vốn bình quân (costPrice)."
          hasActiveFilters={Boolean(warehouseCodeInput.trim() || inventoryKeywordInput.trim())}
          onReset={() => {
            setWarehouseCodeInput('')
            setInventoryKeywordInput('')
            setDebouncedWarehouse('')
            setDebouncedInventoryKeyword('')
          }}
        >
          <ManagementFilterBar>
            <div className="min-w-[190px]">
              <label htmlFor="report-inv-warehouse" className="mb-1.5 block text-xs font-semibold leading-none text-aqs-ink-muted">
                Mã kho (tùy chọn)
              </label>
              <input
                id="report-inv-warehouse"
                type="text"
                value={warehouseCodeInput}
                onChange={(e) => setWarehouseCodeInput(e.target.value)}
                placeholder="VD: MAIN (để trống = tất cả)"
                className={filterControlClass}
              />
            </div>
            <ManagementSearch
              id="report-inv-keyword"
              label="Tìm kiếm SKU / Sản phẩm / Danh mục / Thương hiệu"
              value={inventoryKeywordInput}
              onChange={setInventoryKeywordInput}
              placeholder="Nhập mã SKU, tên sản phẩm, danh mục, thương hiệu..."
            />
          </ManagementFilterBar>
        </ManagementFilterCard>
      )}

      {/* TAB 1: REVENUE REPORT */}
      {activeTab === 'revenue' && !dateRangeInvalid && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <KpiMetricCard
              label="Tổng đơn hàng"
              value={revenueData ? formatNumber(revenueData.totalOrders, 0) : '—'}
              subValue={
                revenueData ? `${formatVnDate(revenueData.fromDate)} – ${formatVnDate(revenueData.toDate)}` : undefined
              }
              tone="accent"
              loading={revenueQuery.isLoading}
            />
            <KpiMetricCard
              label="Doanh thu gộp"
              value={revenueData ? formatVnd(num(revenueData.grossRevenue)) : '—'}
              tone="neutral"
              loading={revenueQuery.isLoading}
            />
            <KpiMetricCard
              label="Giảm trừ / Chiết khấu"
              value={revenueData ? formatVnd(num(revenueData.discountAmount)) : '—'}
              tone="warning"
              loading={revenueQuery.isLoading}
            />
            <KpiMetricCard
              label="Doanh thu thuần"
              value={revenueData ? formatVnd(num(revenueData.netRevenue)) : '—'}
              tone="accent"
              loading={revenueQuery.isLoading}
            />
            <KpiMetricCard
              label="Giá vốn hàng bán"
              value={revenueData ? formatVnd(num(revenueData.cogs)) : '—'}
              tone="neutral"
              loading={revenueQuery.isLoading}
            />
            <KpiMetricCard
              label="Lợi nhuận gộp"
              value={revenueData ? formatVnd(num(revenueData.grossProfit)) : '—'}
              subValue={revenueData ? `Biên lãi gộp: ${formatPercent(revenueData.grossMarginPercent)}` : undefined}
              tone={revenueData && num(revenueData.grossProfit) < 0 ? 'danger' : 'positive'}
              loading={revenueQuery.isLoading}
            />
          </div>

          {revenueRows.length > 0 && (
            <ManagementPanel
              headingId={`${revenueTableId}-chart`}
              title="Phân bổ tỷ trọng Doanh thu thuần"
              description={`Hiển thị top ${Math.min(revenueRows.length, 10)} nhóm theo ${
                REVENUE_GROUP_OPTIONS.find((o) => o.value === revenueGroupBy)?.label.toLowerCase() ?? revenueGroupBy
              }.`}
              refreshing={revenueQuery.isFetching && !revenueQuery.isLoading}
            >
              <div className="space-y-3 p-5">
                {revenueRows.slice(0, 10).map((row) => {
                  const share = Math.min(100, Math.max(0, num(row.revenueSharePercent)))
                  return (
                    <div key={row.dimensionKey} className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-aqs-ink">{row.dimensionLabel || row.dimensionKey}</span>
                        <span className="tabular-nums text-aqs-ink-muted">
                          <strong className="text-aqs-ink">{formatVnd(num(row.netRevenue))}</strong> ·{' '}
                          {formatPercent(row.revenueSharePercent)} · Biên LN {formatPercent(row.grossMarginPercent)}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-aqs-surface-subtle">
                        <div
                          className="h-full rounded-full bg-aqs-accent transition-all duration-300"
                          style={{ width: `${share}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </ManagementPanel>
          )}

          <ManagementPanel
            headingId={revenueTableId}
            title="Bảng chi tiết Doanh thu đa chiều"
            description="Tổng hợp doanh thu gộp, giảm trừ, doanh thu thuần, giá vốn và lợi nhuận gộp theo chiều phân tích đã chọn."
            refreshing={revenueQuery.isFetching && !revenueQuery.isLoading}
            busy={revenueQuery.isLoading}
          >
            {revenueQuery.isLoading ? (
              <ManagementTableSkeleton columns={8} rows={6} />
            ) : revenueQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  sectionLabel="Báo cáo Doanh thu"
                  title="Không thể tải báo cáo doanh thu"
                  message={normalizeApiError(revenueQuery.error).message}
                  onRetry={() => void revenueQuery.refetch()}
                />
              </div>
            ) : revenueRows.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="Chưa có dữ liệu doanh thu trong kỳ"
                  description="Không có đơn hàng PROCESSING hoặc COMPLETED phát sinh trong khoảng thời gian đã chọn."
                  hasFilters
                  onResetFilters={() => {
                    setFromDate(getDefaultMonthStart())
                    setToDate(getTodayIso())
                    setRevenueGroupBy('DAY')
                  }}
                />
              </div>
            ) : (
              <ManagementTable
                columns={revenueColumns}
                rows={revenueRows}
                rowKey={(row) => row.dimensionKey}
                labelledBy={revenueTableId}
                emptyMessage="Không có dữ liệu doanh thu."
              />
            )}
          </ManagementPanel>
        </>
      )}

      {/* TAB 2: P&L REPORT (MẪU B02-DNN) */}
      {activeTab === 'pnl' && !dateRangeInvalid && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-aqs-border bg-aqs-surface px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="accent">
                Mẫu số {pnlData?.formCode || 'B02-DNN'} — Thông tư 99/2025/TT-BTC & 133/2016/TT-BTC
              </StatusBadge>
              {pnlData && (
                <span className="text-xs text-aqs-ink-muted">
                  Kỳ báo cáo: <strong className="text-aqs-ink">{formatVnDate(pnlData.fromDate)}</strong> –{' '}
                  <strong className="text-aqs-ink">{formatVnDate(pnlData.toDate)}</strong> · So sánh kỳ trước:{' '}
                  <span>
                    {formatVnDate(pnlData.previousFromDate)} – {formatVnDate(pnlData.previousToDate)}
                  </span>
                </span>
              )}
            </div>
            {pnlData && (
              <CodeChip tone="neutral">Biên LN trước thuế: {formatPercent(pnlData.netProfitMarginPercent)}</CodeChip>
            )}
          </div>

          {pnlData?.taxNote && (
            <Notice tone="warning" title="Ghi chú tuân thủ kế toán (Thuế TNDN)">
              {pnlData.taxNote}
            </Notice>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiMetricCard
              label="Doanh thu thuần (Mã 10)"
              value={pnlData ? formatVnd(num(pnlData.netRevenue)) : '—'}
              tone="accent"
              loading={pnlQuery.isLoading}
            />
            <KpiMetricCard
              label="Lợi nhuận gộp (Mã 20)"
              value={pnlData ? formatVnd(num(pnlData.grossProfit)) : '—'}
              tone="positive"
              loading={pnlQuery.isLoading}
            />
            <KpiMetricCard
              label="Chi phí QLDN / Bán hàng (Mã 24)"
              value={pnlData ? formatVnd(num(pnlData.operatingExpenses)) : '—'}
              tone="warning"
              loading={pnlQuery.isLoading}
            />
            <KpiMetricCard
              label="Lợi nhuận kế toán trước thuế (Mã 50)"
              value={pnlData ? formatVnd(num(pnlData.profitBeforeTax)) : '—'}
              subValue={pnlData ? `Biên LN: ${formatPercent(pnlData.netProfitMarginPercent)}` : undefined}
              tone={pnlData && num(pnlData.profitBeforeTax) < 0 ? 'danger' : 'positive'}
              loading={pnlQuery.isLoading}
            />
          </div>

          <ManagementPanel
            headingId={pnlTableId}
            title={pnlData?.reportTitle || 'BÁO CÁO KẾT QUẢ HOẠT ĐỘNG KINH DOANH (MẪU B02-DNN)'}
            description="Nhấn nút Drill-down tại các dòng chỉ tiêu 01, 02, 11, 21, 24 để tra cứu danh sách chứng từ nguồn cấu thành số liệu."
            refreshing={pnlQuery.isFetching && !pnlQuery.isLoading}
            busy={pnlQuery.isLoading}
          >
            {pnlQuery.isLoading ? (
              <ManagementTableSkeleton columns={7} rows={9} />
            ) : pnlQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  sectionLabel="Báo cáo P&L (B02-DNN)"
                  title="Không thể tải Báo cáo Kết quả hoạt động kinh doanh"
                  message={normalizeApiError(pnlQuery.error).message}
                  onRetry={() => void pnlQuery.refetch()}
                />
              </div>
            ) : pnlLines.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="Chưa có dữ liệu báo cáo P&L"
                  description="Không phát sinh số liệu trong kỳ báo cáo đã chọn."
                />
              </div>
            ) : (
              <ManagementTable
                columns={pnlColumns}
                rows={pnlLines}
                rowKey={(row) => row.lineCode}
                labelledBy={pnlTableId}
                emptyMessage="Không có chỉ tiêu nào."
              />
            )}
          </ManagementPanel>
        </>
      )}

      {/* TAB 3: DEBT AGING REPORT (AR / AP) */}
      {activeTab === 'aging' && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <KpiMetricCard
              label="Trong hạn"
              value={agingData ? formatVnd(num(agingData.totalCurrentAmount)) : '—'}
              tone="positive"
              loading={agingQuery.isLoading}
            />
            <KpiMetricCard
              label="Quá hạn 1–30 ngày"
              value={agingData ? formatVnd(num(agingData.totalOverdue1To30)) : '—'}
              tone="warning"
              loading={agingQuery.isLoading}
            />
            <KpiMetricCard
              label="Quá hạn 31–60 ngày"
              value={agingData ? formatVnd(num(agingData.totalOverdue31To60)) : '—'}
              tone="warning"
              loading={agingQuery.isLoading}
            />
            <KpiMetricCard
              label="Quá hạn 61–90 ngày"
              value={agingData ? formatVnd(num(agingData.totalOverdue61To90)) : '—'}
              tone="danger"
              loading={agingQuery.isLoading}
            />
            <KpiMetricCard
              label="Quá hạn > 90 ngày"
              value={agingData ? formatVnd(num(agingData.totalOverdueOver90)) : '—'}
              tone="danger"
              loading={agingQuery.isLoading}
            />
            <KpiMetricCard
              label={agingType === 'AR' ? 'Tổng phải thu (AR)' : 'Tổng phải trả (AP)'}
              value={agingData ? formatVnd(num(agingData.grandTotalRemaining)) : '—'}
              subValue={
                agingData
                  ? `${agingData.totalPartners} đối tác · ${agingData.totalOpenInvoices} HĐ mở`
                  : undefined
              }
              tone="accent"
              loading={agingQuery.isLoading}
            />
          </div>

          <ManagementPanel
            headingId={agingTableId}
            title={
              agingType === 'AR'
                ? 'Chi tiết Tuổi nợ Phải thu Khách hàng (AR)'
                : 'Chi tiết Tuổi nợ Phải trả Nhà cung cấp (AP)'
            }
            description={`Số liệu công nợ còn lại phân theo 5 nhóm tuổi nợ tính đến ngày ${formatVnDate(
              agingData?.asOfDate || asOfDate,
            )}.`}
            refreshing={agingQuery.isFetching && !agingQuery.isLoading}
            busy={agingQuery.isLoading}
          >
            {agingQuery.isLoading ? (
              <ManagementTableSkeleton columns={8} rows={6} />
            ) : agingQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  sectionLabel="Báo cáo Tuổi nợ"
                  title="Không thể tải báo cáo tuổi nợ"
                  message={normalizeApiError(agingQuery.error).message}
                  onRetry={() => void agingQuery.refetch()}
                />
              </div>
            ) : agingRows.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="Không có dư nợ mở tại ngày chốt"
                  description={
                    agingType === 'AR'
                      ? 'Hiện tại không có hóa đơn khách hàng nào còn số dư phải thu.'
                      : 'Hiện tại không có hóa đơn nhà cung cấp nào còn số dư phải trả.'
                  }
                />
              </div>
            ) : (
              <ManagementTable
                columns={agingColumns}
                rows={agingRows}
                rowKey={(row) => row.partnerId}
                labelledBy={agingTableId}
                emptyMessage="Không có dữ liệu tuổi nợ."
              />
            )}
          </ManagementPanel>
        </>
      )}

      {/* TAB 4: INVENTORY VALUATION */}
      {activeTab === 'inventory' && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiMetricCard
              label="Tổng số dòng SKU"
              value={inventoryData ? formatNumber(inventoryData.totalSkuRows, 0) : '—'}
              subValue={inventoryData ? `Chốt ngày ${formatVnDate(inventoryData.asOfDate)}` : undefined}
              tone="accent"
              loading={inventoryQuery.isLoading}
            />
            <KpiMetricCard
              label="Tổng SL tồn thực tế"
              value={inventoryData ? formatNumber(inventoryData.totalOnHandQty) : '—'}
              tone="neutral"
              loading={inventoryQuery.isLoading}
            />
            <KpiMetricCard
              label="Giữ chỗ / Khả dụng"
              value={
                inventoryData
                  ? `${formatNumber(inventoryData.totalReservedQty)} / ${formatNumber(inventoryData.totalAvailableQty)}`
                  : '—'
              }
              tone="warning"
              loading={inventoryQuery.isLoading}
            />
            <KpiMetricCard
              label="Tổng giá trị tồn kho"
              value={inventoryData ? formatVnd(num(inventoryData.totalInventoryValue)) : '—'}
              subValue="Công thức: onHandQty × costPrice"
              tone="positive"
              loading={inventoryQuery.isLoading}
            />
          </div>

          <ManagementPanel
            headingId={inventoryTableId}
            title="Bảng Định giá Tồn kho theo SKU"
            description="Sắp xếp theo giá trị tồn kho giảm dần, hỗ trợ kiểm soát tỷ trọng vốn nằm trong kho."
            refreshing={inventoryQuery.isFetching && !inventoryQuery.isLoading}
            busy={inventoryQuery.isLoading}
            headerActions={
              inventoryData && (
                <span className="inline-flex items-center gap-1.5 text-xs text-aqs-ink-faint">
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  {inventoryData.totalSkuRows} SKU
                </span>
              )
            }
          >
            {inventoryQuery.isLoading ? (
              <ManagementTableSkeleton columns={8} rows={6} />
            ) : inventoryQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  sectionLabel="Định giá Tồn kho"
                  title="Không thể tải báo cáo định giá tồn kho"
                  message={normalizeApiError(inventoryQuery.error).message}
                  onRetry={() => void inventoryQuery.refetch()}
                />
              </div>
            ) : inventoryRows.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="Không tìm thấy SKU tồn kho phù hợp"
                  description="Thử xóa hoặc thay đổi mã kho / từ khóa tìm kiếm để xem toàn bộ tồn kho."
                  hasFilters={Boolean(debouncedWarehouse || debouncedInventoryKeyword)}
                  onResetFilters={
                    debouncedWarehouse || debouncedInventoryKeyword
                      ? () => {
                          setWarehouseCodeInput('')
                          setInventoryKeywordInput('')
                          setDebouncedWarehouse('')
                          setDebouncedInventoryKeyword('')
                        }
                      : undefined
                  }
                />
              </div>
            ) : (
              <ManagementTable
                columns={inventoryColumns}
                rows={inventoryRows}
                rowKey={(row) => `${row.variantId}-${row.warehouseCode || 'MAIN'}`}
                labelledBy={inventoryTableId}
                emptyMessage="Không có dữ liệu tồn kho."
              />
            )}
          </ManagementPanel>
        </>
      )}

      {/* P&L DRILL-DOWN MODAL */}
      {drilldownLine && (
        <ManagementDialog
          title={`Chứng từ nguồn — Mã ${drilldownLine.lineCode}: ${drilldownLine.lineName}`}
          size="wide"
          onClose={() => setDrilldownLine(null)}
        >
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-aqs-border bg-aqs-surface-subtle px-3.5 py-2.5 text-xs text-aqs-ink-muted">
              <span>
                Kỳ báo cáo:{' '}
                <strong className="text-aqs-ink">
                  {formatVnDate(fromDate)} – {formatVnDate(toDate)}
                </strong>
              </span>
              <span>
                Giá trị chỉ tiêu:{' '}
                <strong className="tabular-nums text-aqs-ink">
                  {formatVnd(num(drilldownLine.currentPeriodAmount))}
                </strong>
              </span>
            </div>

            {drilldownQuery.isLoading ? (
              <ManagementTableSkeleton columns={6} rows={5} />
            ) : drilldownQuery.isError ? (
              <ErrorState
                sectionLabel="Drill-down P&L"
                title="Không thể tải chi tiết chứng từ nguồn"
                message={normalizeApiError(drilldownQuery.error).message}
                onRetry={() => void drilldownQuery.refetch()}
                compact
              />
            ) : (drilldownQuery.data ?? []).length === 0 ? (
              <EmptyState
                title="Không có chứng từ phát sinh"
                description="Không có đơn hàng, phiếu chi hoặc chiết khấu NCC nào cấu thành chỉ tiêu này trong kỳ."
              />
            ) : (
              <ManagementTable
                columns={drilldownColumns}
                rows={drilldownQuery.data ?? []}
                rowKey={(row) =>
                  `${row.documentType}-${row.documentId ?? ''}-${row.documentCode ?? ''}-${row.documentDate ?? ''}-${row.amount}`
                }
                labelledBy={drilldownTableId}
                emptyMessage="Không có chứng từ nguồn."
                compact
              />
            )}

            <div className="flex justify-end border-t border-aqs-border pt-4">
              <Button type="button" variant="primary" onClick={() => setDrilldownLine(null)}>
                Đóng
              </Button>
            </div>
          </div>
        </ManagementDialog>
      )}
    </ManagementPageShell>
  )
}
