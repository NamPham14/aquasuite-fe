import { useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, Download, RefreshCw } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../../iam/hooks/useAuth'
import { normalizeApiError } from '../../../shared/api/apiError.ts'
import { Button, Tooltip } from '../../../shared/ui/Button.tsx'
import { EmptyState, ErrorState, OPERATIONAL_TOAST_CLASS } from '../../../shared/ui/FeedbackStates.tsx'
import { ManagementPageHeader, ManagementPageShell, ManagementPanel } from '../../../shared/ui/ManagementPage.tsx'
import { ManagementTableSkeleton } from '../../../shared/ui/ManagementTable.tsx'
import { useExportRevenueReportMutation, useGetRevenueReportQuery } from '../api/dashboardApi.ts'
import {
  MAX_MONTH_RANGE_DAYS, presetRange, resolveRevenueView, revenueGranularity, triggerBlobDownload, validateRange,
  type DateRange, type RevenueRangePreset, type RevenueView,
} from '../lib/dashboardFormat.ts'
import type { ReportChannelFilter, ReportExportFormat, RevenueReportParams } from '../types/dashboard.types.ts'
import { RevenueInvoiceView } from './RevenueInvoiceView.tsx'
import { RevenueFilters, RevenueScope, RevenueSegments } from './RevenueReportParts.tsx'
import { RevenueSalesView } from './RevenueSalesView.tsx'

const VIEWS = [['sales', 'Bán hàng'], ['invoice', 'Hóa đơn & Thu tiền']] as const
const TOP_LIMIT = 50

export function RevenueReportView() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const view = resolveRevenueView(searchParams.get('view'), user?.roles ?? [])
  const [preset, setPreset] = useState<RevenueRangePreset>('month')
  const [range, setRange] = useState<DateRange>(() => presetRange('month'))
  const [draft, setDraft] = useState(range)
  const [channel, setChannel] = useState<ReportChannelFilter>('')
  const [exporting, setExporting] = useState<ReportExportFormat | null>(null)
  const rangeError = preset === 'custom' ? validateRange(draft, MAX_MONTH_RANGE_DAYS) : null
  const basis = view === 'sales' ? 'ORDER' : 'INVOICE'
  const params = useMemo<RevenueReportParams>(() => ({
    from: range.from,
    to: range.to,
    basis,
    channel: channel || undefined,
    granularity: revenueGranularity(range),
    topLimit: TOP_LIMIT,
  }), [range, basis, channel])

  // Keep the most recently visited request for each view subscribed while this page is mounted.
  const [visitedParams, setVisitedParams] = useState<Partial<Record<RevenueView, RevenueReportParams>>>({})
  if (visitedParams[view] !== params) setVisitedParams({ ...visitedParams, [view]: params })
  const salesParams = view === 'sales' ? params : visitedParams.sales
  const invoiceParams = view === 'invoice' ? params : visitedParams.invoice
  const salesQuery = useGetRevenueReportQuery(salesParams ?? {}, { skip: !salesParams })
  const invoiceQuery = useGetRevenueReportQuery(invoiceParams ?? {}, { skip: !invoiceParams })
  const query = view === 'sales' ? salesQuery : invoiceQuery
  const otherQuery = view === 'sales' ? invoiceQuery : salesQuery
  const data = query.currentData ?? query.data ?? otherQuery.data
  const updating = query.isFetching || query.isLoading
  const [exportReport] = useExportRevenueReportMutation()
  const canExport = Boolean(query.currentData) && !updating && !query.isError && !rangeError &&
    (preset !== 'custom' || draft.from === range.from && draft.to === range.to)

  function selectView(next: RevenueView) {
    if (searchParams.get('view') === next) return
    const updated = new URLSearchParams(searchParams)
    updated.set('view', next)
    setSearchParams(updated, { preventScrollReset: true })
  }

  function selectPreset(next: RevenueRangePreset) {
    setPreset(next)
    if (next === 'custom') {
      setDraft(range)
    } else {
      setRange(presetRange(next))
    }
  }

  function reset() {
    selectPreset('month')
    setChannel('')
  }

  async function handleExport(format: ReportExportFormat) {
    const report = query.currentData
    if (!canExport || !report || exporting) return
    setExporting(format)
    try {
      const file = await exportReport({
        format,
        from: report.period.from,
        to: report.period.to,
        granularity: report.period.granularity,
        basis,
        channel: report.filters.channel || undefined,
        topLimit: report.filters.topLimit,
      }).unwrap()
      triggerBlobDownload(file.blob, file.fileName)
      toast.success('Đã tải xuống ' + file.fileName, { className: OPERATIONAL_TOAST_CLASS })
    } catch (error) {
      toast.error(normalizeApiError(error).message, { className: OPERATIONAL_TOAST_CLASS })
    } finally {
      setExporting(null)
    }
  }

  const empty = data && data.summary.documentCount === 0 && data.summary.collectedCash === 0 && data.summary.refundedCash === 0
  const error = query.isError ? normalizeApiError(query.error) : null
  return (
    <ManagementPageShell className="min-w-0 max-w-[calc(100dvw-2rem)] max-sm:gap-3 sm:max-w-none">
      <ManagementPageHeader group="Báo cáo & Phân tích" breadcrumb="Báo cáo doanh thu" title="Báo cáo doanh thu"
        description="Doanh thu từ đơn đã xác nhận và tiền đã thu trong kỳ"
        actions={<>
          <Button size="sm" icon={<RefreshCw aria-hidden="true" />} disabled={updating} onClick={() => void query.refetch()}>
            Làm mới
          </Button>
          <RevenueExportMenu disabled={!canExport} updating={updating || !query.currentData} exporting={exporting} onExport={handleExport} />
        </>} />
      <RevenueSegments label="Góc nhìn báo cáo" options={VIEWS} value={view} onChange={selectView} />
      <RevenueFilters preset={preset} channel={channel} draft={draft} rangeError={rangeError} onPreset={selectPreset}
        onChannel={setChannel} onDraft={setDraft} onApply={() => { if (!rangeError) setRange(draft) }} onReset={reset} />
      {error ? (
        <ManagementPanel headingId="revenue-error" title="Báo cáo doanh thu">
          <ErrorState sectionLabel="Báo cáo doanh thu" title="Không tải được báo cáo doanh thu"
            message={error.message} retrying={updating} onRetry={() => void query.refetch()} />
        </ManagementPanel>
      ) : !data ? <RevenueSkeleton /> : (
        <>
          <RevenueScope data={data} updating={updating} />
          <div aria-busy={updating} className={'min-w-0 space-y-4' + (updating ? ' opacity-70' : '')}>
            {empty ? (
              <ManagementPanel headingId="revenue-empty" title="Kết quả trong kỳ">
                <EmptyState title="Không có phát sinh trong kỳ này" description="Chọn kỳ khác hoặc thay đổi kênh bán để xem kết quả." />
                <div className="flex flex-wrap justify-center gap-2 px-4 pb-5">
                  <Button size="sm" onClick={() => selectPreset('previousMonth')}>Xem tháng trước</Button>
                  {channel && <Button size="sm" variant="quiet" onClick={() => setChannel('')}>Bỏ lọc kênh</Button>}
                </div>
              </ManagementPanel>
            ) : data.period.basis === 'ORDER' ? <RevenueSalesView data={data} /> : <RevenueInvoiceView data={data} />}
          </div>
        </>
      )}
    </ManagementPageShell>
  )
}

