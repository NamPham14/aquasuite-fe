import { baseApi } from '../../../shared/api/baseApi.ts'
import type { PageResponse } from '../../../shared/api/types.ts'
import type {
  CreateSupplierQuotationRequest,
  SupplierQuotationAttachment,
  SupplierQuotationExcelPreview,
  SupplierQuotationFilterParams,
  SupplierQuotationListItem,
  SupplierQuotationResponse,
  SupplierVariantMapping,
  UpdateSupplierQuotationRequest,
} from '../types/supplierQuotation.types.ts'

export const supplierQuotationApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listSupplierQuotations: builder.query<
      PageResponse<SupplierQuotationListItem>,
      SupplierQuotationFilterParams | void
    >({
      query: (params) => {
        const qs = new URLSearchParams()
        if (params?.search) qs.append('search', params.search)
        if (params?.supplierId) qs.append('supplierId', params.supplierId)
        if (params?.rfqId) qs.append('rfqId', params.rfqId)
        if (params?.status) qs.append('status', params.status)
        if (params?.expiredOnly) qs.append('expiredOnly', 'true')
        qs.append('page', String(Math.max(0, (params?.page ?? 1) - 1)))
        qs.append('size', String(params?.size ?? 20))
        return { url: `/purchasing/supplier-quotations?${qs.toString()}`, method: 'GET' }
      },
      transformResponse: (res: any) => {
        const d = res?.data ?? res ?? {}
        return {
          items: d.items ?? [],
          page: (d.page ?? 0) + 1,
          size: d.size ?? 20,
          totalElements: d.totalElements ?? 0,
          totalPages: d.totalPages ?? 0,
        }
      },
      providesTags: (result) => [
        { type: 'SupplierQuotation', id: 'LIST' },
        ...(result?.items?.map(({ supplierQuotationId }) => ({
          type: 'SupplierQuotation' as const,
          id: supplierQuotationId,
        })) ?? []),
      ],
    }),

    getSupplierQuotationDetail: builder.query<SupplierQuotationResponse, string>({
      query: (id) => `/purchasing/supplier-quotations/${id}`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, id) => [{ type: 'SupplierQuotation', id }],
    }),

    createSupplierQuotation: builder.mutation<SupplierQuotationResponse, CreateSupplierQuotationRequest>({
      query: (body) => ({
        url: '/purchasing/supplier-quotations',
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: [{ type: 'SupplierQuotation', id: 'LIST' }],
    }),

    updateSupplierQuotation: builder.mutation<
      SupplierQuotationResponse,
      { id: string; body: UpdateSupplierQuotationRequest }
    >({
      query: ({ id, body }) => ({
        url: `/purchasing/supplier-quotations/${id}`,
        method: 'PUT',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierQuotation', id },
        { type: 'SupplierQuotation', id: 'LIST' },
      ],
    }),

    uploadSupplierQuotationAttachment: builder.mutation<
      SupplierQuotationAttachment,
      { id: string; file: File }
    >({
      query: ({ id, file }) => {
        const formData = new FormData()
        formData.append('file', file)
        return {
          url: `/purchasing/supplier-quotations/${id}/attachments`,
          method: 'POST',
          body: formData,
        }
      },
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierQuotation', id },
        { type: 'SupplierQuotation', id: 'LIST' },
      ],
    }),

    deleteSupplierQuotationAttachment: builder.mutation<void, { id: string; attachmentId: string }>({
      query: ({ id, attachmentId }) => ({
        url: `/purchasing/supplier-quotations/${id}/attachments/${attachmentId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierQuotation', id },
        { type: 'SupplierQuotation', id: 'LIST' },
      ],
    }),

    verifyAndActivateSupplierQuotation: builder.mutation<
      SupplierQuotationResponse,
      { id: string; version?: number }
    >({
      query: ({ id, version }) => ({
        url: `/purchasing/supplier-quotations/${id}/verify-activate`,
        method: 'POST',
        body: { version },
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierQuotation', id },
        { type: 'SupplierQuotation', id: 'LIST' },
        { type: 'Rfq', id: 'LIST' },
        { type: 'Inventory', id: 'LIST' },
      ],
    }),

    acceptSupplierQuotation: builder.mutation<
      SupplierQuotationResponse,
      { id: string; version?: number }
    >({
      query: ({ id, version }) => ({
        url: `/purchasing/supplier-quotations/${id}/accept`,
        method: 'POST',
        body: { version },
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierQuotation', id },
        { type: 'SupplierQuotation', id: 'LIST' },
      ],
    }),

    archiveSupplierQuotation: builder.mutation<
      SupplierQuotationResponse,
      { id: string; version?: number; reason?: string }
    >({
      query: ({ id, version, reason }) => ({
        url: `/purchasing/supplier-quotations/${id}/archive`,
        method: 'POST',
        body: { version, reason },
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'SupplierQuotation', id },
        { type: 'SupplierQuotation', id: 'LIST' },
      ],
    }),

    cloneSupplierQuotation: builder.mutation<SupplierQuotationResponse, string>({
      query: (id) => ({
        url: `/purchasing/supplier-quotations/${id}/clone`,
        method: 'POST',
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, id) => [
        { type: 'SupplierQuotation', id },
        { type: 'SupplierQuotation', id: 'LIST' },
      ],
    }),

    mapSupplierQuotationItemVariant: builder.mutation<
      SupplierQuotationResponse,
      { id: string; itemId: string; variantId: string; version?: number }
    >({
      query: ({ id, itemId, variantId, version }) => ({
        url: `/purchasing/supplier-quotations/${id}/items/${itemId}/map-variant`,
        method: 'PATCH',
        body: { variantId, version },
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { id }) => [{ type: 'SupplierQuotation', id }],
    }),

    listSupplierVariantMappings: builder.query<SupplierVariantMapping[], string>({
      query: (supplierId) =>
        `/purchasing/supplier-quotations/variant-mappings?supplierId=${encodeURIComponent(supplierId)}`,
      transformResponse: (res: any) => res?.data ?? res ?? [],
    }),

    getSupplierQuotationExcelPreview: builder.query<
      SupplierQuotationExcelPreview,
      { id: string; attachmentId: string }
    >({
      query: ({ id, attachmentId }) =>
        `/purchasing/supplier-quotations/${id}/attachments/${attachmentId}/excel-preview`,
      transformResponse: (res: any) => res?.data ?? res,
    }),
  }),
})

export const {
  useListSupplierQuotationsQuery,
  useGetSupplierQuotationDetailQuery,
  useCreateSupplierQuotationMutation,
  useUpdateSupplierQuotationMutation,
  useUploadSupplierQuotationAttachmentMutation,
  useDeleteSupplierQuotationAttachmentMutation,
  useVerifyAndActivateSupplierQuotationMutation,
  useAcceptSupplierQuotationMutation,
  useArchiveSupplierQuotationMutation,
  useCloneSupplierQuotationMutation,
  useMapSupplierQuotationItemVariantMutation,
  useListSupplierVariantMappingsQuery,
  useGetSupplierQuotationExcelPreviewQuery,
} = supplierQuotationApi
