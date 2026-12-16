import { useState } from 'react'
import { formatVnd } from '../../../shared/lib/money.ts'
import { ManagementPanel } from '../../../shared/ui/ManagementPage.tsx'
import { channelLabel, formatMoneyShort, formatRevenueBucket, ITEM_VALUE_NOTE, PERIOD_UNITS } from '../lib/dashboardFormat.ts'
import type { RevenueReport, RevenueTrendPoint } from '../types/dashboard.types.ts'
import {
  CashKpi, RevenueAnalysisTable, RevenueKpi,
  RevenueKpis, RevenueSegments, type RevenueAnalysisItem,
} from './RevenueReportParts.tsx'
import { RevenueTrendChart } from './RevenueTrendChart.tsx'

const TIMELINE_VIEWS = [['table', 'Bảng'], ['chart', 'Biểu đồ']] as const
const DIMENSIONS = [['channel', 'Kênh bán'], ['orderType', 'Loại đơn'], ['category', 'Danh mục']] as const
const ORDER_TYPES: Record<string, string> = { RETAIL: 'Bán lẻ', PROJECT: 'Công trình' }

type TimelineView = (typeof TIMELINE_VIEWS)[number][0]
type Dimension = (typeof DIMENSIONS)[number][0]

const TABLE_COLUMNS = [
  { label: 'Số HĐ', read: (row: RevenueTrendPoint) => row.documentCount, format: (value: number) => value.toLocaleString('vi-VN') },
  { label: 'Tiền hóa đơn', read: (row: RevenueTrendPoint) => row.revenue, format: formatVnd },
  { label: 'Đã thu', read: (row: RevenueTrendPoint) => row.collectedCash, format: formatVnd },
]

const REFUND_COLUMNS = [
  { label: 'Hoàn khách', read: (row: RevenueTrendPoint) => row.refundedCash, format: formatVnd },
  { label: 'Thực thu', read: (row: RevenueTrendPoint) => row.collectedCash - row.refundedCash, format: formatVnd },
]

export function RevenueInvoiceView({ data }: { data: RevenueReport }) {
  const [timelineView, setTimelineView] = useState<TimelineView>('table')
  const { summary, filters, period, trend } = data

  return (
    <>
      <RevenueKpis>
        <RevenueKpi label="Tiền hóa đơn đã phát hành" value={formatMoneyShort(summary.primaryRevenue)} money={summary.primaryRevenue}
          percent={summary.revenueGrowthPercent} detail={'Kỳ trước ' + formatMoneyShort(summary.previousPrimaryRevenue)}
          help="Tính theo ngày phát hành hóa đơn." />
        <RevenueKpi label="Số hóa đơn" value={summary.documentCount.toLocaleString('vi-VN')} unit="HĐ"
          percent={summary.documentCountGrowthPercent} detail={'TB ' + formatMoneyShort(summary.averageDocumentValue) + ' / hóa đơn'}
          help="Đếm số hóa đơn theo ngày phát hành." />
        <CashKpi summary={summary} channel={filters.channel} />
      </RevenueKpis>
      <p className="text-xs leading-relaxed text-aqs-ink-muted">
        Tham khảo cùng kỳ: {summary.confirmedOrderCount.toLocaleString('vi-VN')} đơn đã xác nhận, trị giá{' '}
        <span title={formatVnd(summary.confirmedOrderRevenue)} className="tabular-nums">{formatMoneyShort(summary.confirmedOrderRevenue)}</span>{' '}
        (theo ngày đặt). Số này có thể khác tiền hóa đơn vì hóa đơn có thể phát hành ở kỳ khác.
      </p>

      <ManagementPanel headingId="invoice-timeline" title={'Chi tiết theo ' + PERIOD_UNITS[period.granularity]}
        headerActions={<RevenueSegments label="Cách xem chi tiết hóa đơn" options={TIMELINE_VIEWS} value={timelineView} onChange={setTimelineView} />}>
        {timelineView === 'table'
          ? <InvoiceTimelineTable data={data} />
          : <RevenueTrendChart points={trend} granularity={period.granularity} metric="revenue"
              label="Tiền hóa đơn" documentLabel="Số hóa đơn" />}
      </ManagementPanel>

      <InvoiceAnalysis data={data} />
    </>
  )
}

