import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { formatVnd } from '../../../shared/lib/money.ts'
import type { DashboardDailyPoint } from '../types/dashboard.types.ts'
import { formatDate, formatDayMonth, formatMoneyShort, niceAxis } from '../lib/dashboardFormat.ts'

const HEIGHT = 260
const MARGIN = { top: 12, right: 44, bottom: 26, left: 56 }
const ORDERS_COLOR = 'var(--color-aqs-chart-orders)'
const CASH_COLOR = 'var(--color-aqs-chart-cash)'

/** Biểu đồ đường giá trị đơn và tiền thực thu theo ngày, một trục tiền, có crosshair và tooltip. */
export function TrendChart({ points }: { points: DashboardDailyPoint[] }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(720)
  const [hover, setHover] = useState<number | null>(null)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => setWidth(Math.max(280, Math.round(el.clientWidth || 720)))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const n = points.length
  const maxValue = Math.max(0, ...points.map((p) => Math.max(p.orderValue, p.collected)))
  const { top, step } = niceAxis(maxValue)
  const plotW = width - MARGIN.left - MARGIN.right
  const plotH = HEIGHT - MARGIN.top - MARGIN.bottom
  const x = (i: number) => MARGIN.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW)
  const y = (v: number) => MARGIN.top + (1 - v / top) * plotH
  const ticks: number[] = []
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v)
  const labelEvery = n <= 10 ? 1 : width < 520 ? 7 : width < 800 ? 4 : 3
  const line = (key: 'orderValue' | 'collected') =>
    points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p[key]).toFixed(1)}`).join(' ')
  const area = n
    ? `M${x(0)} ${y(0)} ${points.map((p, i) => `L${x(i).toFixed(1)} ${y(p.collected).toFixed(1)}`).join(' ')} L${x(n - 1)} ${y(0)}Z`
    : ''

  const last = points[n - 1]
  let orderLabelY = last ? y(last.orderValue) : 0
  let cashLabelY = last ? y(last.collected) : 0
  if (last && Math.abs(orderLabelY - cashLabelY) < 14) {
    const mid = (orderLabelY + cashLabelY) / 2
    const ordersAbove = last.orderValue >= last.collected
    orderLabelY = mid + (ordersAbove ? -8 : 8)
    cashLabelY = mid + (ordersAbove ? 8 : -8)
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
  const flipTooltip = tooltipLeft + 190 > width

  return (
    <div ref={wrapRef} className="relative">
      <div className="mb-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-aqs-ink-muted" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-[3px] w-3.5 rounded-sm" style={{ background: ORDERS_COLOR }} />Giá trị đơn</span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-[3px] w-3.5 rounded-sm" style={{ background: CASH_COLOR }} />Tiền thực thu</span>
      </div>
      <svg
        role="img"
        aria-label={`Biểu đồ giá trị đơn và tiền thực thu theo ngày, ${n} ngày`}
        viewBox={`0 0 ${width} ${HEIGHT}`}
        width="100%"
        height={HEIGHT}
        className="block overflow-visible font-aqs-sans"
      >
        {ticks.map((v) => (
          <g key={v}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(v)} y2={y(v)} stroke="var(--color-aqs-divider)" strokeWidth={1} />
            <text x={MARGIN.left - 8} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--color-aqs-ink-faint)">{formatMoneyShort(v)}</text>
          </g>
        ))}
        {points.map((p, i) =>
          i % labelEvery === 0 || i === n - 1 ? (
            <text key={p.date} x={x(i)} y={HEIGHT - 6} textAnchor="middle" fontSize={11} fill="var(--color-aqs-ink-faint)">{formatDayMonth(p.date)}</text>
          ) : null,
        )}
        {n > 0 && (
          <>
            <path d={area} fill={CASH_COLOR} fillOpacity={0.08} />
            <path d={line('orderValue')} fill="none" stroke={ORDERS_COLOR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <path d={line('collected')} fill="none" stroke={CASH_COLOR} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(n - 1)} cy={y(last.orderValue)} r={4} fill={ORDERS_COLOR} stroke="var(--color-aqs-surface)" strokeWidth={2} />
            <circle cx={x(n - 1)} cy={y(last.collected)} r={4} fill={CASH_COLOR} stroke="var(--color-aqs-surface)" strokeWidth={2} />
            <text x={x(n - 1) + 8} y={orderLabelY + 4} fontSize={11} fontWeight={600} fill="var(--color-aqs-ink-muted)">Đơn</text>
            <text x={x(n - 1) + 8} y={cashLabelY + 4} fontSize={11} fontWeight={600} fill="var(--color-aqs-ink-muted)">Thu</text>
          </>
        )}
        {hovered && hover != null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={MARGIN.top} y2={HEIGHT - MARGIN.bottom} stroke="var(--color-aqs-border-strong)" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(hovered.orderValue)} r={4.5} fill={ORDERS_COLOR} stroke="var(--color-aqs-surface)" strokeWidth={2} />
            <circle cx={x(hover)} cy={y(hovered.collected)} r={4.5} fill={CASH_COLOR} stroke="var(--color-aqs-surface)" strokeWidth={2} />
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
          className="pointer-events-none absolute top-10 z-10 min-w-[180px] rounded-control border border-aqs-border-strong bg-aqs-surface px-2.5 py-2 text-xs shadow-aqs-float"
          style={flipTooltip ? { right: Math.max(8, width - x(hover) + 14) } : { left: tooltipLeft }}
        >
          <p className="mb-1 font-bold text-aqs-ink">{formatDate(hovered.date)}</p>
          <p className="flex justify-between gap-3 text-aqs-ink-muted"><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full" style={{ background: ORDERS_COLOR }} />Giá trị đơn</span><b className="font-semibold tabular-nums text-aqs-ink">{formatVnd(hovered.orderValue)}</b></p>
          <p className="flex justify-between gap-3 text-aqs-ink-muted"><span className="inline-flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full" style={{ background: CASH_COLOR }} />Tiền thực thu</span><b className="font-semibold tabular-nums text-aqs-ink">{formatVnd(hovered.collected)}</b></p>
          <p className="flex justify-between gap-3 text-aqs-ink-muted"><span>Số đơn</span><b className="font-semibold tabular-nums text-aqs-ink">{hovered.orderCount}</b></p>
        </div>
      )}
    </div>
  )
}
