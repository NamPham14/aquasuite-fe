import { useState, type ReactNode } from 'react'
import { formatVnd } from '../../../shared/lib/money.ts'
import { Notice, StatusBadge } from '../../../shared/ui/Badge.tsx'
import { Button } from '../../../shared/ui/Button.tsx'
import { ManagementPanel, ManagementStatCard, filterControlClass } from '../../../shared/ui/ManagementPage.tsx'
import { ManagementTableSkeleton } from '../../../shared/ui/ManagementTable.tsx'
import { formatMoneyShort, formatSharePercent } from '../lib/dashboardFormat.ts'
import { numberLabel, profitWarning, type InventoryTab } from '../lib/inventoryValuation.ts'
import type { InventoryValuationParams, InventoryValuationReport } from '../types/dashboard.types.ts'
import { RevenueSegments, RevenueShare } from './RevenueReportParts.tsx'

const gridClass = 'grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4'
const kpiLabels = ['Vốn tồn kho', 'Hàng chậm bán', 'Lãi dự kiến nếu bán hết', 'Cần nhập thêm']
const breakdowns = [['category', 'Danh mục'], ['brand', 'Thương hiệu'], ['warehouse', 'Kho']] as const
type Breakdown = (typeof breakdowns)[number][0]
type AllocationFilter = Pick<InventoryValuationParams, 'categoryId' | 'brandId' | 'warehouseCode'>



export function ValuationMoney({ value }: { value: number }) {
  const short = formatMoneyShort(value)
  return <span className="tabular-nums" title={formatVnd(value)}>{short} ₫</span>
}

function KpiCard({ label, value, children, warning = false, onClick }: {
  label: string
  value?: number
  children: ReactNode
  warning?: boolean
  onClick?: () => void
}) {
  return (
    <article className={`relative flex min-w-0 flex-col gap-2 rounded-card border bg-aqs-surface p-4 ${warning ? 'border-aqs-warning-border' : 'border-aqs-border'}`}>
      <h2 className="text-sm font-semibold text-aqs-ink-muted">
        {onClick ? (
          <button type="button" className="cursor-pointer text-inherit before:absolute before:inset-0 before:rounded-card focus-visible:before:outline-2 focus-visible:before:outline-aqs-focus"
            onClick={onClick}>{label}</button>
        ) : label}
      </h2>
      {value != null && <p className="break-words text-2xl font-bold leading-tight text-aqs-ink xl:text-3xl"><ValuationMoney value={value} /></p>}
      <div className="space-y-1.5 text-xs leading-relaxed text-aqs-ink-muted">{children}</div>
    </article>
  )
}

export function ValuationKpis({ data, threshold, onThreshold, onTab, onReviewPrices }: {
  data: InventoryValuationReport
  threshold: number
  onThreshold: (days: number) => void
  onTab: (tab: InventoryTab) => void
  onReviewPrices: () => void
}) {
  const s = data.summary
  const warning = profitWarning(s)
  const missingPrices = [
    s.unvaluedSkuCount > 0 && `${numberLabel(s.unvaluedSkuCount)} mã chưa có giá vốn`,
    s.missingSellingPriceSkuCount > 0 && `${numberLabel(s.missingSellingPriceSkuCount)} mã chưa có giá bán`,
    s.inactiveVariantCostValue > 0 && <span key="inactive"><ValuationMoney value={s.inactiveVariantCostValue} /> vốn ở hàng ngừng bán</span>,
  ].filter(Boolean)

  return (
    <>
      <section aria-label="Chỉ số tồn kho" className={gridClass}>
        <KpiCard label={kpiLabels[0]} value={s.totalOnHandCostValue}>
          <p>Giữ cho đơn <ValuationMoney value={s.totalReservedCostValue} /> · Còn bán được <ValuationMoney value={s.totalAvailableCostValue} /></p>
        </KpiCard>
        <KpiCard label={kpiLabels[1]} value={s.slowMovingCostValue} warning={s.slowMovingSkuCount > 0} onClick={() => onTab('slow')}>
          {s.slowMovingSkuCount === 0 && <p>Không có hàng chậm bán</p>}
          <label className="relative z-10 inline-flex w-fit flex-wrap items-center gap-1 tabular-nums">
            {s.slowMovingSkuCount > 0 ? `${numberLabel(s.slowMovingSkuCount)} mã · không bán ≥` : 'Ngưỡng chậm bán'}
            <select aria-label="Ngưỡng chậm bán (ngày)" className={`${filterControlClass} h-7 w-auto px-1.5 font-semibold`}
              value={threshold} onChange={(event) => onThreshold(Number(event.target.value))}>
              {[30, 60, 90, 180].map((days) => <option key={days} value={days}>{days}</option>)}
            </select>
            ngày
          </label>
        </KpiCard>
        <KpiCard label={kpiLabels[2]} value={s.potentialGrossProfit}>
          <StatusBadge tone={s.potentialGrossMarginPercent < 0 ? 'danger' : 'positive'} className="tabular-nums">
            Biên {formatSharePercent(s.potentialGrossMarginPercent)}
          </StatusBadge>
          <p>Giá trị bán <ValuationMoney value={s.totalRetailValue} /></p>
          {warning && <p className="font-medium tabular-nums text-aqs-warning">{warning}</p>}
        </KpiCard>
        <KpiCard label={kpiLabels[3]}>
          {s.lowStockSkuCount || s.outOfStockSkuCount ? (
            <div className="flex flex-wrap items-center gap-1 tabular-nums">
              <Button size="sm" variant="quiet" className="px-2 text-aqs-warning" onClick={() => onTab('low')}>
                {numberLabel(s.lowStockSkuCount)} sắp hết
              </Button>
              <span aria-hidden="true">·</span>
              <Button size="sm" variant="quiet" className="px-2 text-aqs-danger" onClick={() => onTab('out')}>
                {numberLabel(s.outOfStockSkuCount)} hết hàng
              </Button>
            </div>
          ) : <p className="text-lg font-semibold text-aqs-positive">Đủ hàng</p>}
        </KpiCard>
      </section>
      {missingPrices.length > 0 && (
        <Notice tone="warning">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="tabular-nums">{missingPrices.map((item, index) => (
              <span key={index}>{index > 0 && ' · '}{item}</span>
            ))}</p>
            <Button size="sm" variant="secondary" onClick={onReviewPrices}>Xem</Button>
          </div>
        </Notice>
      )}
    </>
  )
}

