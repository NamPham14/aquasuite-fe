import { baseApi } from '../../../shared/api/baseApi.ts'
import type { CatalogItemOption } from '../data/catalogProducts.data.ts'
import type {
  SalesCatalogDetailResponse,
  SalesCatalogPageParams,
  SalesCatalogPageResponse,
} from '../types/salesCatalog.types.ts'
import { normalizeSalesCatalog } from '../lib/salesCatalog.ts'

function normalizeCatalogItem(item: CatalogItemOption & { brand?: string | null }): CatalogItemOption {
  return { ...item, brand: item.brand ?? (item.isCombo ? 'AQUA-COMBO' : '') }
}

export const salesCatalogApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSalesCatalogItems: builder.query<CatalogItemOption[], void>({
      query: () => '/sales/catalog-items',
      transformResponse: normalizeSalesCatalog,
      providesTags: [
        { type: 'SalesCatalog', id: 'LIST' },
        { type: 'Quotation', id: 'SALES_CATALOG_ITEMS' },
      ],
    }),

    getSalesCatalogPage: builder.query<SalesCatalogPageResponse, SalesCatalogPageParams | void>({
      query: (params) => {
        const qs = new URLSearchParams()
        if (params?.tab) qs.append('tab', params.tab)
        if (params?.keyword?.trim()) qs.append('keyword', params.keyword.trim())
        if (params?.brand && params.brand !== 'ALL' && params.brand !== 'Tất cả') {
          qs.append('brand', params.brand)
        }
        if (params?.category && params.category !== 'ALL' && params.category !== 'Tất cả') {
          qs.append('category', params.category)
        }
        if (params?.priceRange && params.priceRange !== 'ALL') {
          qs.append('priceRange', params.priceRange)
        }
        if (params?.inStockOnly) qs.append('inStockOnly', 'true')
        if (params?.sortBy && params.sortBy !== 'RECOMMENDED') {
          qs.append('sortBy', params.sortBy)
        }
        qs.append('page', String(Math.max(0, (params?.page ?? 1) - 1)))
        qs.append('size', String(params?.size ?? 12))
        return `/sales/catalog-items/paged?${qs.toString()}`
      },
      transformResponse: (res: any): SalesCatalogPageResponse => {
        const d = res?.data ?? res ?? {}
        return {
          items: Array.isArray(d.items) ? d.items.map(normalizeCatalogItem) : [],
          page: (d.page ?? 0) + 1,
          size: d.size ?? 12,
          totalElements: d.totalElements ?? 0,
          totalPages: d.totalPages ?? 0,
          totalRegularCount: d.totalRegularCount ?? 0,
          totalComboCount: d.totalComboCount ?? 0,
          categories: Array.isArray(d.categories) ? d.categories : [],
          brands: Array.isArray(d.brands) ? d.brands : [],
          featuredItems: Array.isArray(d.featuredItems) ? d.featuredItems.map(normalizeCatalogItem) : [],
        }
      },
      providesTags: [
        { type: 'SalesCatalog', id: 'LIST' },
        { type: 'Quotation', id: 'SALES_CATALOG_ITEMS' },
      ],
    }),

    getSalesCatalogItemDetail: builder.query<SalesCatalogDetailResponse, string>({
      query: (idOrSku) => `/sales/catalog-items/detail/${encodeURIComponent(idOrSku)}`,
      transformResponse: (res: any): SalesCatalogDetailResponse => {
        const d = res?.data ?? res ?? {}
        return {
          item: normalizeCatalogItem(d.item),
          componentItems: Array.isArray(d.componentItems)
            ? d.componentItems.map(normalizeCatalogItem)
            : [],
          relatedItems: Array.isArray(d.relatedItems)
            ? d.relatedItems.map(normalizeCatalogItem)
            : [],
        }
      },
      providesTags: (_res, _err, idOrSku) => [
        { type: 'SalesCatalog', id: idOrSku },
        { type: 'SalesCatalog', id: 'LIST' },
      ],
    }),
  }),
})

export const {
  useGetSalesCatalogItemsQuery,
  useGetSalesCatalogPageQuery,
  useGetSalesCatalogItemDetailQuery,
} = salesCatalogApi
