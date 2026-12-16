import { useId, type KeyboardEvent, type ReactNode } from 'react'
import { Info } from 'lucide-react'
import { formatVnd } from '../../../shared/lib/money.ts'
import { StatusBadge } from '../../../shared/ui/Badge.tsx'
import { Button, Tooltip } from '../../../shared/ui/Button.tsx'
import { ManagementSelect, filterControlClass } from '../../../shared/ui/ManagementPage.tsx'
import { ManagementMobileList, ManagementTable, type ManagementTableColumn } from '../../../shared/ui/ManagementTable.tsx'
import {
  cashGrowthPercent, CHANNELS, channelLabel, formatDate, formatMoneyShort, formatPercent, formatSharePercent,
  type DateRange, type RevenueRangePreset,
} from '../lib/dashboardFormat.ts'
import type { ReportChannelFilter, RevenueReport, RevenueReportSummary } from '../types/dashboard.types.ts'

export function RevenueSegments<T extends string>({
  label, value, options, onChange,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
}) {
  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    if (index < 0) return
    const direction = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[event.key]
    if (direction == null && event.key !== 'Home' && event.key !== 'End') return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
      (index + (direction ?? 0) + buttons.length) % buttons.length
    buttons[next]?.focus()
    const option = options[next]
    if (option) onChange(option[0])
  }

  return (
    <div role="group" aria-label={label} onKeyDown={handleKey}
      className="inline-flex min-w-0 flex-wrap gap-0.5 rounded-control border border-aqs-border bg-aqs-surface-subtle p-0.5">
      {options.map(([id, text]) => (
        <Button key={id} size="sm" variant="quiet" aria-pressed={value === id}
          className="min-h-9 aria-pressed:border-aqs-accent-border-strong aria-pressed:bg-aqs-accent-soft aria-pressed:font-bold aria-pressed:text-aqs-accent-ink aria-pressed:hover:bg-aqs-accent-soft"
          onClick={() => onChange(id)}>
          {text}
        </Button>
      ))}
    </div>
  )
}

const PRESETS = [
  ['today', 'Hôm nay'], ['7d', '7 ngày'], ['month', 'Tháng này'],
  ['previousMonth', 'Tháng trước'], ['custom', 'Tùy chọn'],
] as const

export function RevenueFilters({
  preset, channel, draft, rangeError, onPreset, onChannel, onDraft, onApply, onReset,
}: {
  preset: RevenueRangePreset
  channel: ReportChannelFilter
  draft: DateRange
  rangeError: string | null
  onPreset: (value: RevenueRangePreset) => void
  onChannel: (value: ReportChannelFilter) => void
  onDraft: (value: DateRange) => void
  onApply: () => void
  onReset: () => void
}) {
  const id = useId()

  return (
    <section aria-label="Bộ lọc báo cáo" className="space-y-3 rounded-card border border-aqs-border bg-aqs-surface p-3 sm:p-4">
      <div className="flex flex-wrap items-end gap-3">
        <RevenueSegments label="Kỳ báo cáo" value={preset} options={PRESETS} onChange={onPreset} />
        <ManagementSelect id={id + '-channel'} label="Kênh bán" value={channel}
          onChange={(value) => onChannel(value as ReportChannelFilter)}>
          <option value="">Tất cả kênh</option>
          {Object.entries(CHANNELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </ManagementSelect>
        {(preset !== 'month' || channel !== '') && (
          <Button size="sm" variant="quiet" onClick={onReset}>Đặt lại</Button>
        )}
      </div>
      {preset === 'custom' && (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); onApply() }}>
          {([['from', 'Từ ngày'], ['to', 'Đến ngày']] as const).map(([field, label]) => (
            <div key={field} className="min-w-0">
              <label htmlFor={id + field} className="mb-1.5 block text-xs font-semibold text-aqs-ink-muted">{label}</label>
              <input id={id + field} type="date" value={draft[field]} className={filterControlClass}
                aria-invalid={Boolean(rangeError)} aria-describedby={rangeError ? id + '-error' : undefined}
                onChange={(event) => onDraft({ ...draft, [field]: event.target.value })} />
            </div>
          ))}
          <Button type="submit" variant="primary" disabled={Boolean(rangeError)}>Áp dụng</Button>
        </form>
      )}
      {rangeError && (
        <p id={id + '-error'} role="alert" className="rounded-control border border-aqs-warning-border bg-aqs-warning-soft px-3 py-2 text-sm text-aqs-warning-ink">
          {rangeError}
        </p>
      )}
    </section>
  )
}

