import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, FileCheck2, ShoppingCart, X } from 'lucide-react'
import { toast } from 'sonner'
import { useCreatePurchaseOrderFromContractMutation } from '../api/purchaseOrderApi'
import {
  useGetSupplierContractDetailQuery,
  useGetSupplierContractUsageQuery,
} from '../api/supplierContractApi'
import { formatContractPaymentSummary } from '../types/supplierContract.types'
import { formatUnitCostVnd } from '../lib/quotationPricePreview'
import {
  buildContractPoDraftLines,
  evaluateContractPoDraft,
} from '../lib/contractPoHelpers'

interface CreatePoFromContractModalProps {
  isOpen: boolean
  supplierContractId: string
  prefillQtyByVariant?: Record<string, number>
  onClose: () => void
  onCreated?: (purchaseOrderId: string) => void
}

export function CreatePoFromContractModal({
  isOpen,
  supplierContractId,
  prefillQtyByVariant,
  onClose,
  onCreated,
}: CreatePoFromContractModalProps) {
  const navigate = useNavigate()
  const { data: contract } = useGetSupplierContractDetailQuery(supplierContractId, {
    skip: !isOpen || !supplierContractId,
  })
  const { data: usage, isLoading: isLoadingUsage } = useGetSupplierContractUsageQuery(supplierContractId, {
    skip: !isOpen || !supplierContractId,
  })
  const [createPoFromContract, { isLoading: isSubmitting }] = useCreatePurchaseOrderFromContractMutation()

  const [qtyOverrides, setQtyOverrides] = useState<Record<string, string>>({})
  const [expectedDate, setExpectedDate] = useState('')
  const [note, setNote] = useState('')

  const lines = useMemo(() => {
    if (!isOpen) return []
    return buildContractPoDraftLines(usage, prefillQtyByVariant).map((line) =>
      qtyOverrides[line.variantId] !== undefined
        ? { ...line, quantity: qtyOverrides[line.variantId] }
        : line,
    )
  }, [isOpen, usage, prefillQtyByVariant, qtyOverrides])

  const preview = useMemo(
    () => evaluateContractPoDraft(lines, usage?.remainingAmount ?? null),
    [lines, usage?.remainingAmount],
  )

  if (!isOpen) return null

  const handleQtyChange = (variantId: string, val: string) => {
    setQtyOverrides((prev) => ({ ...prev, [variantId]: val }))
  }

  const handleFillRemaining = () => {
    setQtyOverrides((prev) => {
      const next = { ...prev }
      for (const it of lines) {
        if (it.remainingQty != null && it.remainingQty > 0) {
          next[it.variantId] = String(it.remainingQty)
        }
      }
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (preview.selectedLines.length === 0) {
      toast.error('Vui lòng nhập số lượng > 0 cho ít nhất một SKU trong hợp đồng')
      return
    }
    try {
      const res = await createPoFromContract({
        supplierContractId,
        warehouseCode: 'WH_MAIN',
        expectedDate: expectedDate || undefined,
        note: note.trim() || undefined,
        items: preview.selectedLines.map((l) => ({
          variantId: l.variantId,
          quantity: l.quantity,
        })),
      }).unwrap()

      toast.success(
        `Đã tạo PO nháp ${res.purchaseOrder.poCode} theo hợp đồng ${contract?.contractCode ?? ''}` +
          (res.warnings.length > 0 ? ` (${res.warnings.length} cảnh báo hạn mức)` : ''),
      )
      onClose()
      if (onCreated) {
        onCreated(res.purchaseOrder.purchaseOrderId)
      } else {
        navigate(`/app/purchase-orders/${res.purchaseOrder.purchaseOrderId}`)
      }
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể tạo PO theo hợp đồng')
    }
  }

  const formatMoney = (val: number) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <FileCheck2 className="h-5 w-5 text-sky-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Tạo PO theo hợp đồng {contract?.contractCode ?? usage?.contractCode ?? ''}
              </h3>
              <p className="text-xs text-slate-500">
                NCC: {contract?.supplierName || '—'} · Thanh toán:{' '}
                {formatContractPaymentSummary(
                  contract?.paymentType,
                  contract?.paymentDays,
                  contract?.paymentDueDate,
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Kho nhận hàng</label>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800">
                Kho Tổng (WH_MAIN)
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Ngày giao dự kiến</label>
              <input
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Hạn mức tiền còn lại
              </label>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold tabular-nums text-slate-800">
                {usage?.remainingAmount != null ? formatMoney(usage.remainingAmount) : 'Không giới hạn'}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Ghi chú PO</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Đặt đợt 2 theo hợp đồng nguyên tắc..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Chọn số lượng đặt từng SKU (đơn giá khóa theo hợp đồng)
            </h4>
            {contract?.commitmentType === 'COMMITTED' && (
              <button
                type="button"
                onClick={handleFillRemaining}
                className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100"
              >
                Điền theo SL còn lại
              </button>
            )}
          </div>

          {isLoadingUsage ? (
            <div className="py-10 text-center text-sm text-slate-500">Đang tải danh mục SKU & tiến độ hợp đồng...</div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">SKU / Sản phẩm</th>
                    <th className="px-3 py-2.5 text-center">ĐVT</th>
                    <th className="px-3 py-2.5 text-right">Đơn giá HĐ (trước VAT)</th>
                    <th className="px-3 py-2.5 text-right">Còn lại / Cam kết</th>
                    <th className="px-3 py-2.5 text-right w-32">SL đặt lần này</th>
                    <th className="px-3 py-2.5 text-right">Thành tiền ước tính</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lines.map((line) => {
                    const qtyNum = parseFloat(line.quantity)
                    const validQty = Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 0
                    const overSku = line.remainingQty != null && validQty > line.remainingQty
                    return (
                      <tr key={line.variantId} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2.5">
                          <div className="font-mono text-xs font-semibold text-slate-900">{line.sku}</div>
                          <div className="text-xs text-slate-500">{line.productName}</div>
                        </td>
                        <td className="px-3 py-2.5 text-center text-xs text-slate-600">{line.unit}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold text-sky-700">
                          {formatUnitCostVnd(line.unitCost)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs tabular-nums text-slate-600">
                          {line.contractQty != null
                            ? `${line.remainingQty ?? 0} / ${line.contractQty}`
                            : 'Không giới hạn'}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={line.quantity}
                            onChange={(e) => handleQtyChange(line.variantId, e.target.value)}
                            placeholder="0"
                            className={`w-28 rounded-lg border px-2.5 py-1 text-right text-sm tabular-nums ${
                              overSku
                                ? 'border-amber-400 bg-amber-50 text-amber-900'
                                : 'border-slate-300 bg-white'
                            }`}
                          />
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                          {validQty > 0 ? formatMoney(validQty * line.unitCost) : '—'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {preview.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Cảnh báo vượt hạn mức (PO vẫn lưu DRAFT nhưng sẽ bị chặn khi Xác nhận PO)
              </div>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {preview.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-4">
          <div className="text-xs text-slate-600">
            Đã chọn <strong className="text-slate-900">{preview.selectedLines.length}</strong> SKU · Tổng tiền ước tính:{' '}
            <strong className="text-sm text-sky-700">{formatMoney(preview.estimatedTotal)}</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting || preview.selectedLines.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              <ShoppingCart className="h-4 w-4" />
              {isSubmitting ? 'Đang tạo PO nháp...' : 'Tạo PO nháp theo hợp đồng'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
