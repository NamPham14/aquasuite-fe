import { baseApi } from '../../../shared/api/baseApi.ts'
import type {
  CreateGoodsReceiptRequest,
  GoodsReceiptResponse,
  ReceivablePurchaseOrderView,
} from '../types/goodsReceipt.types.ts'

/**
 * Endpoints RTK Query cho nghiệp vụ Nhập kho theo đơn mua hàng (UC-32).
 * Dùng chung baseApi; tạo phiếu sẽ invalidate cả GoodsReceipt lẫn PurchaseOrder
 * để màn chi tiết PO (tiến độ nhận + lịch sử phiếu) tự cập nhật.
 */
export const goodsReceiptApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** Lấy snapshot PO (dòng còn phải nhận) để lập phiếu. */
    getReceivablePurchaseOrder: builder.query<ReceivablePurchaseOrderView, string>({
      query: (purchaseOrderId) => `/inventory/goods-receipts/receivable/${purchaseOrderId}`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, poId) => [{ type: 'GoodsReceipt', id: `RECEIVABLE-${poId}` }],
    }),

    /** Lập và xác nhận phiếu nhập kho (một hành động atomic). */
    createGoodsReceipt: builder.mutation<GoodsReceiptResponse, CreateGoodsReceiptRequest>({
      query: (body) => ({
        url: '/inventory/goods-receipts',
        method: 'POST',
        body,
      }),
      transformResponse: (res: any) => res?.data ?? res,
      invalidatesTags: (_res, _err, body) => [
        { type: 'GoodsReceipt', id: 'LIST' },
        { type: 'GoodsReceipt', id: `RECEIVABLE-${body.purchaseOrderId}` },
        { type: 'GoodsReceipt', id: `PO-${body.purchaseOrderId}` },
        // Đồng bộ lại tiến độ nhận trên màn chi tiết đơn mua hàng, tồn kho và danh mục bán hàng.
        { type: 'PurchaseOrder', id: body.purchaseOrderId },
        { type: 'PurchaseOrder', id: 'LIST' },
        'Inventory',
        { type: 'SalesCatalog', id: 'LIST' },
        // Nhập kho tính lại giá vốn SKU: làm mới trang biến thể, nhật ký thay đổi giá và báo cáo dùng giá vốn.
        'Variant',
        'AuditLog',
        'FinancialReport',
      ],
    }),

    /** Chi tiết một phiếu nhập kho kèm danh sách dòng. */
    getGoodsReceipt: builder.query<GoodsReceiptResponse, string>({
      query: (goodsReceiptId) => `/inventory/goods-receipts/${goodsReceiptId}`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, id) => [{ type: 'GoodsReceipt', id }],
    }),

    /** Danh sách phiếu nhập kho của một đơn mua hàng (mới nhất trước). */
    getGoodsReceiptsByPurchaseOrder: builder.query<GoodsReceiptResponse[], string>({
      query: (purchaseOrderId) =>
        `/inventory/goods-receipts/by-purchase-order/${purchaseOrderId}`,
      transformResponse: (res: any) => res?.data ?? res,
      providesTags: (_res, _err, poId) => [{ type: 'GoodsReceipt', id: `PO-${poId}` }],
    }),

    /** Xuất file PDF Phiếu nhập kho (trả về blob URL để tải xuống). */
    downloadGoodsReceiptPdf: builder.mutation<string, string>({
      query: (goodsReceiptId) => ({
        url: `/inventory/goods-receipts/${goodsReceiptId}/pdf`,
        cache: 'no-store',
        responseHandler: async (response) =>
          response.ok ? URL.createObjectURL(await response.blob()) : response.json(),
      }),
    }),

    /** Tải Blob PDF Phiếu nhập kho để tự động đính kèm làm chứng từ gốc phiếu chi. */
    fetchGoodsReceiptPdfBlob: builder.query<Blob, string>({
      query: (goodsReceiptId) => ({
        url: `/inventory/goods-receipts/${goodsReceiptId}/pdf`,
        method: 'GET',
        cache: 'no-store',
        responseHandler: (response) => response.blob(),
      }),
    }),
  }),
  overrideExisting: false,
})

export const {
  useGetReceivablePurchaseOrderQuery,
  useCreateGoodsReceiptMutation,
  useGetGoodsReceiptQuery,
  useLazyGetGoodsReceiptQuery,
  useGetGoodsReceiptsByPurchaseOrderQuery,
  useDownloadGoodsReceiptPdfMutation,
  useLazyFetchGoodsReceiptPdfBlobQuery,
} = goodsReceiptApi

export function triggerBlobDownload(blobUrl: string, filename: string) {
  const anchor = document.createElement('a')
  anchor.href = blobUrl
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
}
