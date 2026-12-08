import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  PackagePlus,
  Trash2,
  Sparkles,
  Save,
  ArrowLeft,
  Building2,
  Warehouse,
  Calendar,
  FileText,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  useGetActiveSuppliersQuery,
  useLazyGetLowStockSuggestionsQuery,
} from '../api/purchaseOrderApi'
import {
  useGetSupplierContractDetailQuery,
  useListApplicableContractsQuery,
} from '../api/supplierContractApi'
import type {
  PurchaseOrderResponse,
  CreatePurchaseOrderRequest,
  UpdatePurchaseOrderRequest,
  SupplierItemOptionResponse,
  PoPriceSource,
} from '../types/purchaseOrder.types'
import { formatContractPaymentSummary } from '../types/supplierContract.types'
import { findContractsMatchingVariants } from '../lib/contractFlowRole'
import { CreatePoFromContractModal } from './CreatePoFromContractModal'
import { ProductSelectDrawer } from './ProductSelectDrawer'
import { buildAutoFillRows } from '../lib/poAutoFill'
import { formatUnitCostVnd } from '../lib/quotationPricePreview'

export interface EditorItemRow {
  variantId: string
  sku: string
  productName: string
  unit: string
  quantity: number | string
  unitCost?: number | string | null
  lastSupplyPrice?: number | null
  priceSource?: PoPriceSource | null
  initialUnitCost?: number | null
}

interface PurchaseOrderEditorProps {
  mode: 'create' | 'edit'
  initialData?: PurchaseOrderResponse
  isSubmitting?: boolean
  onSubmitCreate?: (data: CreatePurchaseOrderRequest) => Promise<void>
  onSubmitEdit?: (data: UpdatePurchaseOrderRequest) => Promise<void>
}