export function ValuationBreakdown({ data, showWarehouses, onChoose }: {
  data: InventoryValuationReport
  showWarehouses: boolean
  onChoose: (filter: AllocationFilter) => void
}) {
  const [selected, setSelected] = useState<Breakdown>('category')
  const [expanded, setExpanded] = useState(false)
  const group = selected === 'warehouse' && !showWarehouses ? 'category' : selected
  const rows = {
    category: data.byCategory.map((row) => ({ ...row, key: row.categoryId, name: row.categoryName, filter: { categoryId: row.categoryId } })),
    brand: data.byBrand.map((row) => ({ ...row, key: row.brandId ?? row.brandCode, name: row.brandName, filter: row.brandId ? { brandId: row.brandId } : null })),
    warehouse: data.byWarehouse.map((row) => ({ ...row, key: row.warehouseCode, name: row.warehouseCode, filter: { warehouseCode: row.warehouseCode } })),
  }[group]
  return (
    <ManagementPanel headingId="valuation-breakdown" title="Vốn nằm ở đâu" description="Tỷ trọng tính trên tổng giá trị vốn"
      headerActions={<RevenueSegments label="Phân bổ vốn" value={group} options={showWarehouses ? breakdowns : breakdowns.slice(0, 2)}
        onChange={(next) => { setSelected(next); setExpanded(false) }} />}>
      {rows.length === 0 && <p className="px-5 py-4 text-sm text-aqs-ink-muted">Không có dữ liệu phân bổ</p>}
      <ul className="divide-y divide-aqs-divider">
        {(expanded ? rows : rows.slice(0, 8)).map(({ key, name, filter, onHandCostValue, sharePercent, skuCount, onHandQty }) => (
          <li key={key} className="px-4 py-1 sm:px-5">
            <div className="relative grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 py-2 text-sm sm:gap-4">
              <div className="min-w-0">
                {filter ? <button type="button" className="max-w-full cursor-pointer break-words text-left font-semibold text-aqs-accent-hover before:absolute before:inset-0 before:rounded-control hover:underline focus-visible:before:outline-2 focus-visible:before:outline-aqs-focus"
                  onClick={() => onChoose(filter)}>{name}</button> : <p className="break-words font-semibold">{name}</p>}
                <p className="text-xs tabular-nums text-aqs-ink-muted">{numberLabel(skuCount)} mã · tồn {numberLabel(onHandQty)}</p>
              </div>
              <span className="text-right font-semibold"><ValuationMoney value={onHandCostValue} /></span>
              <RevenueShare percent={sharePercent} />
            </div>
          </li>
        ))}
      </ul>
      {rows.length > 8 && <div className="border-t border-aqs-divider px-5 py-2">
        <Button size="sm" variant="quiet" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Thu gọn' : 'Xem tất cả'}
        </Button>
      </div>}
    </ManagementPanel>
  )
}

export function ValuationSkeleton() {
  return (
    <div role="status" aria-label="Đang tải báo cáo tồn kho" className="space-y-5">
      <div className={gridClass}>{kpiLabels.map((label) => <ManagementStatCard key={label} label={label} loading />)}</div>
      <ManagementPanel headingId="valuation-breakdown-loading" title="Vốn nằm ở đâu">
        <ManagementTableSkeleton rows={4} columns={3} />
      </ManagementPanel>
      <ManagementPanel headingId="valuation-list-loading" title="Danh sách hàng tồn">
        <ManagementTableSkeleton columns={4} />
      </ManagementPanel>
    </div>
  )
}
