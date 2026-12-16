type Adjustment =
  | { ok: false; error: string }
  | { ok: true; deltaQty: number; onHandAfter: number; belowReserved: boolean }

export function getStockAdjustment(
  direction: 'decrease' | 'increase',
  quantity: string,
  onHandQty: number,
  reservedQty: number,
): Adjustment {
  const input = quantity.trim()
  if (!/^\d{1,10}(?:[.,]\d{1,2})?$/.test(input)) {
    return { ok: false, error: 'Nhập số dương, tối đa 10 chữ số nguyên và 2 chữ số thập phân.' }
  }
  const cents = Math.round(Number(input.replace(',', '.')) * 100)
  if (cents <= 0) return { ok: false, error: 'Số lượng điều chỉnh phải lớn hơn 0.' }
  const signedCents = direction === 'decrease' ? -cents : cents
  const after = Math.round(onHandQty * 100) + signedCents
  if (after < 0) return { ok: false, error: 'Không thể điều chỉnh làm tồn thực tế âm.' }
  if (after > 999_999_999_999) return { ok: false, error: 'Tồn sau điều chỉnh vượt số lượng cho phép.' }
  return { ok: true, deltaQty: signedCents / 100, onHandAfter: after / 100, belowReserved: after < Math.round(reservedQty * 100) }
}