function periodText(from: string, to: string) {
  const begin = formatDate(from)
  const end = formatDate(to)
  if (from === to) return end
  return (from.slice(0, 4) === to.slice(0, 4) ? begin.slice(0, 5) : begin) + ' – ' + end
}

export function RevenueScope({ data, updating }: { data: RevenueReport; updating: boolean }) {
  const { period, filters, summary } = data
  return (
    <div className="space-y-1 text-sm text-aqs-ink-muted" aria-live="polite">
      <p className="tabular-nums">
        <span className="font-semibold text-aqs-ink">{periodText(period.from, period.to)}</span>
        {' · so với '}{periodText(period.previousFrom, period.previousTo)}
        {' · Kênh: '}{channelLabel(filters.channel)}
        {updating && <span className="font-semibold">{' · Đang cập nhật…'}</span>}
      </p>
      <p className="text-xs">
        {summary.refundedCash > 0
          ? 'Số liệu kỳ đã qua có thể thay đổi khi đơn được xác nhận hoặc khoản hoàn được chi sau đó.'
          : 'Số liệu kỳ đã qua có thể thay đổi khi đơn được xác nhận sau đó.'}
      </p>
    </div>
  )
}

function Growth({ percent }: { percent: number | null }) {
  if (percent == null) return <span>Chưa có số kỳ trước để so sánh</span>
  const flat = Math.abs(percent) < 0.5
  const direction = flat ? '' : percent > 0 ? '▲ ' : '▼ '
  return (
    <StatusBadge tone={flat ? 'neutral' : percent > 0 ? 'positive' : 'danger'}>
      <span className="tabular-nums" aria-label={(flat ? 'Ổn định, ' : percent > 0 ? 'Tăng ' : 'Giảm ') + formatPercent(percent)}>
        {direction}{formatPercent(percent)}
      </span>
    </StatusBadge>
  )
}

export function RevenueKpis({ children }: { children: ReactNode }) {
  return <section aria-label="Chỉ số trong kỳ" className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-3">{children}</section>
}

export function RevenueKpi({
  label, value, unit, percent, detail, help, negative = false, money,
}: {
  label: string
  value: string
  unit?: string
  percent: number | null
  detail: ReactNode
  help: string
  negative?: boolean
  money?: number
}) {
  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-card border border-aqs-border bg-aqs-surface p-4">
      <div className="flex items-center gap-2 text-sm font-semibold text-aqs-ink-muted">
        <h2>{label}</h2>
        <Tooltip label={help} side="bottom">
          <Button variant="quiet" size="sm" className="min-h-7 px-1.5" aria-label={'Cách tính ' + label.toLowerCase()}>
            <Info aria-hidden="true" />
          </Button>
        </Tooltip>
      </div>
      <p title={money == null ? undefined : formatVnd(money)}
        className={'break-words text-2xl font-bold tabular-nums xl:text-3xl ' + (negative ? 'text-aqs-danger' : 'text-aqs-ink')}>
        {value}{unit && <span className="ml-1.5 text-sm font-medium text-aqs-ink-muted">{unit}</span>}
      </p>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-aqs-ink-muted">
        <Growth percent={percent} />
        <span>{detail}</span>
      </div>
    </article>
  )
}

