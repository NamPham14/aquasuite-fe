import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { formatVnd } from '../../../shared/lib/money.ts'
import { formatMoneyShort, formatTrendAxisLabel, niceAxis } from '../lib/dashboardFormat.ts'
import type { ReportGranularity, ReportRevenueBasis, RevenueTrendPoint } from '../types/dashboard.types.ts'

const HEIGHT = 270
const MARGIN = { top: 14, right: 56, bottom: 28, left: 60 }
const REVENUE_COLOR = 'var(--color-aqs-chart-orders)'
const CASH_COLOR = 'var(--color-aqs-chart-cash)'

/** Biểu đồ đường so sánh doanh thu chính và tiền thực thu theo ngày/tuần/tháng. */
export function RevenueTrendChart({
  points,
  granularity,
  basis,
}: {
  points: RevenueTrendPoint[]
  granularity: ReportGranularity
  basis: ReportRevenueBasis
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(760)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => setWidth(Math.max(280, Math.round(el.clientWidth || 760)))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const n = points.length
  const maxValue = Math.max(0, ...points.map((p) => Math.max(p.revenue, p.collectedCash)))
  const { top, step } = niceAxis(maxValue)
  const plotW = width - MARGIN.left - MARGIN.right
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom
  const x = (i: number) => MARGIN.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW)
  const y = (v: number) => MARGIN.top + (1 - v / top) * plotH

  const ticks: number[] = []
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v)

  const labelEvery = n <= 8 ? 1 : width < 520 ? Math.ceil(n / 4) : width < 820 ? Math.ceil(n / 7) : Math.ceil(n / 10)
  const line = (key: 'revenue' | 'collectedCash') =>
    points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[key]).toFixed(1)}`).join(' ')
  const area = n
    ? `M${x(0)} ${y(0)} ${points.map((p, i) => `L${x(i).toFixed(1)} ${y(p.collectedCash).toFixed(1)}`).join(' ')} L${x(n - 1)} ${y(0)}Z`
    : ''

  const last = points[n - 1]
  let revLabelY = last ? y(last.revenue) : 0
  let cashLabelY = last ? y(last.collectedCash) : 0
  if (last && Math.abs(revLabelY - cashLabelY) < 14) {
    const mid = (revLabelY + cashLabelY) / 2
    const revAbove = last.revenue >= last.collectedCash
    revLabelY = mid + (revAbove ? -8 : 8)
    cashLabelY = mid + (revAbove ? 8 : -8)
  }

  function onPointerMove(event: PointerEvent<SVGRectElement>) {
    if (n === 0) return
    const rect = event.currentTarget.ownerSVGElement?.getBoundingClientRect()
    if (!rect || rect.width === 0) return
    const px = ((event.clientX - rect.left) * width) / rect.width
    const index = n <= 1 ? 0 : Math.round(((px - MARGIN.left) / plotW) * (n - 1))
    setHover(Math.max(0, Math.min(n - 1, index)))
  }

  const hovered = hover != null ? points[hover] : null
  const tooltipLeft = hover != null ? x(hover) + 14 : 0
  const flipTooltip = tooltipLeft + 215 > width
  const primaryLabel = basis === 'INVOICE' ? 'Doanh thu hóa đơn' : 'Doanh thu đơn hàng'

  return (
    <div ref={wrapRef} className="relative">
      <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-aqs-ink-muted" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-[3px] w-3.5 rounded-sm" style={{ background: REVENUE_COLOR }} />
          {primaryLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-[3px] w-3.5 rounded-sm" style={{ background: CASH_COLOR }} />
          Tiền thực thu
        </span>
      </div>

      <svg
        role="img"
        aria-label={`Biểu đồ ${primaryLabel} và tiền thực thu, ${n} mốc thời gian`}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        width="100%"
        height={HEIGHT}
        className="block overflow-visible font-aqs-sans"
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(v)} y2={y(v)} stroke="var(--color-aqs-divider)" strokeWidth={1} />
            <text x={MARGIN.left - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--color-aqs-ink-faint)">
              {formatMoneyShort(v)}
            </text>
          </g>
        ))}

        {points.map((p, i) =>
          i % labelEvery === 0 || i === n - 1 ? (
            <text key={p.label} x={x(i)} y={HEIGHT - 6} textAnchor="middle" fontSize={11} fill="var(--color-aqs-ink-faint)">
              {formatTrendAxisLabel(p.label, p.bucketStart, granularity)}
            </text>
          ) : null,
        )}

        {n > 0 && (
          <>
            <path d={area} fill={CASH_COLOR} fillOpacity={0.08} />
            <path d={line('revenue')} fill="none" stroke={REVENUE_COLOR} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
            <path d={line('collectedCash')} fill="none" stroke={CASH_COLOR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(n - 1)} cy={y(last.revenue)} r={4} fill={REVENUE_COLOR} stroke="var(--color-aqs-surface)" strokeWidth={2} />
            <circle cx={x(n - 1)} cy={y(last.collectedCash)} r={4} fill={CASH_COLOR} stroke="var(--color-aqs-surface)" strokeWidth={2} />
            <text x={x(n - 1) + 8} y={revLabelY + 4} fontSize={11} fontWeight={600} fill="var(--color-aqs-ink-muted)">D.Thu</text>
            <text x={x(n - 1) + 8} y={cashLabelY + 4} fontSize={11} fontWeight={600} fill="var(--color-aqs-ink-muted)">Thu</text>
          </>
        )}

        {hovered && hover != null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={MARGIN.top} y2={HEIGHT - MARGIN.bottom} stroke="var(--color-aqs-border-strong)" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(hovered.revenue)} r={4.5} fill={REVENUE_COLOR} stroke="var(--color-aqs-surface)" strokeWidth={2} />
            <circle cx={x(hover)} cy={y(hovered.collectedCash)} r={4.5} fill={CASH_COLOR} stroke="var(--color-aqs-surface)" strokeWidth={2} />
          </g>
        )}

        <rect
          x={MARGIN.left}
          y={MARGIN.top}
          width={Math.max(plotW, 0)}
          height={plotH}
          fill="transparent"
          onPointerMove={onPointerMove}
          onPointerLeave={() => setHover(null)}
        />
      </svg>

      {hovered && hover != null && (
        <div
          className="pointer-events-none absolute top-10 z-10 min-w-[210px] rounded-control border border-aqs-border-strong bg-aqs-surface px-3 py-2 text-xs shadow-aqs-float"
          style={flipTooltip ? { right: Math.max(8, width - x(hover) + 14) } : { left: tooltipLeft }}
        >
          <p className="mb-1.5 font-bold text-aqs-ink">{hovered.label}</p>
          <p className="flex justify-between gap-3 text-aqs-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-2 w-2 rounded-full" style={{ background: REVENUE_COLOR }} />
              {primaryLabel}
            </span>
            <b className="font-semibold tabular-nums text-aqs-ink">{formatVnd(hovered.revenue)}</b>
          </p>
          <p className="flex justify-between gap-3 text-aqs-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-2 w-2 rounded-full" style={{ background: CASH_COLOR }} />
              Tiền thực thu
            </span>
            <b className="font-semibold tabular-nums text-aqs-ink">{formatVnd(hovered.collectedCash)}</b>
          </p>
          <p className="flex justify-between gap-3 text-aqs-ink-muted">
            <span>Hóa đơn ISSUED</span>
            <b className="font-semibold tabular-nums text-aqs-ink">{formatVnd(hovered.invoicedRevenue)}</b>
          </p>
          {hovered.refundedCash > 0 && (
            <p className="flex justify-between gap-3 text-aqs-ink-muted">
              <span>Hoàn khách</span>
              <b className="font-semibold tabular-nums text-aqs-danger">{formatVnd(hovered.refundedCash)}</b>
            </p>
          )}
          <p className="mt-1 flex justify-between gap-3 border-t border-aqs-divider pt-1 text-aqs-ink-muted">
            <span>Số chứng từ</span>
            <b className="font-semibold tabular-nums text-aqs-ink">{hovered.documentCount}</b>
          </p>
        </div>
      )}
    </div>
  )
}