function RevenueExportMenu({ disabled, updating, exporting, onExport }: {
  disabled: boolean
  updating: boolean
  exporting: ReportExportFormat | null
  onExport: (format: ReportExportFormat) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const expanded = open && !disabled && !exporting

  return (
    <div className="relative" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }} onKeyDown={(event) => {
      if (event.key !== 'Escape' || !expanded) return
      setOpen(false)
      trigger.current?.focus()
    }}>
      <Tooltip label={updating ? 'Đang cập nhật báo cáo…' : disabled ? 'Áp dụng bộ lọc để xuất báo cáo.' : 'Tải báo cáo theo phạm vi đang hiển thị.'}>
        <Button ref={trigger} variant="primary" size="sm" disabled={disabled} loading={exporting !== null}
          icon={<Download aria-hidden="true" />} aria-expanded={expanded} aria-controls={expanded ? id : undefined}
          onClick={() => setOpen(!open)}>
          Xuất báo cáo <ChevronDown aria-hidden="true" />
        </Button>
      </Tooltip>
      {expanded && (
        <div id={id} role="group" aria-label="Định dạng báo cáo"
          className="absolute right-0 top-full z-30 mt-1 grid w-36 gap-1 rounded-control border border-aqs-border bg-aqs-surface p-1 shadow-aqs-float">
          {([['xlsx', 'Excel'], ['pdf', 'PDF']] as const).map(([format, label]) => (
            <Button key={format} size="sm" variant="quiet" className="justify-start" onClick={() => {
              setOpen(false)
              trigger.current?.focus()
              void onExport(format)
            }}>{label}</Button>
          ))}
        </div>
      )}
    </div>
  )
}

function RevenueSkeleton() {
  return (
    <div role="status" aria-label="Đang tải báo cáo doanh thu" className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="space-y-3 rounded-card border border-aqs-border bg-aqs-surface p-4">
            <div className="aqs-animate-skeleton h-3 w-2/5 rounded bg-aqs-skeleton" />
            <div className="aqs-animate-skeleton h-7 w-1/2 rounded bg-aqs-skeleton" />
            <div className="aqs-animate-skeleton h-3 w-3/5 rounded bg-aqs-skeleton" />
          </div>
        ))}
      </div>
      <ManagementPanel headingId="revenue-loading-timeline" title="Theo thời gian"><ManagementTableSkeleton rows={3} columns={4} /></ManagementPanel>
      <ManagementPanel headingId="revenue-loading-analysis" title="Phân tích"><ManagementTableSkeleton rows={2} columns={3} /></ManagementPanel>
    </div>
  )
}
