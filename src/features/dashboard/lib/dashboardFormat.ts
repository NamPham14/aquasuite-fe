/**
 * Tiện ích thuần cho dashboard: khoảng ngày, so sánh kỳ trước và định dạng số gọn.
 * Không phụ thuộc React để kiểm thử trực tiếp bằng node:test.
 */

export type DashboardRangePreset = 'today' | '7d' | 'month' | 'custom'
export interface DateRange { from: string; to: string }

export const MAX_RANGE_DAYS = 366

/** Ngày theo lịch của máy người dùng, dạng yyyy-MM-dd. */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Khoảng ngày của một preset tính đến ngày {@code today}. */
export function presetRange(preset: Exclude<DashboardRangePreset, 'custom'>, today: Date = new Date()): DateRange {
  const to = toIsoDate(today)
  if (preset === 'today') return { from: to, to }
  if (preset === '7d') {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)
    return { from: toIsoDate(start), to }
  }
  return { from: toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)), to }
}

function parseIso(value: string): number {
  const [y, m, d] = value.split('-').map(Number)
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1)
}

/** Số ngày của khoảng [from, to], tính cả hai đầu. */
export function rangeDays(range: DateRange): number {
  return Math.round((parseIso(range.to) - parseIso(range.from)) / 86_400_000) + 1
}

/** Trả về thông báo lỗi tiếng Việt nếu khoảng ngày không hợp lệ, hoặc null nếu hợp lệ. */
export function validateRange(range: DateRange): string | null {
  if (!range.from || !range.to) return 'Chọn đủ ngày bắt đầu và ngày kết thúc.'
  const days = rangeDays(range)
  if (days < 1) return 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.'
  if (days > MAX_RANGE_DAYS) return `Khoảng thời gian tối đa là ${MAX_RANGE_DAYS} ngày.`
  return null
}

export type DeltaTone = 'up' | 'down' | 'flat' | 'none'
export interface Delta { tone: DeltaTone; percent: number | null }

/** Phần trăm thay đổi so với kỳ trước; kỳ trước bằng 0 thì không so sánh được. */
export function compareWithPrevious(current: number, previous: number): Delta {
  if (!previous) return { tone: current ? 'none' : 'flat', percent: null }
  const percent = ((current - previous) / Math.abs(previous)) * 100
  if (Math.abs(percent) < 0.5) return { tone: 'flat', percent }
  return { tone: percent > 0 ? 'up' : 'down', percent }
}

/** Định dạng phần trăm thay đổi, ví dụ "12,5%". */
export function formatPercent(value: number): string {
  return `${Math.abs(value).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
}

/** Tiền rút gọn cho thẻ và trục biểu đồ: "1,25 tỷ", "860,4 tr". */
export function formatMoneyShort(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1e9) return `${(value / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`
  if (abs >= 1e6) return `${(value / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`
  return value.toLocaleString('vi-VN')
}

/** yyyy-MM-dd → dd/MM/yyyy. */
export function formatDate(value?: string | null): string {
  if (!value) return '-'
  const [y, m, d] = value.split('-')
  return d && m && y ? `${d}/${m}/${y}` : value
}

/** yyyy-MM-dd → dd/MM cho nhãn trục. */
export function formatDayMonth(value: string): string {
  const [, m, d] = value.split('-')
  return d && m ? `${d}/${m}` : value
}

/** Bước chia trục "đẹp" (1, 2, 2.5, 5 × 10^n) để có tối đa 5 vạch. */
export function niceAxis(maxValue: number, maxTicks = 5): { top: number; step: number } {
  if (maxValue <= 0) return { top: 1, step: 1 }
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue / maxTicks)))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * magnitude).find((s) => maxValue / s <= maxTicks) ?? magnitude * 10
  return { top: Math.ceil(maxValue / step) * step, step }
}