export function PurchaseOrderEditor({
  mode,
  initialData,
  isSubmitting = false,
  onSubmitCreate,
  onSubmitEdit,
}: PurchaseOrderEditorProps) {
  const navigate = useNavigate()
  const isContractPo = Boolean(initialData?.supplierContractId)

  // Header State - Using real system warehouse WH_MAIN
  const [supplierId, setSupplierId] = useState(initialData?.supplierId ?? '')
  const warehouseCode = initialData?.warehouseCode ?? 'WH_MAIN'
  const [expectedDate, setExpectedDate] = useState(initialData?.expectedDate ?? '')
  const [note, setNote] = useState(initialData?.note ?? '')

  // Items State
  const [items, setItems] = useState<EditorItemRow[]>(() => {
    if (!initialData?.items) return []
    return initialData.items.map((it) => ({
      variantId: it.variantId,
      sku: it.sku,
      productName: it.productName,
      unit: it.unit,
      quantity: it.quantity,
      unitCost: it.unitCost,
      lastSupplyPrice: it.lastSupplyPrice,
      priceSource: it.priceSource ?? null,
      initialUnitCost: it.unitCost ?? null,
    }))
  })

  // Drawer & Autofill State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  // Queries (Real APIs)
  const { data: suppliers = [], isLoading: isLoadingSuppliers } = useGetActiveSuppliersQuery()
  const [triggerLowStock, { isFetching: isAutofilling }] = useLazyGetLowStockSuggestionsQuery()
  const { data: contractDetail } = useGetSupplierContractDetailQuery(
    initialData?.supplierContractId ?? '',
    { skip: !initialData?.supplierContractId },
  )
  const { data: applicableContracts = [] } = useListApplicableContractsQuery(
    { supplierId },
    { skip: mode !== 'create' || !supplierId },
  )
  const [contractModalId, setContractModalId] = useState<string | null>(null)

  const contractAllowedVariantIds = useMemo(
    () => (isContractPo && contractDetail ? contractDetail.items.map((i) => i.variantId) : undefined),
    [isContractPo, contractDetail],
  )

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.supplierId === supplierId),
    [suppliers, supplierId]
  )

  const selectedVariantIds = useMemo(() => items.map((i) => i.variantId), [items])

  const matchingCreateContracts = useMemo(
    () => (mode === 'create' ? findContractsMatchingVariants(applicableContracts, selectedVariantIds) : []),
    [mode, applicableContracts, selectedVariantIds],
  )

  // Calculation for Edit Mode
  const lineTotals = useMemo(() => {
    return items.map((it) => {
      const q = typeof it.quantity === 'number' ? it.quantity : parseFloat(String(it.quantity)) || 0
      const c =
        it.unitCost === undefined || it.unitCost === null || it.unitCost === ''
          ? 0
          : typeof it.unitCost === 'number'
          ? it.unitCost
          : parseFloat(String(it.unitCost)) || 0
      if (c < 0) return 0
      return q * c
    })
  }, [items])

  const grandTotal = useMemo(() => {
    return lineTotals.reduce((sum, val) => sum + val, 0)
  }, [lineTotals])

  // Format helpers
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val)
  }

  // Handlers
  const handleAddItemFromDrawer = (item: SupplierItemOptionResponse) => {
    const contractItem = isContractPo
      ? contractDetail?.items.find((ci) => ci.variantId === item.variantId)
      : undefined
    const resolvedCost = contractItem
      ? contractItem.convertedPreVatUnitCost
      : item.lastSupplyPrice ?? null
    setItems((prev) => [
      ...prev,
      {
        variantId: item.variantId,
        sku: item.sku,
        productName: item.productName,
        unit: item.unit,
        quantity: 1,
        unitCost: resolvedCost,
        lastSupplyPrice: item.lastSupplyPrice,
        priceSource: contractItem ? 'CONTRACT' : null,
        initialUnitCost: resolvedCost,
      },
    ])
    toast.success(`Đã thêm "${item.productName}" vào đơn mua`)
  }

  const handleRemoveItem = (index: number) => {
    const item = items[index]
    setItems((prev) => prev.filter((_, idx) => idx !== index))
    if (item) {
      toast.info(`Đã xóa "${item.productName}" khỏi danh sách`)
    }
  }

  const handleQuantityChange = (index: number, val: string) => {
    setItems((prev) =>
      prev.map((it, idx) => (idx === index ? { ...it, quantity: val } : it))
    )
  }

  const handleUnitCostChange = (index: number, val: string) => {
    setItems((prev) =>
      prev.map((it, idx) => (idx === index ? { ...it, unitCost: val } : it))
    )
  }

  const handleAutoFill = async () => {
    if (!supplierId) {
      toast.error('Vui lòng chọn nhà cung cấp trước khi gợi ý')
      return
    }
    try {
      const suggestions = await triggerLowStock(supplierId).unwrap()
      if (!suggestions || suggestions.length === 0) {
        toast.info('Không có sản phẩm nào thuộc danh mục của nhà cung cấp này đạt ngưỡng sắp hết')
        return
      }

      const { newRows, alreadyInListCount } = buildAutoFillRows(
        suggestions,
        items.map((i) => i.variantId)
      )

      if (newRows.length > 0) {
        setItems((prev) => {
          const prevIds = new Set(prev.map((i) => i.variantId))
          const uniqueRows = newRows.filter((row) => !prevIds.has(row.variantId))
          return [...prev, ...uniqueRows]
        })
        toast.success(`Đã tự động thêm ${newRows.length} sản phẩm sắp hết vào đơn mua`)
      } else if (alreadyInListCount > 0) {
        toast.info('Tất cả sản phẩm gợi ý đã có trong danh sách đơn mua')
      } else {
        toast.info('Không có sản phẩm nào cần đặt thêm')
      }
    } catch (err: any) {
      toast.error(err?.data?.message || 'Không thể lấy gợi ý đặt hàng')
    }
  }

  const validateAndSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (mode === 'create' && !supplierId) {
      toast.error('Vui lòng chọn nhà cung cấp')
      return
    }

    if (items.length === 0) {
      toast.error('Vui lòng thêm ít nhất một sản phẩm vào đơn mua hàng')
      return
    }

    // Validate quantities and unit costs
    for (const it of items) {
      const q = typeof it.quantity === 'number' ? it.quantity : parseFloat(String(it.quantity))
      if (isNaN(q) || q <= 0) {
        toast.error(`Số lượng của "${it.productName}" không hợp lệ (phải là số lớn hơn 0, không được nhập chữ hay số âm)`)
        return
      }

      if (mode === 'edit' && it.unitCost !== null && it.unitCost !== undefined && it.unitCost !== '') {
        const c = typeof it.unitCost === 'number' ? it.unitCost : parseFloat(String(it.unitCost))
        if (isNaN(c) || c < 0) {
          toast.error(`Đơn giá của "${it.productName}" không được âm hoặc chứa chữ`)
          return
        }
      }
    }

    try {
      if (mode === 'create' && onSubmitCreate) {
        await onSubmitCreate({
          supplierId,
          warehouseCode,
          expectedDate: expectedDate || undefined,
          note: note.trim() || undefined,
          items: items.map((it) => ({
            variantId: it.variantId,
            quantity: typeof it.quantity === 'number' ? it.quantity : parseFloat(String(it.quantity)),
          })),
        })
      } else if (mode === 'edit' && onSubmitEdit && initialData) {
        await onSubmitEdit({
          expectedDate: expectedDate || undefined,
          note: note.trim() || undefined,
          version: initialData.version,
          items: items.map((it) => ({
            variantId: it.variantId,
            quantity: typeof it.quantity === 'number' ? it.quantity : parseFloat(String(it.quantity)),
            unitCost:
              it.unitCost === null || it.unitCost === undefined || it.unitCost === ''
                ? null
                : typeof it.unitCost === 'number'
                ? it.unitCost
                : parseFloat(String(it.unitCost)),
          })),
        })
      }
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Có lỗi xảy ra khi lưu đơn mua hàng')
    }
  }

  return (
    <>
    <form onSubmit={validateAndSubmit} noValidate className="space-y-6">
      {/* Header card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/app/purchase-orders')}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {mode === 'create' ? 'Tạo đơn mua hàng (PO)' : `Chỉnh sửa PO: ${initialData?.poCode}`}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {mode === 'create'
                  ? 'Giai đoạn 1: Chọn NCC, sản phẩm & số lượng dự kiến gửi báo giá'
                  : 'Giai đoạn 2: Cập nhật đơn giá thương lượng, điều khoản thỏa thuận và hạn giao'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/app/purchase-orders')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors shadow-sm flex items-center gap-2 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {isSubmitting ? 'Đang lưu...' : mode === 'create' ? 'Lưu PO nháp' : 'Cập nhật PO'}
            </button>
          </div>
        </div>

        {/* Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
          {/* Supplier */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              Nhà cung cấp <span className="text-rose-500">*</span>
            </label>
            {mode === 'create' ? (
              <select
                value={supplierId}
                onChange={(e) => {
                  setSupplierId(e.target.value)
                  setItems([]) // clear items if supplier changes
                }}
                disabled={isLoadingSuppliers}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
              >
                <option value="">-- Chọn nhà cung cấp --</option>
                {suppliers.map((s) => (
                  <option key={s.supplierId} value={s.supplierId}>
                    {s.supplierName} ({s.supplierCode})
                  </option>
                ))}
              </select>
            ) : (
              <div className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium">
                {initialData?.supplierName} ({initialData?.supplierCode})
              </div>
            )}
          </div>

          {/* Warehouse - Real warehouse in system WH_MAIN */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Warehouse className="w-3.5 h-3.5 text-slate-400" />
              Kho nhận hàng <span className="text-rose-500">*</span>
            </label>
            <div className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-medium flex items-center justify-between">
              <span>Kho Tổng ({warehouseCode})</span>
              <span className="text-[11px] text-slate-500 bg-slate-200 px-1.5 py-0.5 rounded">Mặc định</span>
            </div>
          </div>

          {/* Expected Delivery Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              Ngày giao hàng dự kiến
            </label>
            <input
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
            />
          </div>
        </div>

        {/* Note */}
        <div className="mt-4">
          <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            Ghi chú / Điều khoản thỏa thuận (Zalo, thanh toán, giao hàng)
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ví dụ: Đã chốt qua Zalo, thanh toán 50% khi nhận hàng, giao tại kho Tổng..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white placeholder:text-slate-400"
          />
        </div>

        {matchingCreateContracts.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-3 text-xs text-teal-900">
            <div>
              <span className="font-bold">Gợi ý Hợp đồng nguyên tắc: </span>
              NCC đang có hợp đồng hiệu lực (
              <span className="font-mono font-semibold">
                {matchingCreateContracts.map((c) => c.contractCode).join(', ')}
              </span>
              ) áp dụng cho SKU bạn vừa chọn.
            </div>
            <button
              type="button"
              onClick={() => setContractModalId(matchingCreateContracts[0].supplierContractId)}
              className="shrink-0 rounded-lg border border-teal-300 bg-white px-3 py-1.5 font-semibold text-teal-800 hover:bg-teal-100"
            >
              Chuyển sang Đặt theo hợp đồng
            </button>
          </div>
        )}

        {isContractPo && (
          <div className="mt-4 rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-3 text-xs text-teal-900">
            <span className="font-bold">PO theo hợp đồng nguyên tắc {initialData?.supplierContractCode}: </span>
            Đơn giá đã được khóa cố định theo hợp đồng (không thể tự sửa giá). Thanh toán:{' '}
            <strong>
              {formatContractPaymentSummary(
                initialData?.paymentType,
                initialData?.paymentDays,
                initialData?.paymentDueDate,
              )}
            </strong>
          </div>
        )}

        {initialData?.warnings && initialData.warnings.length > 0 && (
          <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <div className="font-bold">Cảnh báo hạn mức hợp đồng (PO vẫn lưu DRAFT nhưng sẽ bị chặn khi Xác nhận):</div>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {initialData.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Items Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">
              Danh sách sản phẩm đặt mua ({items.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
              <span>
                {mode === 'create'
                  ? 'Giai đoạn 1: Chỉ nhập số lượng, đơn giá sẽ được bổ sung sau khi NCC báo giá'
                  : 'Giai đoạn 2: Nhập đơn giá nhập đã thỏa thuận (hỗ trợ tối đa 4 chữ số thập phân)'}
              </span>
              {initialData?.supplierContractCode && (
                <span className="inline-flex items-center rounded bg-teal-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-700 border border-teal-200">
                  Hợp đồng: {initialData.supplierContractCode}
                </span>
              )}
              {initialData?.supplierQuotationCode && (
                <span className="inline-flex items-center rounded bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700 border border-indigo-200">
                  Báo giá: {initialData.supplierQuotationCode}
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {mode === 'create' && (
              <button
                type="button"
                onClick={handleAutoFill}
                disabled={!supplierId || isAutofilling}
                className="px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                {isAutofilling ? 'Đang gợi ý...' : 'Auto-Fill hàng sắp hết'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              disabled={!supplierId}
              className="px-3 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              Thêm sản phẩm
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <PackagePlus className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            <p className="text-sm">Chưa có sản phẩm nào được chọn.</p>
            <p className="text-xs mt-1">
              {!supplierId
                ? 'Vui lòng chọn nhà cung cấp ở trên trước khi chọn sản phẩm.'
                : 'Nhấn "Thêm sản phẩm" hoặc "Auto-Fill hàng sắp hết" để bắt đầu.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-100 font-semibold">
                <tr>
                  <th className="px-4 py-3 w-12 text-center">STT</th>
                  <th className="px-4 py-3">Mã SKU</th>
                  <th className="px-4 py-3">Tên sản phẩm</th>
                  <th className="px-4 py-3 text-center">ĐVT</th>
                  <th className="px-4 py-3 text-right w-36">Số lượng đặt</th>
                  {mode === 'edit' && (
                    <>
                      <th className="px-4 py-3 text-right w-44">Đơn giá nhập (đ)</th>
                      <th className="px-4 py-3 text-right">Giá nhập gần nhất</th>
                      <th className="px-4 py-3 text-right w-44">Thành tiền</th>
                    </>
                  )}
                  <th className="px-4 py-3 text-center w-16">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((row, idx) => (
                  <tr key={row.variantId} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-3 text-center text-xs text-slate-400 font-mono">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                      {row.sku}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {row.productName}
                    </td>
                    <td className="px-4 py-3 text-center text-xs text-slate-600 font-medium">
                      {row.unit}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={row.quantity ?? ''}
                        onChange={(e) => handleQuantityChange(idx, e.target.value)}
                        placeholder="Số lượng..."
                        className="w-28 px-2 py-1 text-right text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                      />
                    </td>
                    {mode === 'edit' && (
                      <>
                        <td className="px-4 py-3 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <input
                              type="number"
                              min="0"
                              step="0.0001"
                              value={row.unitCost ?? ''}
                              onChange={(e) => handleUnitCostChange(idx, e.target.value)}
                              readOnly={isContractPo}
                              disabled={isContractPo}
                              title={isContractPo ? 'Đơn giá khóa theo hợp đồng nguyên tắc' : undefined}
                              placeholder="Nhập giá NCC..."
                              className={`w-36 px-2 py-1 text-right text-sm border rounded-lg font-medium tabular-nums ${
                                isContractPo
                                  ? 'border-teal-200 bg-slate-50 text-slate-600 cursor-not-allowed'
                                  : 'border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500'
                              }`}
                            />
                            {(() => {
                              if (isContractPo || row.priceSource === 'CONTRACT') {
                                return (
                                  <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 border border-teal-200">
                                    Hợp đồng (đã khóa)
                                  </span>
                                )
                              }
                              const raw = row.unitCost
                              const num =
                                raw === null || raw === undefined || raw === ''
                                  ? null
                                  : typeof raw === 'number'
                                  ? raw
                                  : parseFloat(String(raw))
                              const matchesQuote =
                                row.priceSource === 'QUOTATION' &&
                                row.initialUnitCost != null &&
                                num !== null &&
                                !Number.isNaN(num) &&
                                Math.abs(num - row.initialUnitCost) <= 1e-9
                              if (matchesQuote) {
                                return (
                                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                                    Báo giá
                                  </span>
                                )
                              }
                              if (num !== null && !Number.isNaN(num)) {
                                return (
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                    Nhập tay
                                  </span>
                                )
                              }
                              return null
                            })()}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-slate-500 font-medium tabular-nums">
                          {row.lastSupplyPrice != null ? formatUnitCostVnd(row.lastSupplyPrice) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {formatCurrency(lineTotals[idx])}
                        </td>
                      </>
                    )}
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Xóa dòng"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer calculation in Edit mode */}
        {mode === 'edit' && items.length > 0 && (
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              * Tổng giá trị đơn mua được tính từ các dòng đã nhập đơn giá thỏa thuận
            </span>
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-slate-700">Tổng giá trị đơn mua:</span>
              <span className="text-lg font-bold text-sky-600">
                {formatCurrency(grandTotal)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Product Drawer */}
      <ProductSelectDrawer
        isOpen={isDrawerOpen}
        supplierId={supplierId}
        supplierName={selectedSupplier?.supplierName}
        selectedVariantIds={selectedVariantIds}
        allowedVariantIds={contractAllowedVariantIds}
        onClose={() => setIsDrawerOpen(false)}
        onSelectItem={handleAddItemFromDrawer}
      />
    </form>

    {contractModalId && (
      <CreatePoFromContractModal
        isOpen
        supplierContractId={contractModalId}
        prefillQtyByVariant={Object.fromEntries(
          items.map((it) => [it.variantId, Number(it.quantity) || 1]),
        )}
        onClose={() => setContractModalId(null)}
      />
    )}
    </>
  )
}
