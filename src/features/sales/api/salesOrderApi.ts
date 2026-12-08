import { baseApi } from '../../../shared/api/baseApi.ts'
import type { PageResponse } from '../../../shared/api/types.ts'
import type {
  AdjustOrReplaceEInvoiceRequest,
  ConfirmOnlineOrderRequest,
  CreateDraftInvoiceRequest,
  CreateNotice04SsRequest,
  CreateSalesOrderRequest,
  CreditCheckRequest,
  CreditCheckResponse,
  CustomerCreditSummaryResponse,
  EInvoiceComplianceHistoryResponse,
  EInvoiceErrorNoticeResponse,
  EInvoiceIntegrationLogResponse,
  IssueElectronicInvoiceRequest,
  LinkElectronicInvoiceRequest,
  OrderPaymentSummaryResponse,
  RejectOnlineOrderRequest,
  SalesInvoiceListItemResponse,
  SalesInvoiceResponse,
  SalesInvoiceSearchParams,
  SalesInvoiceStatsResponse,
  SalesOrderDetailResponse,
  SalesOrderFilterParams,
  SalesOrderSummaryResponse,
  SendElectronicInvoiceEmailRequest,
  UpdateOrderFulfillmentRequest,
  UpdateSalesInvoiceRequest,
} from '../types/salesOrder.types'

function cleanParams(obj: Record<string, unknown>) {
  const result: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined && val !== null && val !== '') {
      result[key] = val
    }
  }
  return result
}

