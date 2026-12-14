import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { formatVnd } from '../../../shared/lib/money.ts'
import { formatMoneyShort, formatRevenueBucket, formatTrendAxisLabel, revenueChartAxis } from '../lib/dashboardFormat.ts'
import type { ReportGranularity, RevenueTrendPoint } from '../types/dashboard.types.ts'

const HEIGHT = 236
const TOP = 28
const BOTTOM = HEIGHT - 28

export type RevenueChartMetric = 'revenue' | 'netCash'

export function RevenueTrendChart({
  points, granularity, metric, label, documentLabel,
}: {
  points: RevenueTrendPoint[]
  granularity: ReportGranularity
  metric: RevenueChartMetric
  label: string
  documentLabel: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(720)
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  useEffect(() => {
    const element = container.current
    if (!element) return
    function measure() {
      if (element) setWidth(Math.max(220, Math.round(element.clientWidth || 720)))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const values = points.map((point) => metric === 'netCash' ? point.collectedCash - point.refundedCash : point.revenue)
  const axis = revenueChartAxis(values)
  const left = width < 420 ? 48 : 65
  const plotWidth = width - left - 12
  const slot = plotWidth / Math.max(1, points.length)
  const barWidth = Math.min(46, slot * 0.66)
  const x = (index: number) => left + (index + 0.5) * slot
  const y = (value: number) => TOP + (axis.max - value) / (axis.max - axis.min) * (BOTTOM - TOP)
  const zero = y(0)
  const labelEvery = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(plotWidth / 72))))
  const active = activeIndex == null ? undefined : points[activeIndex]

  function showPoint(event: PointerEvent<SVGRectElement>) {
    const bounds = event.currentTarget.ownerSVGElement?.getBoundingClientRect()
    if (!bounds?.width || !points.length) return
    const pixel = (event.clientX - bounds.left) / bounds.width * width
    setActiveIndex(Math.max(0, Math.min(points.length - 1, Math.floor((pixel - left) / slot))))
  }

  return (
    <div ref={container} className="relative mx-3 my-3 min-w-0 sm:mx-5">
      <svg viewBox={'0 0 ' + width + ' ' + HEIGHT} className="block w-full"
        role="img" aria-label={label + ' theo thời gian, ' + points.length + ' mốc'}>
        {axis.ticks.map((value) => (
          <g key={value} aria-hidden="true">
            <line x1={left} x2={width - 12} y1={y(value)} y2={y(value)}
              className={value === 0 ? 'stroke-aqs-border-strong' : 'stroke-aqs-divider'}
              strokeWidth={value === 0 ? 1.5 : 1} />
            <text x={left - 6} y={y(value) + 4} textAnchor="end" fontSize="10" className="fill-aqs-ink-muted tabular-nums">
              {formatMoneyShort(value)}
            </text>
          </g>
        ))}
        {points.map((point, index) => {
          const value = values[index] ?? 0
          const height = Math.max(1, Math.abs(y(value) - zero))
          return (
            <g key={point.bucketStart} aria-hidden="true">
              <rect x={x(index) - barWidth / 2} y={Math.min(zero, y(value))} width={barWidth}
                height={height} rx={Math.min(3, barWidth / 3)}
                className={value < 0 ? 'fill-aqs-danger' : 'fill-aqs-accent'}
                opacity={activeIndex != null && activeIndex !== index ? 0.45 : 1} />
              {(index % labelEvery === 0 || index === points.length - 1 && (index % labelEvery) / labelEvery >= 0.7) && (
                <text x={x(index)} y={HEIGHT - 8} textAnchor="middle" fontSize="10" className="fill-aqs-ink-muted">
                  {formatTrendAxisLabel(point.label, point.bucketStart, granularity)}
                </text>
              )}
              {points.length === 1 && (
                <text x={x(index)} y={value < 0 ? Math.min(BOTTOM + 11, y(value) + 11) : y(value) - 7}
                  textAnchor="middle" fontSize="12" className="fill-aqs-ink font-semibold tabular-nums">
                  {formatMoneyShort(value)}
                </text>
              )}
            </g>
          )
        })}
        <rect x={left} y={TOP} width={plotWidth} height={BOTTOM - TOP} fill="transparent"
          onPointerMove={showPoint} onPointerDown={showPoint}
          onPointerLeave={(event) => { if (event.pointerType !== 'touch') setActiveIndex(null) }}
          onPointerCancel={() => setActiveIndex(null)} />
      </svg>
      {active && activeIndex != null && (
        <div className="pointer-events-none absolute top-3 z-10 w-52 max-w-full space-y-1 rounded-control border border-aqs-border bg-aqs-surface p-2.5 text-xs shadow-aqs-float tabular-nums"
          style={{ left: Math.max(0, Math.min(x(activeIndex) + 10, width - 208)) }}>
          <p className="font-semibold text-aqs-ink">{formatRevenueBucket(active.label, active.bucketStart, granularity)}</p>
          <p>{label}: <strong>{formatVnd(values[activeIndex] ?? 0)}</strong></p>
          <p>{active.refundedCash > 0 ? 'Đã thu trước khấu trừ' : 'Đã thu'}: {formatVnd(active.collectedCash)}</p>
          <p>{documentLabel}: {active.documentCount.toLocaleString('vi-VN')}</p>
          {active.refundedCash > 0 && <p className="text-aqs-danger">Hoàn khách: {formatVnd(active.refundedCash)}</p>}
        </div>
      )}
    </div>
  )
}
