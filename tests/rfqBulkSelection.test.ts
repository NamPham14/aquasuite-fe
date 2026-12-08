import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildInitialRfqSelection,
  formatZaloRfqMessage,
  toggleRfqCandidateSelection,
} from '../src/features/purchasing/lib/rfqBulkSelection.ts'
import type { ReplenishmentCandidate } from '../src/features/purchasing/types/rfq.types.ts'

const makeCandidate = (
  overrides: Partial<ReplenishmentCandidate> = {},
): ReplenishmentCandidate => ({
  variantId: 'v-1',
  productId: 'p-1',
  sku: 'SKU-V01',
  variantName: 'Vòi lavabo Inax',
  productName: 'Vòi lavabo nóng lạnh',
  categoryId: 'cat-1',
  categoryName: 'Vòi rửa',
  unit: 'chiếc',
  onHandQty: 3,
  reservedQty: 0,
  availableQty: 3,
  minimumQty: 10,
  maximumQty: 20,
  incomingQty: 0,
  openRfqCount: 0,
  pendingRfqQty: 0,
  rfqState: 'NONE',
  suggestedQty: 17,
  linkedToSupplier: true,
  ...overrides,
})

test('buildInitialRfqSelection mặc định bỏ tick SKU đang có RFQ mở và tự chọn SKU chưa hỏi', () => {
  const c1 = makeCandidate({ variantId: 'v-open', sku: 'SKU-OPEN', openRfqCount: 1, rfqState: 'WAITING_QUOTE' })
  const c2 = makeCandidate({ variantId: 'v-free', sku: 'SKU-FREE', openRfqCount: 0, suggestedQty: 12 })

  const selected = buildInitialRfqSelection([c1, c2])

  assert.equal(selected['v-open'], undefined)
  assert.equal(selected['v-free']?.quantity, 12)
  assert.equal(selected['v-free']?.sku, 'SKU-FREE')
})

test('toggleRfqCandidateSelection cho phép người dùng tick chọn thủ công hoặc bỏ chọn', () => {
  const cOpen = makeCandidate({ variantId: 'v-open', sku: 'SKU-OPEN', openRfqCount: 1, suggestedQty: 5 })
  const afterAdd = toggleRfqCandidateSelection({}, cOpen)
  assert.equal(afterAdd['v-open']?.quantity, 5)

  const afterRemove = toggleRfqCandidateSelection(afterAdd, cOpen)
  assert.equal(afterRemove['v-open'], undefined)
})

test('formatZaloRfqMessage sinh nội dung tiếng Việt đúng chuẩn và không chứa giá nhập', () => {
  const msg = formatZaloRfqMessage(
    [
      {
        variantId: 'v-1',
        sku: 'INAX-01',
        productName: 'Vòi lavabo',
        unit: 'chiếc',
        quantity: 10,
        openRfqCount: 0,
        rfqState: 'NONE',
      },
      {
        variantId: 'v-2',
        sku: 'TOTO-02',
        productName: 'Sen tắm đứng',
        unit: 'bộ',
        quantity: 5,
        openRfqCount: 0,
        rfqState: 'NONE',
      },
    ],
    'RFQ-202612-0001',
  )

  assert.match(msg, /Thám Vân Home/)
  assert.match(msg, /RFQ-202612-0001/)
  assert.match(msg, /- Vòi lavabo \(SKU: INAX-01\): 10 chiếc/)
  assert.match(msg, /- Sen tắm đứng \(SKU: TOTO-02\): 5 bộ/)
  assert.equal(msg.includes('VND'), false)
})