export const salesOrderApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSalesOrders: builder.query<PageResponse<SalesOrderSummaryResponse>, SalesOrderFilterParams | void>({
      query: (params) => {
        let mappedParams: Record<string, unknown> | undefined
        if (params) {
          const { page, ...rest } = params
          mappedParams = {
            ...rest,
            page: page !== undefined ? Math.max(0, page - 1) : 0,
          }
        }
        return {
          url: '/sales/orders',
          params: mappedParams ? cleanParams(mappedParams) : undefined,
        }
      },
      transformResponse: (res: any) => {
        const payload = res?.data ?? res
        // Chuẩn hóa cấu trúc Page từ Spring Data (page, size, totalElements, totalPages, content)
        if (payload?.content && Array.isArray(payload.content)) {
          return {
            items: payload.content,
            totalElements: payload.totalElements ?? payload.content.length,
            page: (payload.number ?? 0) + 1,
            size: payload.size ?? 20,
            totalPages: payload.totalPages ?? 1,
          }
        }
        return payload
      },
      providesTags: (result) => [
        { type: 'SalesOrder', id: 'LIST' },
        ...(result?.items?.map(({ orderId }) => ({ type: 'SalesOrder' as const, id: orderId })) ?? []),
      ],
    }),

    getSalesOrderById: builder.query<SalesOrderDetailResponse, string>({
      query: (orderId) => `/sales/orders/${orderId}`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, id) => [{ type: 'SalesOrder', id }],
    }),

    createSalesOrder: builder.mutation<SalesOrderDetailResponse, CreateSalesOrderRequest>({
      query: (body) => ({
        url: '/sales/orders',
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (res) => [
        { type: 'SalesOrder', id: 'LIST' },
        { type: 'SalesOrder', id: 'ME_LIST' },
        { type: 'Quotation', id: 'CUSTOMER_OPTIONS' },
        { type: 'SalesCatalog', id: 'LIST' },
        'Inventory',
        { type: 'CustomerDebt', id: 'LIST' },
        { type: 'CustomerDebt', id: 'STATS' },
        { type: 'CustomerDebt', id: 'ME' },
        ...(res?.customerId ? [{ type: 'CustomerDebt' as const, id: res.customerId }] : []),
      ],
    }),

    // ========== TÍCH HỢP HÀO (CREDIT CONTROL) ==========
    getCustomerCreditSummary: builder.query<CustomerCreditSummaryResponse, string>({
      query: (customerId) => `/finance/credit-control/customers/${customerId}/summary`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, customerId) => [
        { type: 'CustomerDebt', id: customerId },
        { type: 'CustomerDebt', id: 'LIST' },
      ],
      keepUnusedDataFor: 0,
    }),

    checkCustomerCredit: builder.mutation<CreditCheckResponse, { customerId: string; body: CreditCheckRequest }>({
      query: ({ customerId, body }) => ({
        url: `/finance/customer-debts/${customerId}/credit-check`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
    }),

    // ========== TÍCH HỢP NAM (FINANCE PAYMENT SUMMARY) ==========
    getOrderPaymentSummary: builder.query<OrderPaymentSummaryResponse, string>({
      query: (orderId) => `/finance/orders/${orderId}/payment-summary`,
      transformResponse: (res: any) => res?.data ?? res,
      // Dùng chung tag 'OrderPayment' với các endpoint UC-23 để tự làm mới sau khi ghi nhận.
      providesTags: (_res, _err, orderId) => [
        { type: 'OrderPayment', id: orderId },
        { type: 'OrderPayment', id: 'LIST' },
      ],
    }),

    // ========== QUẢN LÝ ĐIỀU PHỐI & HOÀN TẤT ĐƠN HÀNG (UC-21.2) ==========
    updateOrderFulfillment: builder.mutation<
      SalesOrderDetailResponse,
      { orderId: string; body: UpdateOrderFulfillmentRequest }
    >({
      query: ({ orderId, body }) => ({
        url: `/sales/orders/${orderId}/fulfillment`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { orderId }) => [
        { type: 'SalesOrder', id: orderId },
        { type: 'SalesOrder', id: 'LIST' },
        { type: 'SalesOrder', id: 'ME_LIST' },
        'OnlineOrder',
      ],
    }),

    completeSalesOrder: builder.mutation<SalesOrderDetailResponse, string>({
      query: (orderId) => ({
        url: `/sales/orders/${orderId}/complete`,
        method: 'PATCH',
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, orderId) => [
        { type: 'SalesOrder', id: orderId },
        { type: 'SalesOrder', id: 'LIST' },
        { type: 'SalesOrder', id: 'ME_LIST' },
        'OnlineOrder',
        'Inventory',
        'Variant',
        { type: 'SalesCatalog', id: 'LIST' },
        { type: 'StockReservation', id: orderId },
        { type: 'StockReservation', id: 'ORDER_LIST' },
        { type: 'WarrantyRecord', id: 'LIST' },
        { type: 'WarrantyRecord', id: 'MY_LIST' },
        'CustomerDebt',
      ],
    }),

    // ========== XÁC NHẬN & XỬ LÝ ĐƠN HÀNG ONLINE (UC-22) ==========
    confirmOnlineOrder: builder.mutation<
      SalesOrderDetailResponse,
      { orderId: string; body?: ConfirmOnlineOrderRequest }
    >({
      query: ({ orderId, body }) => ({
        url: `/sales/orders/${orderId}/confirm`,
        method: 'PATCH',
        body: body ?? {},
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { orderId }) => [
        { type: 'SalesOrder', id: orderId },
        { type: 'SalesOrder', id: 'LIST' },
        { type: 'SalesOrder', id: 'ME_LIST' },
        'OnlineOrder',
        { type: 'SalesInvoice', id: `ORDER-${orderId}` },
        { type: 'SalesInvoice', id: 'LIST' },
        { type: 'OrderPayment', id: orderId },
        { type: 'StockReservation', id: orderId },
        { type: 'StockReservation', id: 'ORDER_LIST' },
        'Inventory',
        { type: 'SalesCatalog', id: 'LIST' },
      ],
    }),

    rejectOnlineOrder: builder.mutation<
      SalesOrderDetailResponse,
      { orderId: string; body: RejectOnlineOrderRequest }
    >({
      query: ({ orderId, body }) => ({
        url: `/sales/orders/${orderId}/reject`,
        method: 'PATCH',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { orderId }) => [
        { type: 'SalesOrder', id: orderId },
        { type: 'SalesOrder', id: 'LIST' },
        { type: 'SalesOrder', id: 'ME_LIST' },
        'OnlineOrder',
        { type: 'OrderPayment', id: orderId },
        { type: 'StockReservation', id: orderId },
        { type: 'StockReservation', id: 'ORDER_LIST' },
        'Inventory',
        { type: 'SalesCatalog', id: 'LIST' },
      ],
    }),

    syncOnlineOrderPayosPayment: builder.mutation<SalesOrderDetailResponse, string>({
      query: (orderId) => ({
        url: `/sales/orders/${orderId}/payos/sync`,
        method: 'POST',
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, orderId) => [
        { type: 'SalesOrder', id: orderId },
        { type: 'SalesOrder', id: 'LIST' },
        { type: 'SalesOrder', id: 'ME_LIST' },
        'OnlineOrder',
        { type: 'OrderPayment', id: orderId },
        { type: 'PaymentAllocation', id: 'QUEUE' },
        'CustomerDebt',
      ],
    }),

    // ========== QUẢN LÝ HÓA ĐƠN BÁN HÀNG (DRAFT -> ISSUED & HĐ ĐIỆN TỬ) ==========
    getSalesInvoices: builder.query<PageResponse<SalesInvoiceListItemResponse>, SalesInvoiceSearchParams | void>({
      query: (params) => {
        const search = new URLSearchParams()
        if (params?.keyword?.trim()) search.set('keyword', params.keyword.trim())
        if (params?.status && params.status !== 'ALL') search.set('status', params.status)
        if (params?.eInvoiceStatus && params.eInvoiceStatus !== 'ALL') {
          search.set('eInvoiceStatus', params.eInvoiceStatus)
        }
        if (params?.invoiceType && params.invoiceType !== 'ALL') search.set('invoiceType', params.invoiceType)
        search.set('page', String(params?.page ?? 0))
        search.set('size', String(params?.size ?? 15))
        if (params?.sortBy) search.set('sortBy', params.sortBy)
        if (params?.direction) search.set('direction', params.direction)
        return `/sales/invoices?${search.toString()}`
      },
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: [{ type: 'SalesInvoice', id: 'LIST' }],
    }),

    getSalesInvoiceStats: builder.query<SalesInvoiceStatsResponse, void>({
      query: () => '/sales/invoices/stats',
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: [{ type: 'SalesInvoice', id: 'LIST' }],
    }),

    linkElectronicInvoice: builder.mutation<
      SalesInvoiceResponse,
      { invoiceId: string; orderId?: string; body: LinkElectronicInvoiceRequest }
    >({
      query: ({ invoiceId, body }) => ({
        url: `/sales/invoices/${invoiceId}/electronic-integration`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { orderId }) => [
        ...(orderId ? [{ type: 'SalesInvoice' as const, id: `ORDER-${orderId}` }] : []),
        { type: 'SalesInvoice', id: 'LIST' },
        ...(orderId ? [{ type: 'SalesOrder' as const, id: orderId }] : []),
        { type: 'PaymentAllocation', id: 'QUEUE' },
        'CustomerDebt',
      ],
    }),

    getOrderInvoices: builder.query<SalesInvoiceResponse[], string>({
      query: (orderId) => `/sales/orders/${orderId}/invoices`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, orderId) => [
        { type: 'SalesInvoice', id: `ORDER-${orderId}` },
        { type: 'SalesInvoice', id: 'LIST' },
      ],
    }),

    createDraftInvoice: builder.mutation<
      SalesInvoiceResponse,
      { orderId: string; body: CreateDraftInvoiceRequest }
    >({
      query: ({ orderId, body }) => ({
        url: `/sales/orders/${orderId}/invoices`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { orderId }) => [
        { type: 'SalesInvoice', id: `ORDER-${orderId}` },
        { type: 'SalesInvoice', id: 'LIST' },
        { type: 'SalesOrder', id: orderId },
        { type: 'SalesOrder', id: 'LIST' },
        { type: 'OrderPayment', id: orderId },
        'Inventory',
        'Variant',
        { type: 'SalesCatalog', id: 'LIST' },
      ],
    }),

    updateDraftInvoice: builder.mutation<
      SalesInvoiceResponse,
      { invoiceId: string; orderId: string; body: UpdateSalesInvoiceRequest }
    >({
      query: ({ invoiceId, body }) => ({
        url: `/sales/invoices/${invoiceId}`,
        method: 'PUT',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { orderId }) => [
        { type: 'SalesInvoice', id: `ORDER-${orderId}` },
        { type: 'SalesInvoice', id: 'LIST' },
        { type: 'SalesOrder', id: orderId },
        { type: 'SalesOrder', id: 'LIST' },
        { type: 'OrderPayment', id: orderId },
        'Inventory',
        'Variant',
        { type: 'SalesCatalog', id: 'LIST' },
      ],
    }),

    issueSalesInvoice: builder.mutation<
      SalesInvoiceResponse,
      { invoiceId: string; orderId: string }
    >({
      query: ({ invoiceId }) => ({
        url: `/sales/invoices/${invoiceId}/issue`,
        method: 'POST',
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { orderId }) => [
        { type: 'SalesInvoice', id: `ORDER-${orderId}` },
        { type: 'SalesInvoice', id: 'LIST' },
        { type: 'SalesOrder', id: orderId },
        { type: 'SalesOrder', id: 'LIST' },
        { type: 'OrderPayment', id: orderId },
        'Delivery',
        { type: 'PaymentAllocation', id: 'QUEUE' },
        'CustomerDebt',
      ],
    }),

    cancelDraftInvoice: builder.mutation<void, { invoiceId: string; orderId: string }>({
      query: ({ invoiceId }) => ({
        url: `/sales/invoices/${invoiceId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { orderId }) => [
        { type: 'SalesInvoice', id: `ORDER-${orderId}` },
        { type: 'SalesInvoice', id: 'LIST' },
        { type: 'SalesOrder', id: orderId },
        { type: 'SalesOrder', id: 'LIST' },
        { type: 'OrderPayment', id: orderId },
        'Inventory',
        'Variant',
        { type: 'SalesCatalog', id: 'LIST' },
      ],
    }),

    // ========== UC-28: HÓA ĐƠN ĐIỆN TỬ (ADAPTER, EMAIL, 04/SS-HĐĐT, ĐIỀU CHỈNH / THAY THẾ) ==========
    issueElectronicInvoice: builder.mutation<
      SalesInvoiceResponse,
      { invoiceId: string; orderId?: string; body?: IssueElectronicInvoiceRequest }
    >({
      query: ({ invoiceId, body }) => ({
        url: `/sales/invoices/${invoiceId}/einvoice/issue`,
        method: 'POST',
        body: body ?? {},
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { invoiceId, orderId }) => [
        { type: 'SalesInvoice', id: 'LIST' },
        ...(orderId ? [{ type: 'SalesInvoice' as const, id: `ORDER-${orderId}` }] : []),
        ...(orderId ? [{ type: 'SalesOrder' as const, id: orderId }] : []),
        { type: 'EInvoiceCompliance', id: invoiceId },
        { type: 'PaymentAllocation', id: 'QUEUE' },
        'CustomerDebt',
      ],
    }),

    sendElectronicInvoiceEmail: builder.mutation<
      EInvoiceIntegrationLogResponse,
      { invoiceId: string; body?: SendElectronicInvoiceEmailRequest }
    >({
      query: ({ invoiceId, body }) => ({
        url: `/sales/invoices/${invoiceId}/einvoice/send-email`,
        method: 'POST',
        body: body ?? {},
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { invoiceId }) => [
        { type: 'SalesInvoice', id: 'LIST' },
        { type: 'EInvoiceCompliance', id: invoiceId },
      ],
    }),

    submitNotice04Ss: builder.mutation<
      EInvoiceErrorNoticeResponse,
      { invoiceId: string; orderId?: string; body: CreateNotice04SsRequest }
    >({
      query: ({ invoiceId, body }) => ({
        url: `/sales/invoices/${invoiceId}/einvoice/notice-04ss`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { invoiceId, orderId }) => [
        { type: 'SalesInvoice', id: 'LIST' },
        ...(orderId ? [{ type: 'SalesInvoice' as const, id: `ORDER-${orderId}` }] : []),
        { type: 'EInvoiceCompliance', id: invoiceId },
      ],
    }),

    adjustOrReplaceElectronicInvoice: builder.mutation<
      EInvoiceErrorNoticeResponse,
      { invoiceId: string; orderId?: string; body: AdjustOrReplaceEInvoiceRequest }
    >({
      query: ({ invoiceId, body }) => ({
        url: `/sales/invoices/${invoiceId}/einvoice/adjust-or-replace`,
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, { invoiceId, orderId }) => [
        { type: 'SalesInvoice', id: 'LIST' },
        ...(orderId ? [{ type: 'SalesInvoice' as const, id: `ORDER-${orderId}` }] : []),
        ...(orderId ? [{ type: 'SalesOrder' as const, id: orderId }] : []),
        { type: 'EInvoiceCompliance', id: invoiceId },
        { type: 'PaymentAllocation', id: 'QUEUE' },
        'CustomerDebt',
      ],
    }),

    getElectronicInvoiceHistory: builder.query<EInvoiceComplianceHistoryResponse, string>({
      query: (invoiceId) => `/sales/invoices/${invoiceId}/einvoice/history`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, invoiceId) => [{ type: 'EInvoiceCompliance', id: invoiceId }],
    }),

    getElectronicInvoiceNoticesByModificationRequest: builder.query<EInvoiceErrorNoticeResponse[], string>({
      query: (requestId) => `/sales/invoices/error-notices/by-modification-request/${requestId}`,
      transformResponse: (res: any) => res?.data ?? res ?? [],
      providesTags: (_res, _err, requestId) => [{ type: 'EInvoiceCompliance', id: `MOD-${requestId}` }],
    }),
  }),
})

export const {
  useGetSalesOrdersQuery,
  useGetSalesOrderByIdQuery,
  useLazyGetSalesOrderByIdQuery,
  useCreateSalesOrderMutation,
  useGetCustomerCreditSummaryQuery,
  useLazyGetCustomerCreditSummaryQuery,
  useCheckCustomerCreditMutation,
  useGetOrderPaymentSummaryQuery,
  useUpdateOrderFulfillmentMutation,
  useCompleteSalesOrderMutation,
  useConfirmOnlineOrderMutation,
  useRejectOnlineOrderMutation,
  useSyncOnlineOrderPayosPaymentMutation,
  useGetSalesInvoicesQuery,
  useGetSalesInvoiceStatsQuery,
  useLinkElectronicInvoiceMutation,
  useGetOrderInvoicesQuery,
  useLazyGetOrderInvoicesQuery,
  useCreateDraftInvoiceMutation,
  useUpdateDraftInvoiceMutation,
  useIssueSalesInvoiceMutation,
  useCancelDraftInvoiceMutation,
  useIssueElectronicInvoiceMutation,
  useSendElectronicInvoiceEmailMutation,
  useSubmitNotice04SsMutation,
  useAdjustOrReplaceElectronicInvoiceMutation,
  useGetElectronicInvoiceHistoryQuery,
  useGetElectronicInvoiceNoticesByModificationRequestQuery,
} = salesOrderApi
