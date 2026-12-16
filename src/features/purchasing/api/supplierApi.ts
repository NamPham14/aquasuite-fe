import { baseApi } from '../../../shared/api/baseApi.ts'
import type { PageResponse } from '../../../shared/api/types.ts'
import type {
  CreateSupplierRequest,
  SupplierDeactivationCheckResponse,
  SupplierDetailResponse,
  SupplierFilterParams,
  SupplierListItemResponse,
  SupplierProductOption,
  SupplierProductResponse,
  UpdateSupplierRequest,
  UpdateSupplierStatusRequest,
  UpsertSupplierProductRequest,
} from '../types/supplier.types.ts'

export const supplierApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSuppliers: builder.query<PageResponse<SupplierListItemResponse>, SupplierFilterParams | void>({
      query: (params) => {
        const qs = new URLSearchParams()
        const pageIndex = params?.page !== undefined ? Math.max(0, params.page - 1) : 0
        qs.set('page', String(pageIndex))
        if (params?.size !== undefined) qs.set('size', String(params.size))
        if (params?.sortBy) qs.set('sortBy', params.sortBy)
        if (params?.direction) qs.set('direction', params.direction)
        if (params?.keyword?.trim()) qs.set('keyword', params.keyword.trim())
        if (params?.status) qs.set('status', params.status)
        return {
          url: `/purchasing/suppliers?${qs.toString()}`,
          method: 'GET',
        }
      },
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (result) => [
        { type: 'Supplier', id: 'LIST' },
        ...(result?.items?.map(({ supplierId }) => ({ type: 'Supplier' as const, id: supplierId })) ?? []),
      ],
    }),

    getSupplierDetail: builder.query<SupplierDetailResponse, string>({
      query: (id) => `/purchasing/suppliers/${id}`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, id) => [{ type: 'Supplier', id }],
    }),

    checkSupplierDeactivation: builder.query<SupplierDeactivationCheckResponse, string>({
      query: (id) => `/purchasing/suppliers/${id}/deactivation-check`,
      transformResponse: (res: any) => res?.data ?? res,
      keepUnusedDataFor: 0,
    }),

    getSupplierProductOptions: builder.query<SupplierProductOption[], void>({
      query: () => '/purchasing/suppliers/product-options',
      transformResponse: (res: any) => res?.data ?? res ?? [],
      providesTags: [{ type: 'Product', id: 'LIST' }],
    }),

    createSupplier: builder.mutation<SupplierDetailResponse, CreateSupplierRequest>({
      query: (body) => ({
        url: '/purchasing/suppliers',
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: [
        { type: 'Supplier', id: 'LIST' },
        { type: 'PurchaseOrder', id: 'SUPPLIERS' },
        { type: 'SupplierPayable', id: 'LIST' },
      ],
    }),

    updateSupplier: builder.mutation<SupplierDetailResponse, { id: string; body: UpdateSupplierRequest }>({
      query: ({ id, body }) => ({
        url: `/purchasing/suppliers/${id}`,
        method: 'PUT',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Supplier', id },
        { type: 'Supplier', id: 'LIST' },
        { type: 'PurchaseOrder', id: 'SUPPLIERS' },
        { type: 'SupplierPayable', id: 'LIST' },
      ],
    }),

    updateSupplierStatus: builder.mutation<
      SupplierDetailResponse,
      { id: string; body: UpdateSupplierStatusRequest }
    >({
      query: ({ id, body }) => ({
        url: `/purchasing/suppliers/${id}/status`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Supplier', id },
        { type: 'Supplier', id: 'LIST' },
        { type: 'PurchaseOrder', id: 'SUPPLIERS' },
        { type: 'PurchaseOrder', id: 'LIST' },
        { type: 'SupplierPayable', id: 'LIST' },
      ],
    }),

    upsertSupplierProduct: builder.mutation<
      SupplierProductResponse,
      { id: string; body: UpsertSupplierProductRequest }
    >({
      query: ({ id, body }) => ({
        url: `/purchasing/suppliers/${id}/products`,
        method: 'PUT',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Supplier', id },
        { type: 'Supplier', id: 'LIST' },
        { type: 'PurchaseOrder', id: `SUPPLIER_ITEMS_${id}` },
      ],
    }),

    removeSupplierProduct: builder.mutation<void, { id: string; productId: string }>({
      query: ({ id, productId }) => ({
        url: `/purchasing/suppliers/${id}/products/${productId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Supplier', id },
        { type: 'Supplier', id: 'LIST' },
        { type: 'PurchaseOrder', id: `SUPPLIER_ITEMS_${id}` },
      ],
    }),
  }),
})

export const {
  useGetSuppliersQuery,
  useGetSupplierDetailQuery,
  useLazyCheckSupplierDeactivationQuery,
  useGetSupplierProductOptionsQuery,
  useCreateSupplierMutation,
  useUpdateSupplierMutation,
  useUpdateSupplierStatusMutation,
  useUpsertSupplierProductMutation,
  useRemoveSupplierProductMutation,
} = supplierApi
