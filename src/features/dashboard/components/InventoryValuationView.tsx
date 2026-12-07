import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  Boxes,
  Clock,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { normalizeApiError } from '../../../shared/api/apiError.ts'
import { formatVnd } from '../../../shared/lib/money.ts'
import { CodeChip, Notice, StatusBadge, type StatusTone } from '../../../shared/ui/Badge.tsx'
import { Button } from '../../../shared/ui/Button.tsx'
import { ErrorState, OPERATIONAL_TOAST_CLASS } from '../../../shared/ui/FeedbackStates.tsx'
import {
  ManagementFilterCard,
  ManagementFilterChip,
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
  ManagementSearch,
  ManagementSelect,
} from '../../../shared/ui/ManagementPage.tsx'
import {
  ManagementPagination,
  ManagementTable,
  type ManagementTableColumn,
} from '../../../shared/ui/ManagementTable.tsx'
import {
  useExportInventoryValuationReportMutation,
  useGetInventoryValuationReportQuery,
} from '../api/dashboardApi.ts'
import {
  formatDateTime,
  formatMoneyShort,
  formatSharePercent,
  triggerBlobDownload,
} from '../lib/dashboardFormat.ts'
import type {
  BrandValuationItem,
  CategoryValuationItem,
  InventoryCostBasis,
  InventoryReportStockStatus,
  InventoryValuationItem,
  InventoryValuationReport,
  InventoryValuationSortBy,
  ReportExportFormat,
  WarehouseValuationItem,
} from '../types/dashboard.types.ts'

const COST_BASIS_LABELS: Record<InventoryCostBasis, string> = {
  CATALOG_COST: 'Giá vốn danh mục',
  WEIGHTED_RECEIPT_COST: 'Bình quân phiếu nhập (GRN)',
}

const STOCK_STATUS_BADGE: Record<InventoryReportStockStatus, { tone: StatusTone; label: string }> = {
  IN_STOCK: { tone: 'positive', label: 'Còn hàng' },
  LOW_STOCK: { tone: 'warning', label: 'Tồn thấp' },
  OUT_OF_STOCK: { tone: 'danger', label: 'Hết hàng' },
}

type BreakdownTab = 'category' | 'brand' | 'warehouse'

const segmentClass = (active: boolean) =>
  `h-9 cursor-pointer px-3 text-[13px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-aqs-focus ${
    active ? 'bg-aqs-accent-soft font-semibold text-aqs-accent-ink' : 'text-aqs-ink-muted hover:bg-aqs-surface-hover hover:text-aqs-ink'
  }`

