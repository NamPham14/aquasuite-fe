import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildAutoReplenishmentSelection,
  buildBulkPoNavigationTarget,
  formatZaloInquiryMessage,
  toggleReplenishmentSelection,
} from '../src/features/purchasing/lib/bulkReplenishmentSelection.ts'
import type { ReplenishmentCandidate } from '../src/features/purchasing/types/purchaseOrder.types.ts'

const makeCandidate = (overrides: Partial<ReplenishmentCandidate>): ReplenishmentCandidate => ({
  variantId: 'v-1',
  productId: 'p-1',
  sku: 'SKU-01',
  variantName: 'Lavabo trắng',
  productName: 'Chậu rửa Inax',
  unit: 'cái',
  onHandQty: 2,
  reservedQty: 0,
  availableQty: 2,
  minimumQty: 5,
  maximumQty: 12,
  incomingQty: 0,
  suggestedQty: 10,
  linkedToSupplier: true,
  coveredByIncoming: false,
  ...overrides,
})

test('buildAutoReplenishmentSelection auto-ticks uncovered SKUs and skips coveredByIncoming SKUs', () => {
  const c1 = makeCandidate({ variantId: 'v-1', sku: 'SKU-01', suggestedQty: 8, coveredByIncoming: false })
  const c2 = makeCandidate({ variantId: 'v-2', sku: 'SKU-02', suggestedQty: 1, coveredByIncoming: true })

  const selected = buildAutoReplenishmentSelection([c1, c2])

  assert.equal(Object.keys(selected).length, 1)
  assert.equal(selected['v-1'].quantity, 8)
  assert.equal(selected['v-2'], undefined)
})

test('buildAutoReplenishmentSelection preserves existing custom quantities', () => {
  const c1 = makeCandidate({ variantId: 'v-1', suggestedQty: 10 })
  const existing = {
    'v-1': {
      variantId: 'v-1',
      sku: 'SKU-01',
      productName: 'Chậu rửa Inax',
      unit: 'cái',
      quantity: 25,
      coveredByIncoming: false,
    },
  }

  const next = buildAutoReplenishmentSelection([c1], existing)
  assert.equal(next['v-1'].quantity, 25)
})

test('toggleReplenishmentSelection adds and removes item cleanly', () => {
  const c1 = makeCandidate({ variantId: 'v-1', suggestedQty: 6 })
  const added = toggleReplenishmentSelection({}, c1)
  assert.equal(added['v-1'].quantity, 6)

  const removed = toggleReplenishmentSelection(added, c1)
  assert.equal(removed['v-1'], undefined)
})

test('formatZaloInquiryMessage renders readable SKU lines and buildBulkPoNavigationTarget builds query/state', () => {
  const lines = [
    {
      variantId: 'v-1',
      sku: 'SKU-01',
      productName: 'Chậu rửa Inax',
      unit: 'cái',
      quantity: 12,
      coveredByIncoming: false,
    },
  ]

  const msg = formatZaloInquiryMessage(lines, 'Inax LIXIL')
  assert.match(msg, /Inax LIXIL/)
  assert.match(msg, /SKU-01\): 12 cái/)

  const target = buildBulkPoNavigationTarget(lines, 'sup-1')
  assert.equal(target.search, '?variantIds=v-1&supplierId=sup-1')
  assert.deepEqual(target.state, {
    supplierId: 'sup-1',
    quantityOverrides: { 'v-1': 12 },
  })
})

test('no automatic purchase when suggested quantity is zero', () => {
  const item = makeCandidate({ suggestedQty: 0, coveredByIncoming: false })
  assert.deepEqual(buildAutoReplenishmentSelection([item]), {})
  assert.equal(toggleReplenishmentSelection({}, item)[item.variantId].quantity, 0)
})
