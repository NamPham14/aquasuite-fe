import { useState } from 'react'
import { formatVnd } from '../../../shared/lib/money.ts'
import { CodeChip } from '../../../shared/ui/Badge.tsx'
import { Button } from '../../../shared/ui/Button.tsx'
import { ManagementPanel } from '../../../shared/ui/ManagementPage.tsx'
import { ManagementTable, type ManagementTableColumn } from '../../../shared/ui/ManagementTable.tsx'
import { channelLabel, formatMoneyShort, formatRevenueBucket, ITEM_VALUE_NOTE, PERIOD_UNITS } from '../lib/dashboardFormat.ts'
import type { RevenueReport, RevenueTrendPoint } from '../types/dashboard.types.ts'
import {
  CashKpi, RevenueAnalysisTable, RevenueKpi,
  RevenueKpis, RevenueSegments, RevenueShare, type RevenueAnalysisItem,
} from './RevenueReportParts.tsx'
import { RevenueTrendChart, type RevenueChartMetric } from './RevenueTrendChart.tsx'

const METRICS = [['revenue', 'Doanh thu'], ['netCash', 'Tiền đã thu']] as const
const RANKINGS = [['products', 'Sản phẩm'], ['categories', 'Danh mục'], ['brands', 'Thương hiệu']] as const
type Ranking = (typeof RANKINGS)[number][0]

export function RevenueSalesView({ data }: { data: RevenueReport }) {
  const [metric, setMetric] = useState<RevenueChartMetric>('revenue')
  const [showTable, setShowTable] = useState(false)
  const { summary, period, filters, trend } = data
  const columns: ManagementTableColumn<RevenueTrendPoint>[] = [
    { key: 'period', header: 'Mốc', cell: (row) => formatRevenueBucket(row.label, row.bucketStart, period.granularity) },
    { key: 'count', header: 'Số đơn', align: 'right', cell: (row) => row.documentCount.toLocaleString('vi-VN'), cellClassName: 'tabular-nums' },
    { key: 'revenue', header: 'Doanh thu', align: 'right', cell: (row) => formatVnd(row.revenue), cellClassName: 'tabular-nums' },
    { key: 'cash', header: 'Tiền đã thu', align: 'right', cell: (row) => formatVnd(row.collectedCash - row.refundedCash), cellClassName: 'tabular-nums' },
  ]

  return (
    <>
      <RevenueKpis>
        <RevenueKpi label="Doanh thu" value={formatMoneyShort(summary.primaryRevenue)} money={summary.primaryRevenue}
          percent={summary.revenueGrowthPercent} detail={'Kỳ trước ' + formatMoneyShort(summary.previousPrimaryRevenue)}
          help={'Trước chiết khấu ' + formatVnd(summary.grossOrderSales) + ' · Chiết khấu ' + formatVnd(summary.orderDiscountAmount) + ' · Tính theo ngày đặt đơn.'} />
        <RevenueKpi label="Số đơn" value={summary.documentCount.toLocaleString('vi-VN')} unit="đơn"
          percent={summary.documentCountGrowthPercent} detail={'TB ' + formatMoneyShort(summary.averageDocumentValue) + ' / đơn'}
          help="Đơn đã xác nhận, tính theo ngày đặt đơn." />
        <CashKpi summary={summary} channel={filters.channel} />
      </RevenueKpis>

      <ManagementPanel headingId="sales-timeline" title={'Doanh thu theo ' + PERIOD_UNITS[period.granularity]}
        headerActions={<div className="flex min-w-0 flex-wrap items-center gap-2">
          {!showTable && <RevenueSegments label="Chỉ số biểu đồ" options={METRICS} value={metric} onChange={setMetric} />}
          <Button size="sm" variant="quiet" aria-pressed={showTable} onClick={() => setShowTable(!showTable)}>
            {showTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}
          </Button>
        </div>}>
        {showTable ? (
          <ManagementTable labelledBy="sales-timeline" rows={trend} columns={columns}
            rowKey={(row) => row.bucketStart} emptyMessage="Không có dữ liệu theo thời gian." wrapCells compact />
        ) : (
          <RevenueTrendChart key={metric} points={trend} granularity={period.granularity} metric={metric}
            label={metric === 'revenue' ? 'Doanh thu' : 'Tiền đã thu'} documentLabel="Số đơn" />
        )}
      </ManagementPanel>

      <div className="grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <ManagementPanel headingId="sales-channels" title="Bán qua kênh nào">
          {filters.channel ? (
            <p className="p-4 text-sm text-aqs-ink-muted">Đang xem riêng kênh {channelLabel(filters.channel)}</p>
          ) : data.byChannel.length ? (
            <ul className="divide-y divide-aqs-divider px-4">
              {data.byChannel.map((row) => (
                <li key={row.channel} className="flex min-w-0 items-start justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="break-words font-semibold text-aqs-ink">{channelLabel(row.channel)}</p>
                    <p className="text-xs tabular-nums text-aqs-ink-muted">{row.documentCount.toLocaleString('vi-VN')} đơn</p>
                  </div>
                  <div className="min-w-0 text-right">
                    <p className="break-words font-semibold tabular-nums text-aqs-ink">{formatVnd(row.revenue)}</p>
                    <span className="text-xs text-aqs-ink-muted"><RevenueShare percent={row.sharePercent} /></span>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="p-4 text-sm text-aqs-ink-muted">Không có doanh thu theo kênh trong kỳ.</p>}
        </ManagementPanel>
        <BestSelling data={data} />
      </div>
    </>
  )
}

function BestSelling({ data }: { data: RevenueReport }) {
  const [ranking, setRanking] = useState<Ranking>('products')
  const [expanded, setExpanded] = useState(false)
  const rows: RevenueAnalysisItem[] = ranking === 'products'
    ? data.topProducts.slice(0, expanded ? 50 : 10).map((row, index) => ({
        id: row.variantId,
        name: <span className="flex flex-col items-start gap-1">
          <span>{row.productName}</span>
          {row.variantName && <span className="text-xs font-normal text-aqs-ink-muted">{row.variantName}</span>}
          <CodeChip>{row.sku}</CodeChip>
        </span>,
        mobileName: [row.productName, row.variantName].filter(Boolean).join(' · '),
        count: row.quantitySold, amount: row.revenue, rank: index + 1,
      }))
    : ranking === 'categories'
      ? data.byCategory.map((row) => ({
          id: row.categoryId, name: row.categoryName, mobileName: row.categoryName,
          count: row.quantitySold, amount: row.revenue, share: row.sharePercent,
        }))
      : data.byBrand.map((row) => ({
          id: row.brandId ?? row.brandCode, name: row.brandName, mobileName: row.brandName,
          count: row.quantitySold, amount: row.revenue, share: row.sharePercent,
        }))

  return (
    <ManagementPanel headingId="sales-rankings" title="Bán tốt nhất" description={ITEM_VALUE_NOTE}
      headerActions={<RevenueSegments label="Nhóm bán tốt nhất" options={RANKINGS} value={ranking} onChange={setRanking} />}>
      <RevenueAnalysisTable rows={rows} headingId="sales-rankings" countLabel="Số lượng" moneyLabel="Doanh thu" showShare={ranking !== 'products'} />
      {ranking === 'products' && data.topProducts.length > 10 && (
        <div className="border-t border-aqs-border px-4 py-2">
          <Button size="sm" variant="quiet" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Thu gọn' : 'Xem thêm'}
          </Button>
        </div>
      )}
    </ManagementPanel>
  )
}
