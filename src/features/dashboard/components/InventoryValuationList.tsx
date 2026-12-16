import { ArrowDown, ArrowDownUp, ArrowUp } from 'lucide-react'
import { CodeChip, StatusBadge } from '../../../shared/ui/Badge.tsx'
import { Button } from '../../../shared/ui/Button.tsx'
import { EmptyState } from '../../../shared/ui/FeedbackStates.tsx'
import { ManagementPanel } from '../../../shared/ui/ManagementPage.tsx'
import { ManagementMobileList, ManagementPagination, ManagementTable } from '../../../shared/ui/ManagementTable.tsx'
import { INVENTORY_TABS, inventoryStatus, numberLabel, type InventoryTab } from '../lib/inventoryValuation.ts'
import type { InventoryValuationItem, InventoryValuationReport, InventoryValuationSortBy } from '../types/dashboard.types.ts'
import { ValuationMoney } from './InventoryValuationOverview.tsx'
import { RevenueSegments } from './RevenueReportParts.tsx'

const emptyTitles = {
  all: 'Không có hàng nào phù hợp',
  slow: 'Không có hàng chậm bán',
  low: 'Không có hàng sắp hết',
  out: 'Không có hàng hết',
}

const outboundHelp = 'Tính theo lần xuất kho giao hàng gần nhất'

function Details({ row }: { row: InventoryValuationItem }) {
  return (
    <details className="mt-1 text-xs text-aqs-ink-muted">
      <summary className="w-fit cursor-pointer rounded-control py-1 font-semibold text-aqs-accent-hover focus-visible:outline-2 focus-visible:outline-aqs-focus"
        aria-label={`Chi tiết mã ${row.sku}`}>Chi tiết</summary>
      <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 rounded-control bg-aqs-surface-subtle p-2 tabular-nums [&_dd]:break-words">
        <dt>Giá bán</dt><dd>{row.sellingPrice == null ? 'Chưa có giá bán' : <ValuationMoney value={row.sellingPrice} />}</dd>
        <dt>Giá trị bán</dt><dd><ValuationMoney value={row.retailValue} /></dd>
        <dt>Lãi dự kiến</dt><dd><ValuationMoney value={row.potentialGrossProfit} /></dd>
        <dt>Danh mục</dt><dd>{row.categoryName}</dd>
        <dt>Thương hiệu</dt><dd>{row.brandName}</dd>
        <dt>Tồn tối thiểu</dt><dd>{numberLabel(row.minimumQty)} {row.unit}</dd>
        <dt>Đang giữ</dt><dd>{numberLabel(row.reservedQty)} {row.unit}</dd>
      </dl>
    </details>
  )
}

function Product({ row, showWarehouses }: { row: InventoryValuationItem; showWarehouses: boolean }) {
  return (
    <div className="min-w-0">
      <p className="break-words font-bold text-aqs-ink">{row.productName}</p>
      <p className="break-words text-xs text-aqs-ink-muted">{[row.variantName, [row.color, row.size].filter(Boolean).join(' / ')].filter(Boolean).join(' · ')}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        <CodeChip className="max-w-full break-all tabular-nums">{row.sku}</CodeChip>
        {row.variantStatus !== 'ACTIVE' && <StatusBadge tone="neutral">Ngừng bán</StatusBadge>}
        {(row.sellingPrice == null || row.sellingPrice <= 0) && <StatusBadge tone="warning">Chưa có giá bán</StatusBadge>}
        {showWarehouses && <span className="break-all text-xs text-aqs-ink-muted">{row.warehouseCode}</span>}
      </div>
    </div>
  )
}

function Quantity({ row }: { row: InventoryValuationItem }) {
  return (
    <div className="tabular-nums">
      <p className="font-semibold text-aqs-ink">{numberLabel(row.onHandQty)} {row.unit}</p>
      {row.availableQty !== row.onHandQty && <p className="text-xs text-aqs-ink-muted">còn bán {numberLabel(row.availableQty)}</p>}
    </div>
  )
}

function Cost({ row }: { row: InventoryValuationItem }) {
  return (
    <div className="space-y-1">
      <p className="font-semibold text-aqs-ink"><ValuationMoney value={row.onHandCostValue} /></p>
      <p className="text-xs text-aqs-ink-muted">đơn giá <ValuationMoney value={row.unitCost} /></p>
      {row.onHandQty > 0 && row.unitCost <= 0 && <StatusBadge tone="warning">Chưa có giá vốn</StatusBadge>}
    </div>
  )
}

function Stock({ row }: { row: InventoryValuationItem }) {
  const { tone, label } = inventoryStatus(row)
  return <StatusBadge tone={tone}>{label}</StatusBadge>
}