export function CashKpi({ summary, channel }: { summary: RevenueReportSummary; channel: string | null }) {
  const { netCash, previousNetCash, refundedCash } = summary
  const help = [
    'Tiền khách trả đã được xác minh trong kỳ, theo ngày giao dịch.',
    refundedCash > 0 ? 'Đã trừ tiền hoàn khách.' : '',
    channel ? 'Không gồm phiếu thu không gắn đơn hàng (ví dụ thu công nợ).' : '',
  ].filter(Boolean).join(' ')
  return (
    <RevenueKpi label="Tiền đã thu" value={netCash < 0 ? '−' + formatMoneyShort(-netCash) : formatMoneyShort(netCash)}
      money={netCash} negative={netCash < 0} percent={cashGrowthPercent(netCash, previousNetCash)}
      detail={refundedCash > 0 ? 'Đã trừ hoàn khách ' + formatMoneyShort(refundedCash) : 'Kỳ trước ' + formatMoneyShort(previousNetCash)}
      help={help} />
  )
}

export function RevenueShare({ percent }: { percent: number }) {
  return (
    <span className="inline-flex w-20 max-w-full flex-col items-end gap-1 tabular-nums">
      {formatSharePercent(percent)}
      <span aria-hidden="true" className="block h-1.5 w-full overflow-hidden rounded-full bg-aqs-surface-hover">
        <span className="block h-full rounded-full bg-aqs-accent" style={{ width: Math.min(100, Math.max(0, percent)) + '%' }} />
      </span>
    </span>
  )
}

export interface RevenueAnalysisItem {
  id: string
  name: ReactNode
  mobileName: string
  amount: number
  count: number
  share?: number
  rank?: number
}

export function RevenueAnalysisTable({
  rows, headingId, countLabel, moneyLabel, showShare = true, countFirst = false,
}: {
  rows: RevenueAnalysisItem[]
  headingId: string
  countLabel: string
  moneyLabel: string
  showShare?: boolean
  countFirst?: boolean
}) {
  const columns: ManagementTableColumn<RevenueAnalysisItem>[] = []
  if (!showShare) columns.push({ key: 'rank', header: 'Hạng', cell: (row) => row.rank })
  const amount: ManagementTableColumn<RevenueAnalysisItem> = {
    key: 'amount', header: moneyLabel, align: 'right', cell: (row) => formatVnd(row.amount),
    cellClassName: 'tabular-nums font-semibold text-aqs-ink',
  }
  const count: ManagementTableColumn<RevenueAnalysisItem> = {
    key: 'count', header: countLabel, align: 'right', cell: (row) => row.count.toLocaleString('vi-VN'),
    cellClassName: 'tabular-nums',
  }
  columns.push(
    { key: 'name', header: 'Tên', cell: (row) => row.name, cellClassName: 'font-semibold text-aqs-ink' },
    ...(countFirst ? [count, amount] : [amount, count]),
  )
  if (showShare) columns.push({ key: 'share', header: 'Tỷ trọng', align: 'right', cell: (row) => <RevenueShare percent={row.share ?? 0} /> })
  const empty = 'Không có dữ liệu phân tích trong kỳ.'
  return (
    <>
      <div className="hidden md:block">
        <ManagementTable labelledBy={headingId} rows={rows} columns={columns} rowKey={(row) => row.id} emptyMessage={empty} wrapCells compact />
      </div>
      <ManagementMobileList rows={rows} rowKey={(row) => row.id} emptyMessage={empty} renderRow={(row) => (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-sm">
          <span className="break-words font-semibold text-aqs-ink">{row.mobileName}</span>
          <span className="text-right font-semibold tabular-nums text-aqs-ink">{formatVnd(row.amount)}</span>
          <span className="col-start-2 text-right text-xs tabular-nums text-aqs-ink-muted">{countLabel} {row.count.toLocaleString('vi-VN')}</span>
        </div>
      )} />
    </>
  )
}