function InvoiceTimelineTable({ data }: { data: RevenueReport }) {
  const { trend, period } = data
  const columns = trend.some((row) => row.refundedCash > 0) ? [...TABLE_COLUMNS, ...REFUND_COLUMNS] : TABLE_COLUMNS

  return (
    <div role="region" aria-labelledby="invoice-timeline" tabIndex={0}
      className="max-h-[28rem] max-w-full overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-aqs-focus">
      <table aria-labelledby="invoice-timeline" className="min-w-full border-separate border-spacing-0 whitespace-nowrap text-sm tabular-nums text-aqs-ink">
        <thead className="sticky top-0 z-20 bg-aqs-accent-ink text-xs font-semibold text-white">
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-aqs-accent-ink px-3 py-3 text-left">Mốc</th>
            {columns.map((column) => <th key={column.label} scope="col" className="px-3 py-3 text-right">{column.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {trend.map((row) => (
            <tr key={row.bucketStart} className="group hover:bg-aqs-surface-subtle">
              <th scope="row" className="sticky left-0 z-10 border-b border-aqs-divider bg-aqs-surface px-3 py-2.5 text-left font-medium group-hover:bg-aqs-surface-subtle">
                {formatRevenueBucket(row.label, row.bucketStart, period.granularity)}
              </th>
              {columns.map((column) => {
                const value = column.read(row)
                return <td key={column.label} className={'border-b border-aqs-divider px-3 py-2.5 text-right ' + (value < 0 ? 'text-aqs-danger' : '')}>{column.format(value)}</td>
              })}
            </tr>
          ))}
        </tbody>
        <tfoot className="sticky bottom-0 z-20 bg-aqs-accent-soft font-bold text-aqs-accent-ink">
          <tr>
            <th scope="row" className="sticky left-0 z-10 border-t-2 border-aqs-accent-border-strong bg-aqs-accent-soft px-3 py-3 text-left">Tổng cộng</th>
            {columns.map((column) => {
              const total = trend.reduce((sum, row) => sum + column.read(row), 0)
              return <td key={column.label} className={'border-t-2 border-aqs-accent-border-strong px-3 py-3 text-right ' + (total < 0 ? 'text-aqs-danger' : '')}>{column.format(total)}</td>
            })}
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function InvoiceAnalysis({ data }: { data: RevenueReport }) {
  const [dimension, setDimension] = useState<Dimension>('channel')
  const rows: RevenueAnalysisItem[] = dimension === 'channel'
    ? data.byChannel.map((row) => ({
        id: row.channel, name: channelLabel(row.channel), mobileName: channelLabel(row.channel),
        amount: row.revenue, count: row.documentCount, share: row.sharePercent,
      }))
    : dimension === 'orderType'
      ? data.byOrderType.map((row) => ({
          id: row.orderType, name: ORDER_TYPES[row.orderType] ?? 'Loại khác', mobileName: ORDER_TYPES[row.orderType] ?? 'Loại khác',
          amount: row.revenue, count: row.documentCount, share: row.sharePercent,
        }))
      : data.byCategory.map((row) => ({
          id: row.categoryId, name: row.categoryName, mobileName: row.categoryName,
          amount: row.revenue, count: row.documentCount, share: row.sharePercent,
        }))

  return (
    <ManagementPanel headingId="invoice-analysis" title="Phân tích hóa đơn"
      description={dimension === 'category' ? ITEM_VALUE_NOTE : undefined}
      headerActions={<RevenueSegments label="Nhóm phân tích hóa đơn" options={DIMENSIONS} value={dimension} onChange={setDimension} />}>
      {dimension === 'channel' && data.filters.channel
        ? <p className="p-4 text-sm text-aqs-ink-muted">Đang xem riêng kênh {channelLabel(data.filters.channel)}</p>
        : <RevenueAnalysisTable rows={rows} headingId="invoice-analysis" countLabel="Số HĐ" moneyLabel="Tiền" countFirst />}
    </ManagementPanel>
  )
}
