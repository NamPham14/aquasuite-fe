import test from 'node:test'
import assert from 'node:assert/strict'
import { computeConvertedPreVatUnitCost, formatUnitCostVnd } from '../src/features/purchasing/lib/quotationPricePreview.ts'

test('computeConvertedPreVatUnitCost quy đổi thùng -> cái và tách VAT đúng 4 chữ số thập phân', () => {
  // 1 thùng 10 cái giá 1,100,000 đã gồm VAT 10% -> 100,000.0000 / cái trước VAT
  assert.equal(computeConvertedPreVatUnitCost(1_100_000, 10, true, 10), 100_000)

  // Chia lẻ vô hạn: 1,000,000 / (3 * 1.1) = 303030.303030... -> 303030.303
  assert.equal(computeConvertedPreVatUnitCost(1_000_000, 3, true, 10), 303_030.303)

  // Chưa gồm VAT: giữ nguyên unitPrice / conversionFactor
  assert.equal(computeConvertedPreVatUnitCost(550_000, 5, false, null), 110_000)
})

test('formatUnitCostVnd hiển thị hỗ trợ tối đa 4 chữ số thập phân khi có phần lẻ', () => {
  const formatted = formatUnitCostVnd(303_030.303)
  assert.match(formatted, /303\.030/)
  assert.match(formatted, /đ$/)
})
