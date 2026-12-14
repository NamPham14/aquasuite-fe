import { useEffect, useState } from 'react'
import { ChevronDown, Info, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { normalizeApiError } from '../../../shared/api/apiError.ts'
import { Button, Tooltip } from '../../../shared/ui/Button.tsx'
import { ErrorState, OPERATIONAL_TOAST_CLASS } from '../../../shared/ui/FeedbackStates.tsx'
import {
  ManagementFilterChip, ManagementPageHeader, ManagementPageShell, ManagementSearch, ManagementSelect,
} from '../../../shared/ui/ManagementPage.tsx'
import { useExportInventoryValuationReportMutation, useGetInventoryValuationReportQuery } from '../api/dashboardApi.ts'
import { formatDateTime, triggerBlobDownload } from '../lib/dashboardFormat.ts'
import {
  COST_BASIS_OPTIONS, STOCK_STATUS, inventoryExportParams, inventoryTabParams, showInventoryWarehouses, type InventoryTab,
} from '../lib/inventoryValuation.ts'
import type {
  InventoryReportStockStatus, InventoryValuationParams, InventoryValuationReport, InventoryValuationSortBy, ReportExportFormat,
} from '../types/dashboard.types.ts'
import { InventoryValuationList } from './InventoryValuationList.tsx'
import { ValuationBreakdown, ValuationKpis, ValuationSkeleton } from './InventoryValuationOverview.tsx'
import { RevenueSegments } from './RevenueReportParts.tsx'

const defaults = { costBasis: 'CATALOG_COST', slowMovingDays: 90, page: 0, size: 20 } as const
const costLabel = (value: string) => COST_BASIS_OPTIONS.find(([id]) => id === value)?.[1]
const costHelp = 'Theo sản phẩm dùng giá vốn của sản phẩm. Theo giá nhập dùng bình quân các phiếu nhập đã xác nhận; mã chưa có phiếu nhập dùng giá vốn sản phẩm.'

export function InventoryValuationView() {
  const [filters, setFilters] = useState<InventoryValuationParams>(defaults)
  const [keywordInput, setKeywordInput] = useState('')
  const [tab, setTab] = useState<InventoryTab>('all')
  const [showMore, setShowMore] = useState(false)
  const [showExport, setShowExport] = useState(false)

  const tabParams = inventoryTabParams(tab, filters.stockStatus)
  const query = useGetInventoryValuationReportQuery({
    ...filters,
    ...tabParams,
    sortBy: filters.sortBy ?? tabParams.sortBy,
    direction: filters.direction ?? tabParams.direction,

  } satisfies InventoryValuationParams, { refetchOnMountOrArgChange: true })
  const [triggerExport, exportState] = useExportInventoryValuationReportMutation()
  const data = query.data
  const current = data?.filters
  const [optionSnapshot, setOptionSnapshot] = useState<InventoryValuationReport>()
  // The report response supplies filter options for accounting users.
  if (data && data !== optionSnapshot && current && !current.warehouseCode && !current.categoryId &&
    !current.brandId && !current.stockStatus && !current.keyword) {
    setOptionSnapshot(data)
  }
  const options = optionSnapshot ?? data
  const showWarehouses = showInventoryWarehouses(data)
  const pendingSearch = keywordInput.trim() !== (filters.keyword ?? '')
  const updating = query.isFetching || pendingSearch
  const exportDisabled = !query.currentData || updating || query.isError || exportState.isLoading
  const advancedCount = Number(Boolean(filters.brandId)) + Number(Boolean(tabParams.stockStatus))
  const hasScopeFilters = Boolean(filters.categoryId || filters.brandId || filters.warehouseCode || filters.stockStatus || keywordInput.trim() || filters.keyword)
  const hasChanges = hasScopeFilters || tab !== 'all' || filters.costBasis !== defaults.costBasis ||
    filters.slowMovingDays !== defaults.slowMovingDays || filters.sortBy != null

  useEffect(() => {
    if (!pendingSearch) return
    const timer = setTimeout(() => {
      setFilters((previous) => ({ ...previous, keyword: keywordInput.trim() || undefined, page: 0 }))
    }, 300)
    return () => clearTimeout(timer)
  }, [keywordInput, pendingSearch])

  function changeFilters(patch: InventoryValuationParams) {
    setFilters((previous) => ({ ...previous, ...patch, page: 0 }))
  }

  function openTab(next: InventoryTab, scroll = false) {
    const scopeStatus = filters.stockStatus === 'OUT_OF_STOCK' && next !== 'out' ? undefined : filters.stockStatus
    setTab(next)
    changeFilters({ sortBy: undefined, direction: undefined, stockStatus: scopeStatus })
    if (scroll) scrollToList()
  }

  function scrollToList() {
    document.getElementById('valuation-list-heading')?.scrollIntoView({ block: 'start' })
  }

  function selectStock(status?: InventoryReportStockStatus) {
    const next = status === 'OUT_OF_STOCK' ? 'out' : tab === 'low' || tab === 'out' ? 'all' : tab
    setTab(next)
    changeFilters({ stockStatus: status, ...(next !== tab && { sortBy: undefined, direction: undefined }) })
  }

  function clearScope() {
    setKeywordInput('')
    changeFilters({ categoryId: undefined, brandId: undefined, warehouseCode: undefined, stockStatus: undefined, keyword: undefined })
  }

  function reset() {
    setTab('all')
    setFilters(defaults)
    setKeywordInput('')
    setShowMore(false)
  }

  function sortBy(field: InventoryValuationSortBy) {
    changeFilters({ sortBy: field, direction: current?.sortBy === field && current.direction === 'DESC' ? 'asc' : 'desc' })
  }

  async function handleExport(format: ReportExportFormat) {
    if (!current || exportDisabled) return
    setShowExport(false)
    try {
      const file = await triggerExport(inventoryExportParams(current, format)).unwrap()
      triggerBlobDownload(file.blob, file.fileName)
      toast.success(`Đã tải xuống ${file.fileName}`, { className: OPERATIONAL_TOAST_CLASS })
    } catch (error) {
      toast.error(normalizeApiError(error).message, { className: OPERATIONAL_TOAST_CLASS })
    }
  }

  const appliedCategory = options?.byCategory.find((row) => row.categoryId === current?.categoryId)?.categoryName
  const appliedBrand = options?.byBrand.find((row) => row.brandId === current?.brandId)?.brandName

  return (
    <ManagementPageShell className="min-w-0">
      <ManagementPageHeader title="Giá trị tồn kho" breadcrumb="Giá trị tồn kho" group="Báo cáo & Phân tích"
        description={data ? `Số liệu lúc ${formatDateTime(data.generatedAt)}` : ''}
        actions={<>
          <Button size="sm" variant="secondary" icon={<RefreshCw />} disabled={query.isFetching} onClick={() => void query.refetch()}>Làm mới</Button>
          <div className="relative" onKeyDown={(event) => {
            if (event.key === 'Escape' && showExport) {
              setShowExport(false)
              event.currentTarget.querySelector('button')?.focus()
            }
          }}>
            <Button size="sm" icon={<ChevronDown />} disabled={exportDisabled} aria-expanded={showExport && !exportDisabled}
              aria-controls="valuation-export" onClick={() => setShowExport(!showExport)}>Xuất báo cáo</Button>
            <div id="valuation-export" hidden={!showExport || exportDisabled}
              className="absolute right-0 top-full z-30 mt-1 w-64 max-w-[calc(100vw-2rem)] space-y-1 rounded-card border border-aqs-border bg-aqs-surface p-1 shadow-aqs-float">
              <Button size="sm" variant="quiet" className="h-auto w-full justify-start whitespace-normal py-2 text-left"
                onClick={() => void handleExport('xlsx')}>Excel — toàn bộ danh sách theo bộ lọc</Button>
              <Button size="sm" variant="quiet" className="h-auto w-full justify-start whitespace-normal py-2 text-left"
                onClick={() => void handleExport('pdf')}>PDF — 50 mã có giá trị vốn cao nhất</Button>
            </div>
          </div>
        </>} />

      <section aria-label="Bộ lọc giá trị tồn kho" className="space-y-3 rounded-card border border-aqs-border bg-aqs-surface p-3 sm:p-4">
        <div className="flex flex-wrap items-end gap-2.5">
          <ManagementSearch id="valuation-search" label="Tìm mã, tên hàng" placeholder="Tìm mã, tên hàng"
            value={keywordInput} onChange={setKeywordInput} className="basis-full sm:min-w-40 sm:basis-40" />
          <ManagementSelect id="valuation-category" label="Danh mục" className="flex-1 sm:max-w-48" value={filters.categoryId ?? ''}
            onChange={(categoryId) => changeFilters({ categoryId: categoryId || undefined })}>
            <option value="">Tất cả danh mục</option>
            {options?.byCategory.map((row) => <option key={row.categoryId} value={row.categoryId}>{row.categoryName}</option>)}
          </ManagementSelect>
          <Button size="sm" variant="secondary" className="h-10" aria-expanded={showMore} aria-controls="valuation-more"
            onClick={() => setShowMore(!showMore)}>Lọc thêm{advancedCount > 0 && <span className="tabular-nums">({advancedCount})</span>}</Button>
          <div className="min-w-0 max-w-full">
            <div className="mb-1 flex items-center gap-1 text-xs font-semibold text-aqs-ink-muted">
              Giá vốn
              <Tooltip label={costHelp} side="bottom">
                <Button size="sm" variant="quiet" className="h-6 min-h-0 px-1" aria-label="Cách tính giá vốn"><Info aria-hidden="true" /></Button>
              </Tooltip>
            </div>
            <RevenueSegments label="Giá vốn" value={filters.costBasis ?? defaults.costBasis} options={COST_BASIS_OPTIONS}
              onChange={(costBasis) => changeFilters({ costBasis })} />
          </div>
          {showWarehouses && <ManagementSelect id="valuation-warehouse" label="Kho" className="sm:max-w-44" value={filters.warehouseCode ?? ''}
            onChange={(warehouseCode) => changeFilters({ warehouseCode: warehouseCode || undefined })}>
            <option value="">Tất cả kho</option>
            {options?.byWarehouse.map((row) => <option key={row.warehouseCode}>{row.warehouseCode}</option>)}
          </ManagementSelect>}
          {hasChanges && <Button size="sm" variant="quiet" className="h-10" onClick={reset}>Đặt lại</Button>}
        </div>
        <div id="valuation-more" hidden={!showMore}>
          <div className="grid gap-2.5 sm:max-w-lg sm:grid-cols-2">
            <ManagementSelect id="valuation-brand" label="Thương hiệu" value={filters.brandId ?? ''}
              onChange={(brandId) => changeFilters({ brandId: brandId || undefined })}>
              <option value="">Tất cả thương hiệu</option>
              {options?.byBrand.map((row) => row.brandId && <option key={row.brandId} value={row.brandId}>{row.brandName}</option>)}
            </ManagementSelect>
            <ManagementSelect id="valuation-stock" label="Trạng thái" value={tabParams.stockStatus ?? ''}
              onChange={(value) => selectStock((value || undefined) as InventoryReportStockStatus | undefined)}>
              <option value="">Tất cả trạng thái</option>
              {Object.entries(STOCK_STATUS).map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
            </ManagementSelect>
          </div>
        </div>
        {current && <div aria-label="Phạm vi đang áp dụng" className="flex flex-wrap items-center gap-1.5">
          <ManagementFilterChip>{costLabel(current.costBasis)}</ManagementFilterChip>
          <ManagementFilterChip><span className="tabular-nums">Chậm bán ≥ {current.slowMovingDays} ngày</span></ManagementFilterChip>
          {appliedCategory && <ManagementFilterChip>{appliedCategory}</ManagementFilterChip>}
          {appliedBrand && <ManagementFilterChip>{appliedBrand}</ManagementFilterChip>}
          {showWarehouses && current.warehouseCode && <ManagementFilterChip>Kho {current.warehouseCode}</ManagementFilterChip>}
          {current.stockStatus && <ManagementFilterChip>{STOCK_STATUS[current.stockStatus].label}</ManagementFilterChip>}
          {current.keyword && <ManagementFilterChip><span className="max-w-full break-all">“{current.keyword}”</span></ManagementFilterChip>}
          {updating && <span role="status" className="text-xs font-semibold text-aqs-ink-muted">Đang cập nhật…</span>}
        </div>}
      </section>

      {query.isError && <ErrorState sectionLabel="Giá trị tồn kho" title="Không tải được báo cáo"
        message={normalizeApiError(query.error).message} retrying={query.isFetching} onRetry={() => void query.refetch()} />}
      {!data && (query.isLoading || query.isFetching) && <ValuationSkeleton />}
      {data && (
        <div className={`min-w-0 space-y-5 ${updating ? 'opacity-70' : ''}`}>
          <ValuationKpis data={data} threshold={filters.slowMovingDays ?? defaults.slowMovingDays}
            onThreshold={(slowMovingDays) => changeFilters({ slowMovingDays })}
            onTab={(next) => openTab(next, true)} onReviewPrices={() => {
              setTab('all')
              changeFilters({ stockStatus: undefined, sortBy: undefined, direction: undefined })
              scrollToList()
            }} />
          <ValuationBreakdown data={data} showWarehouses={showWarehouses} onChoose={(filter) => {
            changeFilters(filter)
            scrollToList()
          }} />
          <InventoryValuationList data={data} tab={tab} showWarehouses={showWarehouses} loading={updating}
            onTab={openTab} onSort={sortBy} onPage={(page) => setFilters((previous) => ({ ...previous, page }))}
            onClear={hasScopeFilters ? clearScope : undefined} />
        </div>
      )}
    </ManagementPageShell>
  )
}
