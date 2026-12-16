/**
 * Kiểu dữ liệu cho nghiệp vụ Nhập kho theo đơn mua hàng (UC-32).
 * Phản chiếu đúng DTO của backend (inventory goods-receipts + purchasing receivable view).
 */

/** Một dòng đơn mua còn có thể nhận, trả về từ GET /inventory/goods-receipts/receivable/{poId}. */
export interface ReceivableItemView {
  purchaseOrderItemId: string
  variantId: string
  sku?: string
  productName?: string
  unit: string
  unitCost?: number | null
  quantityOrdered: number
  quantityReceived: number
  remainingQty: number
}

/** Snapshot đơn mua hàng phục vụ lập phiếu nhập kho. */
export interface ReceivablePurchaseOrderView {
  purchaseOrderId: string
  poCode: string
  status: string
  receivable: boolean
  warehouseCode: string
  supplierId: string
  items: ReceivableItemView[]
}

/** Một dòng số lượng thực nhận gửi lên khi lập phiếu. */
export interface CreateGoodsReceiptItemRequest {
  purchaseOrderItemId: string
  quantity: number
}

/** Body tạo + xác nhận phiếu nhập kho (Hướng B: một hành động). */
export interface CreateGoodsReceiptRequest {
  /** Mã chống ghi trùng; gửi lại cùng nội dung với cùng mã sẽ không tạo thêm phiếu. */
  idempotencyKey: string
  purchaseOrderId: string
  supplierInvoiceNo?: string
  invoiceImageUrl?: string
  note?: string
  items: CreateGoodsReceiptItemRequest[]
}

/** Một dòng chi tiết của phiếu nhập kho trả về. */
export interface GoodsReceiptItemResponse {
  goodsReceiptItemId: string
  purchaseOrderItemId: string
  variantId?: string
  sku?: string | null
  productName?: string | null
  unit: string
  orderedQty?: number | null
  quantity: number
  unitCost: number
  lineTotal: number
}

/** Phiếu nhập kho trả về. */
export interface GoodsReceiptResponse {
  goodsReceiptId: string
  receiptCode: string
  purchaseOrderId: string
  poCode?: string | null
  warehouseCode?: string | null
  supplierId?: string | null
  supplierCode?: string | null
  supplierName?: string | null
  supplierPhone?: string | null
  supplierAddress?: string | null
  supplierTaxCode?: string | null
  status: string
  receiptDate: string
  supplierInvoiceNo?: string | null
  invoiceImageUrl?: string | null
  totalAmount: number
  totalQuantity?: number | null
  itemCount?: number | null
  note?: string | null
  createdBy: string
  createdByName?: string | null
  confirmedBy?: string | null
  confirmedByName?: string | null
  confirmedAt?: string | null
  createdAt: string
  items?: GoodsReceiptItemResponse[]
}