/** Màn hình Báo cáo Định giá Tồn kho (FE-11 — SHOP_OWNER & ACCOUNTANT). */
export function InventoryValuationView() {
  const [costBasis, setCostBasis] = useState<InventoryCostBasis>('CATALOG_COST')
  const [warehouseCode, setWarehouseCode] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [brandId, setBrandId] = useState('')
  const [stockStatus, setStockStatus] = useState<InventoryReportStockStatus | ''>('')
  const [slowMovingDays, setSlowMovingDays] = useState<number>(90)
  const [onlyInStock, setOnlyInStock] = useState<boolean>(true)
  const [keywordInput, setKeywordInput] = useState('')
  const [keyword, setKeyword] = useState('')
  const [sortBy, setSortBy] = useState<InventoryValuationSortBy>('onHandCostValue')
  const [direction, setDirection] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(0)
  const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>('category')
  const [exportingFormat, setExportingFormat] = useState<ReportExportFormat | null>(null)

  // Lưu snapshot tùy chọn kho/danh mục/thương hiệu từ response không lọc để tránh 403 với ACCOUNTANT
  const [lastSyncedData, setLastSyncedData] = useState<InventoryValuationReport | undefined>(undefined)
  const [warehouseOptions, setWarehouseOptions] = useState<WarehouseValuationItem[]>([])
  const [categoryOptions, setCategoryOptions] = useState<CategoryValuationItem[]>([])
  const [brandOptions, setBrandOptions] = useState<BrandValuationItem[]>([])

  useEffect(() => {
    const timer = setTimeout(() => {
      setKeyword(keywordInput.trim())
      setPage(0)
    }, 300)
    return () => clearTimeout(timer)
  }, [keywordInput])

  const effectiveOnlyInStock = stockStatus === 'OUT_OF_STOCK' ? false : onlyInStock

  const queryParams = useMemo(
    () => ({
      warehouseCode: warehouseCode || undefined,
      categoryId: categoryId || undefined,
      brandId: brandId || undefined,
      stockStatus: stockStatus || undefined,
      costBasis,
      slowMovingDays,
      onlyInStock: effectiveOnlyInStock,
      keyword: keyword || undefined,
      sortBy,
      direction,
      page,
      size: 20,
    }),
    [warehouseCode, categoryId, brandId, stockStatus, costBasis, slowMovingDays, effectiveOnlyInStock, keyword, sortBy, direction, page],
  )

  const query = useGetInventoryValuationReportQuery(queryParams)
  const [triggerExport] = useExportInventoryValuationReportMutation()

  const data = query.data
  if (data && data !== lastSyncedData) {
    setLastSyncedData(data)
    if (!warehouseCode && data.byWarehouse.length > 0) setWarehouseOptions(data.byWarehouse)
    if (!categoryId && data.byCategory.length > 0) setCategoryOptions(data.byCategory)
    if (!brandId && data.byBrand.length > 0) setBrandOptions(data.byBrand.filter((b) => b.brandId != null))
  }

  const hasActiveFilters =
    costBasis !== 'CATALOG_COST' ||
    warehouseCode !== '' ||
    categoryId !== '' ||
    brandId !== '' ||
    stockStatus !== '' ||
    slowMovingDays !== 90 ||
    !onlyInStock ||
    keywordInput.trim() !== '' ||
    sortBy !== 'onHandCostValue' ||
    direction !== 'desc'

  function resetFilters() {
    setCostBasis('CATALOG_COST')
    setWarehouseCode('')
    setCategoryId('')
    setBrandId('')
    setStockStatus('')
    setSlowMovingDays(90)
    setOnlyInStock(true)
    setKeywordInput('')
    setKeyword('')
    setSortBy('onHandCostValue')
    setDirection('desc')
    setPage(0)
  }

  async function handleExport(format: ReportExportFormat) {
    setExportingFormat(format)
    try {
      const { page: _p, size: _s, ...exportParams } = queryParams
      const file = await triggerExport({ ...exportParams, format }).unwrap()
      triggerBlobDownload(file.blob, file.fileName)
      toast.success(`Đã tải xuống ${file.fileName}`, { className: OPERATIONAL_TOAST_CLASS })
    } catch (error) {
      toast.error(normalizeApiError(error).message, { className: OPERATIONAL_TOAST_CLASS })
    } finally {
      setExportingFormat(null)
    }
  }

  const showSkeleton = !data && (query.isLoading || query.isFetching)

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        group="Báo cáo & Phân tích"
        breadcrumb="Định giá tồn kho"
        title="Báo cáo Định giá Tồn kho"
        description="Theo dõi tổng giá trị vốn đang nằm trong kho, giá trị bán lẻ ước tính, lãi gộp tiềm năng và cảnh báo hàng tồn chậm luân chuyển theo từng SKU."
        actions={
          <>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={<RefreshCw />}
              disabled={query.isFetching}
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
              disabled={exportingFormat != null}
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
              disabled={exportingFormat != null}
              onClick={() => void handleExport('pdf')}
            >
              Xuất PDF (Top 50)
            </Button>
          </>
        }
      />

      <ManagementFilterCard
        headingId="inv-val-filters"
        title="Bộ lọc định giá tồn kho"
        description="Hỗ trợ đối chiếu giữa giá vốn khai báo trên danh mục và giá nhập bình quân từ phiếu nhập kho (GRN CONFIRMED)."
        hasActiveFilters={hasActiveFilters}
        onReset={resetFilters}
        summaryChips={
          <>
            <ManagementFilterChip>{COST_BASIS_LABELS[costBasis]}</ManagementFilterChip>
            <ManagementFilterChip>Ngưỡng tồn chậm: {slowMovingDays} ngày</ManagementFilterChip>
            {warehouseCode && <ManagementFilterChip>Kho: {warehouseCode}</ManagementFilterChip>}
            {stockStatus && <ManagementFilterChip>Trạng thái: {STOCK_STATUS_BADGE[stockStatus].label}</ManagementFilterChip>}
          </>
        }
        resultCount={data ? `Chốt lúc ${formatDateTime(data.generatedAt)}` : undefined}
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            <ManagementSearch
              id="inv-val-search"
              label="Tìm SKU / sản phẩm"
              value={keywordInput}
              onChange={setKeywordInput}
              placeholder="Nhập mã SKU, tên sản phẩm hoặc biến thể..."
            />

            <ManagementSelect
              id="inv-val-cost-basis"
              label="Cơ sở giá vốn"
              value={costBasis}
              onChange={(v) => { setCostBasis(v as InventoryCostBasis); setPage(0) }}
            >
              <option value="CATALOG_COST">Giá vốn danh mục (Catalog)</option>
              <option value="WEIGHTED_RECEIPT_COST">Bình quân phiếu nhập (GRN)</option>
            </ManagementSelect>

            <ManagementSelect
              id="inv-val-stock-status"
              label="Trạng thái tồn kho"
              value={stockStatus}
              onChange={(v) => { setStockStatus(v as InventoryReportStockStatus | ''); setPage(0) }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="IN_STOCK">Còn hàng</option>
              <option value="LOW_STOCK">Tồn thấp</option>
              <option value="OUT_OF_STOCK">Hết hàng</option>
            </ManagementSelect>

            <ManagementSelect
              id="inv-val-slow-days"
              label="Ngưỡng tồn chậm"
              value={String(slowMovingDays)}
              onChange={(v) => { setSlowMovingDays(Number(v)); setPage(0) }}
            >
              <option value="30">30 ngày không xuất</option>
              <option value="60">60 ngày không xuất</option>
              <option value="90">90 ngày không xuất</option>
              <option value="180">180 ngày không xuất</option>
            </ManagementSelect>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <ManagementSelect
              id="inv-val-warehouse"
              label="Kho"
              value={warehouseCode}
              onChange={(v) => { setWarehouseCode(v); setPage(0) }}
            >
              <option value="">Tất cả kho</option>
              {warehouseOptions.map((w) => (
                <option key={w.warehouseCode} value={w.warehouseCode}>{w.warehouseCode}</option>
              ))}
            </ManagementSelect>

            <ManagementSelect
              id="inv-val-category"
              label="Danh mục"
              value={categoryId}
              onChange={(v) => { setCategoryId(v); setPage(0) }}
            >
              <option value="">Tất cả danh mục</option>
              {categoryOptions.map((c) => (
                <option key={c.categoryId} value={c.categoryId}>{c.categoryName}</option>
              ))}
            </ManagementSelect>

            <ManagementSelect
              id="inv-val-brand"
              label="Thương hiệu"
              value={brandId}
              onChange={(v) => { setBrandId(v); setPage(0) }}
            >
              <option value="">Tất cả thương hiệu</option>
              {brandOptions.map((b) => (
                <option key={b.brandId ?? b.brandCode} value={b.brandId ?? ''}>{b.brandName}</option>
              ))}
            </ManagementSelect>

            <ManagementSelect
              id="inv-val-sort"
              label="Sắp xếp theo"
              value={`${sortBy}:${direction}`}
              onChange={(v) => {
                const [field, dir] = v.split(':')
                setSortBy(field as InventoryValuationSortBy)
                setDirection(dir as 'asc' | 'desc')
                setPage(0)
              }}
            >
              <option value="onHandCostValue:desc">Giá trị vốn cao → thấp</option>
              <option value="retailValue:desc">Giá trị bán lẻ cao → thấp</option>
              <option value="onHandQty:desc">Số lượng tồn cao → thấp</option>
              <option value="daysSinceLastOutbound:desc">Tồn lâu nhất trước</option>
              <option value="sku:asc">Mã SKU A → Z</option>
            </ManagementSelect>

            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-aqs-ink-muted">
                <input
                  type="checkbox"
                  checked={effectiveOnlyInStock}
                  disabled={stockStatus === 'OUT_OF_STOCK'}
                  onChange={(e) => { setOnlyInStock(e.target.checked); setPage(0) }}
                  className="h-4 w-4 rounded border-aqs-border-strong accent-aqs-accent"
                />
                Chỉ hiện SKU còn tồn
              </label>
            </div>
          </div>
        </div>
      </ManagementFilterCard>

      {query.isError && !data ? (
        <ManagementPanel headingId="inv-val-error" title="Báo cáo định giá tồn kho">
          <ErrorState
            sectionLabel="Báo cáo định giá tồn kho"
            title="Không tải được báo cáo định giá tồn kho"
            message={normalizeApiError(query.error).message}
            errorCode={normalizeApiError(query.error).code}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        </ManagementPanel>
      ) : showSkeleton || !data ? (
        <ValuationSkeleton />
      ) : (
        <ValuationContent
          data={data}
          refreshing={query.isFetching}
          breakdownTab={breakdownTab}
          onChangeBreakdownTab={setBreakdownTab}
          onPageChange={setPage}
        />
      )}
    </ManagementPageShell>
  )
}

