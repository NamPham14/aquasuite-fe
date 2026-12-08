/**
 * Quy đổi đơn giá báo giá NCC về giá gốc trước VAT cho 1 đơn vị tồn kho (làm tròn HALF_UP 4 chữ số thập phân)
 * khớp 1-1 với công thức trên Backend.
 */
export function roundHalfUp(value: number, scale: number): number {
  if (!Number.isFinite(value)) return 0
  const factor = Math.pow(10, scale)
  return Math.round((value + Number.EPSILON) * factor) / factor
}

export function computeConvertedPreVatUnitCost(
  unitPrice: number,
  conversionFactor: number,
  priceIncludesVat: boolean,
  vatRate?: number | null,
): number {
  if (!Number.isFinite(unitPrice) || !Number.isFinite(conversionFactor) || conversionFactor <= 0) {
    return 0
  }
  let divisor = conversionFactor
  if (priceIncludesVat && vatRate != null && Number.isFinite(vatRate) && vatRate > 0) {
    divisor = conversionFactor * (1 + vatRate / 100)
  }
  return roundHalfUp(unitPrice / divisor, 4)
}

export function formatUnitCostVnd(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—'
  return `${new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  }).format(value)} đ`
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
