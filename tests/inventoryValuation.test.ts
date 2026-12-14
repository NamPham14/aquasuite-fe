import assert from 'node:assert/strict'
import { register } from 'node:module'
import test from 'node:test'
import { inventoryExportParams, inventoryStatus, inventoryTabParams, profitWarning, showInventoryWarehouses } from '../src/features/dashboard/lib/inventoryValuation.ts'
import type { InventoryValuationFilters, InventoryValuationItem, WarehouseValuationItem } from '../src/features/dashboard/types/dashboard.types.ts'

test('inventory status distinguishes reserved stock from physically empty stock', () => {
  assert.deepEqual(inventoryStatus({ onHandQty: 5, availableQty: 0, stockStatus: 'OUT_OF_STOCK' }), { tone: 'warning', label: 'Đã giữ hết' })
  assert.equal(inventoryStatus({ onHandQty: 0, availableQty: 0, stockStatus: 'OUT_OF_STOCK' }).label, 'Hết hàng')
  assert.equal(inventoryStatus({ onHandQty: 2, availableQty: 1, stockStatus: 'LOW_STOCK' }).label, 'Sắp hết')
  assert.equal(inventoryStatus({ onHandQty: 4, availableQty: 4, stockStatus: 'IN_STOCK' }).label, 'Còn hàng')
})

test('inventory list tabs map to the existing report query', () => {
  const baseline = { stockStatus: undefined, onlyInStock: true, sortBy: 'onHandCostValue', direction: 'desc' }
  assert.deepEqual(inventoryTabParams('all'), baseline)
  assert.deepEqual(inventoryTabParams('slow'), { ...baseline, sortBy: 'daysSinceLastOutbound' })
  assert.deepEqual(inventoryTabParams('low'), { ...baseline, stockStatus: 'LOW_STOCK' })
  assert.deepEqual(inventoryTabParams('out'), { ...baseline, stockStatus: 'OUT_OF_STOCK', onlyInStock: false })
  assert.equal(inventoryTabParams('slow', 'IN_STOCK').stockStatus, 'IN_STOCK')
})

test('profit warning lists only positive missing-price counts', () => {
  assert.equal(profitWarning({ missingSellingPriceSkuCount: 0, unvaluedSkuCount: 0 }), null)
  assert.equal(profitWarning({ missingSellingPriceSkuCount: 3, unvaluedSkuCount: 0 }), 'Chưa chính xác: 3 mã thiếu giá bán')
  assert.equal(profitWarning({ missingSellingPriceSkuCount: 0, unvaluedSkuCount: 2 }), 'Chưa chính xác: 2 mã thiếu giá vốn')
  assert.equal(profitWarning({ missingSellingPriceSkuCount: 3, unvaluedSkuCount: 2 }), 'Chưa chính xác: 3 mã thiếu giá bán · 2 mã thiếu giá vốn')
})

const filters: InventoryValuationFilters = {
  categoryId: 'category', brandId: null, warehouseCode: null, stockStatus: 'LOW_STOCK',
  costBasis: 'WEIGHTED_RECEIPT_COST', keyword: 'bồn', slowMovingDays: 60, onlyInStock: true,
  sortBy: 'sku', direction: 'ASC',
}

test('exports keep loaded filters and PDF requests the 50 highest-value rows', () => {
  const excel = inventoryExportParams(filters, 'xlsx')
  assert.equal(excel.categoryId, 'category')
  assert.equal(excel.stockStatus, 'LOW_STOCK')
  assert.equal(excel.keyword, 'bồn')
  assert.equal(excel.direction, 'asc')
  assert.equal(excel.sortBy, 'sku')
  assert.equal('page' in excel || 'size' in excel, false)
  assert.deepEqual(inventoryExportParams(filters, 'pdf'), { ...excel, sortBy: 'onHandCostValue', direction: 'desc', format: 'pdf' })
})

test('one warehouse hides the warehouse option and row code, while two show them', async () => {
  register('./loader.mjs', import.meta.url)
  const { createElement } = await import('react')
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { InventoryValuationList } = await import('../src/features/dashboard/components/InventoryValuationList.tsx')
  const { ValuationBreakdown } = await import('../src/features/dashboard/components/InventoryValuationOverview.tsx')
  const warehouse: WarehouseValuationItem = {
    warehouseCode: 'HCM-TEST', skuCount: 1, onHandQty: 5, onHandCostValue: 50, retailValue: 100, sharePercent: 100,
  }
  const row: InventoryValuationItem = {
    inventoryId: 'inventory', variantId: 'variant', productId: 'product', sku: 'TEST-001', productName: 'Bồn lavabo',
    variantName: 'Trắng', color: null, size: null, unit: 'cái', categoryName: 'Bồn', brandName: 'Hãng',
    warehouseCode: warehouse.warehouseCode, variantStatus: 'ACTIVE', stockStatus: 'OUT_OF_STOCK',
    onHandQty: 5, reservedQty: 5, availableQty: 0, minimumQty: 3, unitCost: 10, sellingPrice: 20,
    onHandCostValue: 50, reservedCostValue: 50, availableCostValue: 0, retailValue: 100, potentialGrossProfit: 50,
    lastOutboundAt: null, daysSinceLastOutbound: 60, slowMoving: true,
  }

  assert.equal(showInventoryWarehouses({ byWarehouse: [] }), false)
  for (const byWarehouse of [[warehouse], [warehouse, { ...warehouse, warehouseCode: 'HN-TEST' }]]) {
    const data = {
      generatedAt: '', filters, byWarehouse, byCategory: [], byBrand: [],
      items: { content: [row], page: 0, size: 20, totalPages: 1, totalElements: 1 },
    }
    const showWarehouses = showInventoryWarehouses(data)
    const list = renderToStaticMarkup(createElement(InventoryValuationList, {
      data, showWarehouses, tab: 'all', loading: false, onTab() {}, onSort() {}, onPage() {},
    }))
    const breakdown = renderToStaticMarkup(createElement(ValuationBreakdown, { data, showWarehouses, onChoose() {} }))
    assert.equal(list.includes('HCM-TEST'), byWarehouse.length > 1)
    assert.equal(breakdown.includes('>Kho<'), byWarehouse.length > 1)
    assert.match(list, /Đã giữ hết/)
  }
})

