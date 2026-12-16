/**
 * Kiểu dữ liệu chuẩn cho một sản phẩm / biến thể / gói Combo hiển thị tại Showroom và luồng bán hàng.
 */
export interface CatalogItemOption {
  variantId: string
  sku: string
  name: string
  brand: string
  category: string
  sellingPrice: number
  availableStock: number
  unit: string
  isCombo?: boolean
  description?: string
  imageUrl?: string
  specifications?: Record<string, string>
  components?: string[]
}

export type SalesCatalogTab = 'ALL' | 'PRODUCT' | 'COMBO'
export type SalesCatalogPriceRange = 'ALL' | 'UNDER_1M' | 'FROM_1M_TO_10M' | 'OVER_10M'
export type SalesCatalogSortBy = 'RECOMMENDED' | 'PRICE_ASC' | 'PRICE_DESC' | 'NAME_ASC'

export interface SalesCatalogPageParams {
  tab?: SalesCatalogTab
  keyword?: string
  brand?: string
  category?: string
  priceRange?: SalesCatalogPriceRange
  inStockOnly?: boolean
  sortBy?: SalesCatalogSortBy
  page?: number
  size?: number
}

export interface SalesCatalogCategoryCount {
  name: string
  count: number
}

export interface SalesCatalogPageResponse {
  items: CatalogItemOption[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  totalRegularCount: number
  totalComboCount: number
  categories: SalesCatalogCategoryCount[]
  brands: string[]
  featuredItems: CatalogItemOption[]
}

export interface SalesCatalogDetailResponse {
  item: CatalogItemOption
  componentItems: CatalogItemOption[]
  relatedItems: CatalogItemOption[]
}
