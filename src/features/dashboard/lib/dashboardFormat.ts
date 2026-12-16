/**
 * Tiện ích thuần cho dashboard & báo cáo kinh doanh: khoảng ngày, so sánh kỳ trước,
 * định dạng số gọn và xử lý tải file xuất báo cáo.
 * Không phụ thuộc React để kiểm thử trực tiếp bằng node:test.
 */

export type DashboardRangePreset = 'today' | '7d' | 'month' | 'custom'
export type ReportRangePreset = DashboardRangePreset | 'quarter' | 'year'
export interface DateRange { from: string; to: string }

export const MAX_RANGE_DAYS = 366
export const MAX_MONTH_RANGE_DAYS = 731

/** Ngày theo lịch của máy người dùng, dạng yyyy-MM-dd. */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Khoảng ngày của một preset tính đến ngày {@code today}. */
export function presetRange(preset: Exclude<ReportRangePreset | RevenueRangePreset, 'custom'>, today: Date = new Date()): DateRange {
  const to = toIsoDate(today)
  if (preset === 'today') return { from: to, to }
  if (preset === '7d') {
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6)
    return { from: toIsoDate(start), to }
  }
  if (preset === 'previousMonth') {
    const first = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    const last = new Date(today.getFullYear(), today.getMonth(), 0)
    return { from: toIsoDate(first), to: toIsoDate(last) }
  }
  if (preset === 'quarter') {
    const quarterStartMonth = Math.floor(today.getMonth() / 3) * 3
    return { from: toIsoDate(new Date(today.getFullYear(), quarterStartMonth, 1)), to }
  }
  if (preset === 'year') {
    return { from: toIsoDate(new Date(today.getFullYear(), 0, 1)), to }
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
export function validateRange(range: DateRange, maxDays = MAX_RANGE_DAYS): string | null {
  if (!range.from || !range.to) return 'Chọn đủ ngày bắt đầu và ngày kết thúc.'
  const days = rangeDays(range)
  if (days < 1) return 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.'
  if (days > maxDays) return `Khoảng thời gian tối đa là ${maxDays} ngày.`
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

/** Định dạng tỷ trọng/biên lợi nhuận giữ đúng dấu, ví dụ "28,57%". */
export function formatSharePercent(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return '—'
  return `${value.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%`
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

/** ISO timestamp → dd/MM/yyyy HH:mm theo giờ Việt Nam. */
export function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

/** yyyy-MM-dd → dd/MM cho nhãn trục. */
export function formatDayMonth(value: string): string {
  const [, m, d] = value.split('-')
  return d && m ? `${d}/${m}` : value
}

/** Rút gọn nhãn mốc thời gian cho trục X của biểu đồ doanh thu (DAY / WEEK / MONTH). */
export function formatTrendAxisLabel(label: string, bucketStart: string, granularity: 'DAY' | 'WEEK' | 'MONTH'): string {
  if (granularity === 'MONTH') {
    const [y, m] = label.split('-')
    return y && m ? `${m}/${y}` : label
  }
  return formatDayMonth(bucketStart)
}

/** Bước chia trục "đẹp" (1, 2, 2.5, 5 × 10^n) để có tối đa 5 vạch. */
export function niceAxis(maxValue: number, maxTicks = 5): { top: number; step: number } {
  if (maxValue <= 0) return { top: 1, step: 1 }
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue / maxTicks)))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * magnitude).find((s) => maxValue / s <= maxTicks) ?? magnitude * 10
  return { top: Math.ceil(maxValue / step) * step, step }
}

/** Trích tên file từ header Content-Disposition, fallback về tên mặc định nếu không có. */
export function parseContentDispositionFileName(header: string | null | undefined, fallback: string): string {
  if (!header) return fallback
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim())
    } catch {
      return utf8Match[1].trim()
    }
  }
  const plainMatch = /filename="?([^";]+)"?/i.exec(header)
  return plainMatch?.[1]?.trim() || fallback
}

/** Kích hoạt tải xuống file binary trên trình duyệt. */
export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Loại bỏ các tham số rỗng/undefined trước khi gửi query string lên BE. */
export function cleanQueryParams<T extends object>(params: T): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (value !== undefined && value !== null && value !== '') {
      result[key] = value as string | number | boolean
    }
  }
  return result
}

export type RevenueRangePreset = DashboardRangePreset | 'previousMonth'
export type RevenueView = 'sales' | 'invoice'

export function revenueGranularity(range: DateRange): 'DAY' | 'WEEK' | 'MONTH' {
  const days = rangeDays(range)
  if (days <= 31) return 'DAY'
  if (days <= 120) return 'WEEK'
  return 'MONTH'
}

export function cashGrowthPercent(current: number, previous: number): number | null {
  return previous > 0 ? ((current - previous) / previous) * 100 : null
}

export function resolveRevenueView(queryView: string | null, roles: readonly string[]): RevenueView {
  if (queryView === 'sales' || queryView === 'invoice') return queryView
  const normalized = roles.map((role) => role.toUpperCase().replace(/^ROLE_/, ''))
  return normalized.includes('ACCOUNTANT') && !normalized.includes('SHOP_OWNER') ? 'invoice' : 'sales'
}

/** Cùng một bước chia ở hai phía của đường 0. */
export function revenueChartAxis(values: readonly number[]) {
  const lowest = Math.min(0, ...values)
  const highest = Math.max(0, ...values)
  const { step } = niceAxis(highest - lowest)
  const first = Math.floor(lowest / step)
  const last = Math.max(first + 1, Math.ceil(highest / step))
  return {
    min: first * step,
    max: last * step,
    ticks: Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step),
  }
}

export const CHANNELS = {
  COUNTER: 'Tại quầy',
  ONLINE: 'Trực tuyến',
  DIRECT_SALES: 'Dự án / Báo giá',
} as const

export const PERIOD_UNITS = { DAY: 'ngày', WEEK: 'tuần', MONTH: 'tháng' }

export const ITEM_VALUE_NOTE = 'Tính theo giá trị từng mặt hàng, chưa trừ chiết khấu trên cả đơn.'

export function channelLabel(channel: string | null): string {
  if (!channel) return 'Tất cả kênh'
  return CHANNELS[channel as keyof typeof CHANNELS] ?? 'Kênh khác'
}

export function formatRevenueBucket(label: string, start: string, granularity: 'DAY' | 'WEEK' | 'MONTH'): string {
  if (granularity === 'DAY') return formatDate(start)
  if (granularity === 'WEEK') return 'Tuần từ ' + formatDate(start)
  return 'Tháng ' + formatTrendAxisLabel(label, start, granularity)
}