function ValuationContent({
  data,
  refreshing,
  breakdownTab,
  onChangeBreakdownTab,
  onPageChange,
}: {
  data: InventoryValuationReport
  refreshing: boolean
  breakdownTab: BreakdownTab
  onChangeBreakdownTab: (tab: BreakdownTab) => void
  onPageChange: (nextPage: number) => void
}) {
  const s = data.summary
  const hasQualityWarnings =
    s.unvaluedSkuCount > 0 || s.missingSellingPriceSkuCount > 0 || s.inactiveVariantCostValue > 0

  const itemColumns: ManagementTableColumn<InventoryValuationItem>[] = [
    {
      key: 'sku',
      header: 'SKU',
      cell: (row) => (
        <div className="flex flex-col items-start gap-1">
          <CodeChip>{row.sku}</CodeChip>
          {row.variantStatus !== 'ACTIVE' && <StatusBadge tone="neutral">{row.variantStatus}</StatusBadge>}
        </div>
      ),
    },
    {
      key: 'product',
      header: 'Sản phẩm / Biến thể',
      cell: (row) => (
        <div>
          <p className="font-semibold text-aqs-ink">{row.productName}</p>
          <p className="text-xs text-aqs-ink-faint">
            {row.variantName}
            {[row.color, row.size].filter(Boolean).length > 0
              ? ` · ${[row.color, row.size].filter(Boolean).join(' / ')}`
              : ''}
          </p>
          <p className="text-[11px] text-aqs-ink-faint">{row.categoryName} · {row.brandName}</p>
        </div>
      ),
    },
    {
      key: 'warehouse',
      header: 'Kho / Trạng thái',
      cell: (row) => {
        const st = STOCK_STATUS_BADGE[row.stockStatus]
        return (
          <div className="flex flex-col items-start gap-1">
            <span className="text-xs font-semibold text-aqs-ink">{row.warehouseCode}</span>
            <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
          </div>
        )
      },
    },
    {
      key: 'qty',
      header: 'Tồn / Giữ / Khả dụng',
      align: 'right',
      cellClassName: 'tabular-nums',
      cell: (row) => (
        <div>
          <p className="font-bold text-aqs-ink">
            {row.onHandQty.toLocaleString('vi-VN')} <span className="text-xs font-normal text-aqs-ink-faint">{row.unit}</span>
          </p>
          <p className="text-xs text-aqs-ink-faint">
            Giữ {row.reservedQty.toLocaleString('vi-VN')} · KD {row.availableQty.toLocaleString('vi-VN')}
          </p>
        </div>
      ),
    },
    {
      key: 'unitCost',
      header: 'Đơn giá vốn',
      align: 'right',
      cellClassName: 'tabular-nums',
      cell: (row) => (
        <span className={row.onHandQty > 0 && row.unitCost <= 0 ? 'font-semibold text-aqs-warning' : 'text-aqs-ink'}>
          {formatVnd(row.unitCost)}
        </span>
      ),
    },
    {
      key: 'onHandCostValue',
      header: 'Giá trị vốn',
      align: 'right',
      cellClassName: 'tabular-nums font-bold text-aqs-ink',
      cell: (row) => (
        <div>
          <p>{formatVnd(row.onHandCostValue)}</p>
          {row.reservedCostValue > 0 && (
            <p className="text-[11px] font-normal text-aqs-ink-faint">Giữ: {formatMoneyShort(row.reservedCostValue)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'retailValue',
      header: 'Giá trị bán lẻ',
      align: 'right',
      cellClassName: 'tabular-nums',
      cell: (row) => (
        <div>
          <p className="font-semibold text-aqs-ink">{formatVnd(row.retailValue)}</p>
          <p className={`text-[11px] ${row.potentialGrossProfit >= 0 ? 'text-aqs-positive' : 'text-aqs-danger'}`}>
            Lãi gộp: {formatMoneyShort(row.potentialGrossProfit)}
          </p>
        </div>
      ),
    },
    {
      key: 'slowMoving',
      header: 'Luân chuyển',
      align: 'right',
      cellClassName: 'tabular-nums',
      cell: (row) => (
        <div className="flex flex-col items-end gap-1">
          {row.slowMoving ? (
            <StatusBadge tone="warning">Tồn chậm · {row.daysSinceLastOutbound} ngày</StatusBadge>
          ) : (
            <span className="text-xs text-aqs-ink-muted">{row.daysSinceLastOutbound} ngày</span>
          )}
          <span className="text-[11px] text-aqs-ink-faint">
            {row.lastOutboundAt ? `Xuất: ${formatDateTime(row.lastOutboundAt)}` : 'Chưa xuất kho'}
          </span>
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Chỉ số định giá tồn kho" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ValuationKpiCard
          label="Tổng giá trị tồn kho (giá vốn)"
          icon={Wallet}
          value={formatMoneyShort(s.totalOnHandCostValue)}
          title={formatVnd(s.totalOnHandCostValue)}
        >
          <span>Giữ {formatMoneyShort(s.totalReservedCostValue)} · Khả dụng {formatMoneyShort(s.totalAvailableCostValue)}</span>
        </ValuationKpiCard>

        <ValuationKpiCard
          label="Tổng giá trị bán lẻ dự kiến"
          icon={Boxes}
          value={formatMoneyShort(s.totalRetailValue)}
          title={formatVnd(s.totalRetailValue)}
        >
          <span>{s.totalSkuCount.toLocaleString('vi-VN')} SKU ({s.inStockSkuCount} còn · {s.lowStockSkuCount} thấp · {s.outOfStockSkuCount} hết)</span>
        </ValuationKpiCard>

        <ValuationKpiCard
          label="Lãi gộp tiềm năng"
          icon={TrendingUp}
          value={formatMoneyShort(s.potentialGrossProfit)}
          title={formatVnd(s.potentialGrossProfit)}
        >
          <StatusBadge tone={s.potentialGrossProfit >= 0 ? 'positive' : 'danger'}>
            Biên {formatSharePercent(s.potentialGrossMarginPercent)}
          </StatusBadge>
          <span>Tổng SL {s.totalOnHandQty.toLocaleString('vi-VN')}</span>
        </ValuationKpiCard>

        <ValuationKpiCard
          label={`Hàng tồn chậm (≥ ${data.filters.slowMovingDays} ngày)`}
          icon={Clock}
          warn={s.slowMovingSkuCount > 0}
          value={formatMoneyShort(s.slowMovingCostValue)}
          title={formatVnd(s.slowMovingCostValue)}
        >
          {s.slowMovingSkuCount > 0 ? (
            <StatusBadge tone="warning">{s.slowMovingSkuCount} SKU đang chôn vốn</StatusBadge>
          ) : (
            <StatusBadge tone="positive">Không có hàng tồn chậm</StatusBadge>
          )}
        </ValuationKpiCard>
      </section>

      {hasQualityWarnings && (
        <Notice tone="warning" role="status" title="Cảnh báo chất lượng dữ liệu định giá tồn kho">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {s.unvaluedSkuCount > 0 && (
                <span><b>{s.unvaluedSkuCount} SKU</b> còn hàng nhưng giá vốn = 0 đ.</span>
              )}
            </span>
            {s.missingSellingPriceSkuCount > 0 && (
              <span><b>{s.missingSellingPriceSkuCount} SKU</b> còn hàng nhưng chưa cài giá bán.</span>
            )}
            {s.inactiveVariantCostValue > 0 && (
              <span>Vốn đang đọng ở SKU ngừng kinh doanh (INACTIVE): <b>{formatVnd(s.inactiveVariantCostValue)}</b>.</span>
            )}
          </div>
        </Notice>
      )}

      <ManagementPanel
        headingId="inv-val-breakdown-heading"
        title="Phân bổ giá trị tồn kho"
        description="Tỷ trọng được tính trên tổng giá trị tồn kho theo giá vốn"
        headerActions={
          <div className="inline-flex overflow-hidden rounded-control border border-aqs-border" role="group" aria-label="Nhóm phân bổ tồn kho">
            <button type="button" aria-pressed={breakdownTab === 'category'} onClick={() => onChangeBreakdownTab('category')} className={segmentClass(breakdownTab === 'category')}>
              Danh mục ({data.byCategory.length})
            </button>
            <button type="button" aria-pressed={breakdownTab === 'brand'} onClick={() => onChangeBreakdownTab('brand')} className={`${segmentClass(breakdownTab === 'brand')} border-l border-aqs-border`}>
              Thương hiệu ({data.byBrand.length})
            </button>
            <button type="button" aria-pressed={breakdownTab === 'warehouse'} onClick={() => onChangeBreakdownTab('warehouse')} className={`${segmentClass(breakdownTab === 'warehouse')} border-l border-aqs-border`}>
              Kho ({data.byWarehouse.length})
            </button>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-aqs-surface-subtle text-left text-xs font-semibold text-aqs-ink-faint">
              <tr>
                <th className="px-5 py-2.5">
                  {breakdownTab === 'category' ? 'Danh mục' : breakdownTab === 'brand' ? 'Thương hiệu' : 'Mã kho'}
                </th>
                <th className="px-5 py-2.5 text-right">Số SKU</th>
                <th className="px-5 py-2.5 text-right">Tổng SL tồn</th>
                <th className="px-5 py-2.5 text-right">Giá trị vốn</th>
                <th className="px-5 py-2.5 text-right">Giá trị bán lẻ</th>
                <th className="px-5 py-2.5 text-right">Tỷ trọng vốn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aqs-divider tabular-nums">
              {breakdownTab === 'category' &&
                data.byCategory.map((row) => (
                  <tr key={row.categoryId} className="hover:bg-aqs-surface-subtle">
                    <td className="px-5 py-2.5">
                      <span className="font-semibold text-aqs-ink">{row.categoryName}</span>
                      <span className="ml-2 text-xs text-aqs-ink-faint">{row.categoryCode}</span>
                    </td>
                    <td className="px-5 py-2.5 text-right">{row.skuCount}</td>
                    <td className="px-5 py-2.5 text-right">{row.onHandQty.toLocaleString('vi-VN')}</td>
                    <td className="px-5 py-2.5 text-right font-semibold text-aqs-ink">{formatVnd(row.onHandCostValue)}</td>
                    <td className="px-5 py-2.5 text-right">{formatVnd(row.retailValue)}</td>
                    <td className="px-5 py-2.5 text-right">
                      <span className="font-semibold text-aqs-ink">{formatSharePercent(row.sharePercent)}</span>
                      <ShareBar percent={row.sharePercent} />
                    </td>
                  </tr>
                ))}

              {breakdownTab === 'brand' &&
                data.byBrand.map((row) => (
                  <tr key={row.brandId ?? row.brandCode} className="hover:bg-aqs-surface-subtle">
                    <td className="px-5 py-2.5">
                      <span className="font-semibold text-aqs-ink">{row.brandName}</span>
                      <span className="ml-2 text-xs text-aqs-ink-faint">{row.brandCode}</span>
                    </td>
                    <td className="px-5 py-2.5 text-right">{row.skuCount}</td>
                    <td className="px-5 py-2.5 text-right">{row.onHandQty.toLocaleString('vi-VN')}</td>
                    <td className="px-5 py-2.5 text-right font-semibold text-aqs-ink">{formatVnd(row.onHandCostValue)}</td>
                    <td className="px-5 py-2.5 text-right">{formatVnd(row.retailValue)}</td>
                    <td className="px-5 py-2.5 text-right">
                      <span className="font-semibold text-aqs-ink">{formatSharePercent(row.sharePercent)}</span>
                      <ShareBar percent={row.sharePercent} />
                    </td>
                  </tr>
                ))}

              {breakdownTab === 'warehouse' &&
                data.byWarehouse.map((row) => (
                  <tr key={row.warehouseCode} className="hover:bg-aqs-surface-subtle">
                    <td className="px-5 py-2.5 font-semibold text-aqs-ink">{row.warehouseCode}</td>
                    <td className="px-5 py-2.5 text-right">{row.skuCount}</td>
                    <td className="px-5 py-2.5 text-right">{row.onHandQty.toLocaleString('vi-VN')}</td>
                    <td className="px-5 py-2.5 text-right font-semibold text-aqs-ink">{formatVnd(row.onHandCostValue)}</td>
                    <td className="px-5 py-2.5 text-right">{formatVnd(row.retailValue)}</td>
                    <td className="px-5 py-2.5 text-right">
                      <span className="font-semibold text-aqs-ink">{formatSharePercent(row.sharePercent)}</span>
                      <ShareBar percent={row.sharePercent} />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </ManagementPanel>

      <ManagementPanel
        headingId="inv-val-items-heading"
        title="Chi tiết định giá tồn kho theo SKU"
        description={`Đang hiển thị theo cơ sở ${COST_BASIS_LABELS[data.filters.costBasis]}`}
        refreshing={refreshing}
      >
        <ManagementTable
          labelledBy="inv-val-items-heading"
          columns={itemColumns}
          rows={data.items.content}
          rowKey={(row) => row.inventoryId}
          emptyMessage="Không có SKU nào khớp với điều kiện lọc hiện tại."
        />
        <ManagementPagination
          page={data.items.page}
          totalPages={data.items.totalPages}
          totalElements={data.items.totalElements}
          shownCount={data.items.content.length}
          noun="SKU"
          disabled={refreshing}
          onPageChange={onPageChange}
        />
      </ManagementPanel>
    </div>
  )
}

function ValuationKpiCard({
  label,
  icon: Icon,
  value,
  title,
  warn = false,
  children,
}: {
  label: string
  icon: LucideIcon
  value: ReactNode
  title?: string
  warn?: boolean
  children: ReactNode
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 rounded-card border bg-aqs-surface px-4 py-3.5 ${warn ? 'border-aqs-warning-border' : 'border-aqs-border'}`}>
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

function ShareBar({ percent }: { percent: number }) {
  const width = Math.max(0, Math.min(percent, 100))
  return (
    <span className="mt-1 ml-auto block h-1.5 w-20 overflow-hidden rounded-full bg-aqs-surface-hover" aria-hidden="true">
      <span className="block h-full rounded-full bg-aqs-accent" style={{ width: `${width}%` }} />
    </span>
  )
}

function ValuationSkeleton() {
  const bar = (cls: string) => <span className={`aqs-animate-skeleton block rounded bg-aqs-skeleton ${cls}`} aria-hidden="true" />
  return (
    <div className="flex flex-col gap-4" aria-busy="true" role="status" aria-label="Đang tải báo cáo định giá tồn kho">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2 rounded-card border border-aqs-border bg-aqs-surface px-4 py-3.5">
            {bar('h-3 w-1/2')}{bar('h-7 w-3/4')}{bar('h-3 w-2/3')}
          </div>
        ))}
      </div>
      <div className="rounded-card border border-aqs-border bg-aqs-surface p-5">
        {bar('h-4 w-1/3')}<div className="mt-4">{bar('h-[240px] w-full')}</div>
      </div>
      <span className="sr-only">Đang tải báo cáo định giá tồn kho...</span>
    </div>
  )
}