function LastSale({ row }: { row: InventoryValuationItem }) {
  return (
    <div className="space-y-1 text-xs tabular-nums">
      <p title={outboundHelp}>{row.lastOutboundAt ? `${numberLabel(row.daysSinceLastOutbound)} ngày trước` : 'Chưa bán lần nào'}</p>
      {row.slowMoving && <StatusBadge tone="warning">Chậm bán</StatusBadge>}
    </div>
  )
}

const rowKey = (row: InventoryValuationItem) => row.inventoryId

export function InventoryValuationList({ data, tab, showWarehouses, loading, onTab, onSort, onPage, onClear }: {
  data: InventoryValuationReport
  tab: InventoryTab
  showWarehouses: boolean
  loading: boolean
  onTab: (tab: InventoryTab) => void
  onSort: (field: InventoryValuationSortBy) => void
  onPage: (page: number) => void
  onClear?: () => void
}) {
  const { content, ...paging } = data.items
  const { sortBy, direction, slowMovingDays } = data.filters

  function sortHeader(field: InventoryValuationSortBy, label: string, help?: string) {
    const active = sortBy === field
    const Icon = active ? direction === 'ASC' ? ArrowUp : ArrowDown : ArrowDownUp
    return (
      <Button size="sm" variant="quiet" className="max-w-full whitespace-normal px-1 text-xs" title={help}
        ref={(button) => {
          // The shared table owns the header cell, where assistive technology reads the sort state.
          button?.closest('th')?.setAttribute('aria-sort', !active ? 'none' : direction === 'ASC' ? 'ascending' : 'descending')
        }}
        onClick={() => onSort(field)}>
        {label}<Icon aria-hidden="true" className="h-3.5 w-3.5" />
      </Button>
    )
  }

  return (
    <ManagementPanel headingId="valuation-list-heading" title="Danh sách hàng tồn" busy={loading}
      headerActions={<RevenueSegments label="Danh sách hàng tồn" value={tab} options={INVENTORY_TABS} onChange={onTab} />}>
      {tab === 'slow' && <p className="border-b border-aqs-divider px-5 py-2 text-xs text-aqs-ink-muted">
        {sortBy === 'daysSinceLastOutbound' && 'Sắp xếp theo số ngày chưa bán; '}
        mã có nhãn Chậm bán là vượt ngưỡng <span className="tabular-nums">{slowMovingDays}</span> ngày
      </p>}
      {content.length === 0 ? (
        <div className="pb-4 text-center">
          <EmptyState title={emptyTitles[tab]} description=" " />
          {onClear && <Button size="sm" variant="secondary" onClick={onClear}>Bỏ lọc</Button>}
        </div>
      ) : (
        <>
          <div className="hidden sm:block">
            <ManagementTable labelledBy="valuation-list-heading" rowKey={rowKey} rows={content} emptyMessage={emptyTitles[tab]} wrapCells compact columns={[
              { key: 'sku', header: sortHeader('sku', 'Sản phẩm'), headerClassName: 'w-[32%]', cell: (row) => <>
                <Product row={row} showWarehouses={showWarehouses} /><Details row={row} />
              </> },
              { key: 'qty', header: sortHeader('onHandQty', 'Tồn'), headerClassName: 'w-[13%]', cell: (row) => <Quantity row={row} /> },
              { key: 'cost', header: sortHeader('onHandCostValue', 'Giá trị vốn'), headerClassName: 'w-[22%]', cell: (row) => <Cost row={row} /> },
              { key: 'last-sale', header: sortHeader('daysSinceLastOutbound', 'Bán gần nhất', outboundHelp), headerClassName: 'w-[17%]', cell: (row) => <LastSale row={row} /> },
              { key: 'stock', header: 'Trạng thái', cell: (row) => <Stock row={row} /> },
            ]} />
          </div>
          <ManagementMobileList breakpoint="sm" rowKey={rowKey} rows={content} emptyMessage={emptyTitles[tab]} renderRow={(row) => (
            <div className="space-y-2 text-sm">
              <Product row={row} showWarehouses={showWarehouses} />
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
                <div><span className="text-xs text-aqs-ink-muted">Tồn</span><Quantity row={row} /></div>
                <div><span className="text-xs text-aqs-ink-muted">Giá trị vốn</span><Cost row={row} /></div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2"><Stock row={row} /><LastSale row={row} /></div>
              <Details row={row} />
            </div>
          )} />
        </>
      )}
      {paging.totalElements > 0 && <ManagementPagination page={paging.page} totalPages={paging.totalPages}
        totalElements={paging.totalElements} shownCount={content.length} noun="mã hàng" disabled={loading} onPageChange={onPage} />}
    </ManagementPanel>
  )
}

