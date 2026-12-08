import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, Check, Copy, FileCheck2, Send, ShoppingCart } from 'lucide-react'
import { toast } from 'sonner'
import { ManagementDialog } from '../../../shared/ui/ManagementDialog'
import { Button } from '../../../shared/ui/Button'
import { CodeChip, Notice, StatusBadge } from '../../../shared/ui/Badge'
import { useAuth } from '../../iam/hooks/useAuth'
import {
  useCreateRfqMutation,
  useGetReplenishmentCandidatesQuery,
  useGetRfqCategoriesQuery,
  useGetRfqSuppliersQuery,
  useLazyGetReplenishmentCandidatesQuery,
} from '../api/rfqApi'
import { useListApplicableContractsQuery } from '../api/supplierContractApi'
import { canOrderFromContract, findContractForVariant } from '../lib/contractFlowRole'
import { CreatePoFromContractModal } from './CreatePoFromContractModal'
import {
  buildInitialRfqSelection,
  formatZaloRfqMessage,
  toggleRfqCandidateSelection,
  type SelectedRfqLine,
} from '../lib/rfqBulkSelection'
import type { ReplenishmentCandidate, StockConditionFilter } from '../types/rfq.types'

interface BulkRfqModalProps {
  isOpen: boolean
  initialVariantId?: string
  onClose: () => void
  onCreated?: (rfqId: string) => void
}

export function BulkRfqModal({ isOpen, initialVariantId, onClose, onCreated }: BulkRfqModalProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const canOrderByContract = canOrderFromContract(user?.roles)
  const { data: suppliers = [] } = useGetRfqSuppliersQuery()
  const { data: categories = [] } = useGetRfqCategoriesQuery()
  const [createRfq, { isLoading: isCreating }] = useCreateRfqMutation()
  const [fetchAllCandidates, { isFetching: isSelectingAll }] = useLazyGetReplenishmentCandidatesQuery()

  const [contractModalTarget, setContractModalTarget] = useState<{
    supplierContractId: string
    prefillQtyByVariant: Record<string, number>
  } | null>(null)

  const [supplierId, setSupplierId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [stockCondition, setStockCondition] = useState<StockConditionFilter>('LOW_STOCK')
  const [thresholdQty, setThresholdQty] = useState<string>('10')
  const [keyword, setKeyword] = useState('')
  const [includeUnlinkedSkus, setIncludeUnlinkedSkus] = useState(Boolean(initialVariantId))
  const [page, setPage] = useState(1)

  const [selectedMap, setSelectedMap] = useState<Record<string, SelectedRfqLine>>({})
  const [step, setStep] = useState<'SELECT' | 'PREVIEW'>('SELECT')
  const [messageText, setMessageText] = useState('')
  const [note, setNote] = useState('')

  const needsThreshold = stockCondition === 'BELOW_QTY' || stockCondition === 'ABOVE_QTY'
  const parsedThreshold = needsThreshold && thresholdQty !== '' ? Number(thresholdQty) : undefined

  const { data: candidatesPage, isFetching } = useGetReplenishmentCandidatesQuery(
    {
      supplierId: supplierId || undefined,
      categoryId: categoryId || undefined,
      stockCondition,
      thresholdQty: Number.isFinite(parsedThreshold) ? parsedThreshold : undefined,
      keyword: keyword.trim() || undefined,
      includeUnlinkedSkus,
      page,
      size: 20,
    },
    { skip: !isOpen || (!supplierId && !includeUnlinkedSkus) },
  )

  const { data: applicableContracts = [] } = useListApplicableContractsQuery(
    { supplierId: supplierId || undefined },
    { skip: !isOpen || !canOrderByContract },
  )

  const candidates = candidatesPage?.items ?? []
  const selectedLines = useMemo(() => Object.values(selectedMap), [selectedMap])

  if (!isOpen) return null

  const handleToggle = (candidate: ReplenishmentCandidate) => {
    setSelectedMap((prev) => toggleRfqCandidateSelection(prev, candidate))
  }

  const handleQtyChange = (variantId: string, raw: string) => {
    const num = Number(raw)
    setSelectedMap((prev) => {
      const existing = prev[variantId]
      if (!existing) return prev
      return {
        ...prev,
        [variantId]: {
          ...existing,
          quantity: Number.isFinite(num) && num > 0 ? num : 1,
        },
      }
    })
  }

  const handleAutoPickCurrentPage = () => {
    setSelectedMap((prev) => buildInitialRfqSelection(candidates, prev))
    toast.success('Đã tự chọn các SKU chưa có RFQ mở trên trang hiện tại.')
  }

  const handleSelectAllFilteredNoOpenRfq = async () => {
    try {
      const res = await fetchAllCandidates({
        supplierId: supplierId || undefined,
        categoryId: categoryId || undefined,
        stockCondition,
        thresholdQty: Number.isFinite(parsedThreshold) ? parsedThreshold : undefined,
        keyword: keyword.trim() || undefined,
        includeUnlinkedSkus,
        page: 1,
        size: 200,
      }).unwrap()
      setSelectedMap((prev) => buildInitialRfqSelection(res.items, prev))
      toast.success(`Đã chọn các SKU đủ điều kiện (mặc định bỏ qua SKU đang có RFQ mở).`)
    } catch {
      toast.error('Không thể tải toàn bộ danh sách ứng viên theo bộ lọc.')
    }
  }

  const handleProceedPreview = () => {
    if (!supplierId) {
      toast.error('Vui lòng chọn Nhà cung cấp trước khi tạo yêu cầu báo giá.')
      return
    }
    if (selectedLines.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 sản phẩm.')
      return
    }
    setMessageText(formatZaloRfqMessage(selectedLines))
    setStep('PREVIEW')
  }

  const handleSubmit = async (markSent: boolean) => {
    if (!supplierId || selectedLines.length === 0) return
    try {
      const created = await createRfq({
        supplierId,
        note: note.trim() || undefined,
        messageText: messageText.trim() || undefined,
        markSent,
        items: selectedLines.map((line) => ({
          variantId: line.variantId,
          quantity: line.quantity,
        })),
      }).unwrap()

      if (markSent && typeof navigator !== 'undefined' && navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(created.messageText)
          toast.success(`Đã tạo ${created.rfqCode}, copy tin nhắn Zalo và đánh dấu ĐÃ GỬI!`)
        } catch {
          toast.success(`Đã tạo ${created.rfqCode} và đánh dấu ĐÃ GỬI!`)
        }
      } else {
        toast.success(`Đã lưu bản nháp ${created.rfqCode}!`)
      }

      onClose()
      if (onCreated) onCreated(created.rfqId)
      else navigate(`/app/rfqs/${created.rfqId}`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể tạo yêu cầu báo giá')
    }
  }

  return (
    <>
    <ManagementDialog
      title={
        step === 'SELECT'
          ? 'Chọn hàng loạt xin báo giá NCC (RFQ)'
          : 'Xem trước tin nhắn Zalo & Xác nhận RFQ'
      }
      onClose={onClose}
      size="wide"
    >
      <div className="space-y-4 p-5 sm:p-6">
        {step === 'SELECT' ? (
          <>
            <div className="grid grid-cols-1 gap-3 rounded-card border border-aqs-border bg-aqs-surface-subtle/50 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                  Nhà cung cấp <span className="text-aqs-danger">*</span>
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => {
                    const nextSupplierId = e.target.value
                    if (supplierId && nextSupplierId !== supplierId) {
                      setSelectedMap({})
                    }
                    setSupplierId(nextSupplierId)
                    setPage(1)
                  }}
                  className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-2.5 text-sm text-aqs-ink"
                >
                  <option value="">-- Chọn NCC --</option>
                  {suppliers.map((s) => (
                    <option key={s.supplierId} value={s.supplierId}>
                      {s.supplierName} ({s.supplierCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                  Loại sản phẩm
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value)
                    setPage(1)
                  }}
                  className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-2.5 text-sm text-aqs-ink"
                >
                  <option value="">Tất cả loại SP</option>
                  {categories.map((c) => (
                    <option key={c.categoryId} value={c.categoryId}>
                      {c.categoryName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                  Điều kiện tồn kho
                </label>
                <select
                  value={stockCondition}
                  onChange={(e) => {
                    setStockCondition(e.target.value as StockConditionFilter)
                    setPage(1)
                  }}
                  className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-2.5 text-sm text-aqs-ink"
                >
                  <option value="LOW_STOCK">Dưới ngưỡng tối thiểu (Sắp hết)</option>
                  <option value="OUT_OF_STOCK">Hết hàng (≤ 0)</option>
                  <option value="BELOW_QTY">Tồn khả dụng &lt; X</option>
                  <option value="ABOVE_QTY">Tồn khả dụng &gt; X</option>
                  <option value="ALL">Tất cả</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                  {needsThreshold ? 'Ngưỡng số lượng (X)' : 'Từ khóa SKU / Tên'}
                </label>
                {needsThreshold ? (
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={thresholdQty}
                    onChange={(e) => {
                      setThresholdQty(e.target.value)
                      setPage(1)
                    }}
                    className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-2.5 text-sm text-aqs-ink"
                    placeholder="Ví dụ: 10"
                  />
                ) : (
                  <input
                    type="text"
                    value={keyword}
                    onChange={(e) => {
                      setKeyword(e.target.value)
                      setPage(1)
                    }}
                    className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-2.5 text-sm text-aqs-ink"
                    placeholder="Tìm SKU hoặc tên SP..."
                  />
                )}
              </div>

              {needsThreshold && (
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={keyword}
                    onChange={(e) => {
                      setKeyword(e.target.value)
                      setPage(1)
                    }}
                    className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-2.5 text-sm text-aqs-ink"
                    placeholder="Tìm thêm theo SKU hoặc tên SP..."
                  />
                </div>
              )}

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-aqs-ink sm:col-span-2">
                <input
                  type="checkbox"
                  checked={includeUnlinkedSkus}
                  onChange={(e) => {
                    setIncludeUnlinkedSkus(e.target.checked)
                    setPage(1)
                  }}
                  className="h-4 w-4 rounded border-aqs-border-strong accent-aqs-accent"
                />
                Hiển thị cả SKU chưa từng liên kết với NCC này
              </label>
            </div>

            {!supplierId && !includeUnlinkedSkus ? (
              <Notice tone="info" title="Chọn Nhà cung cấp để lọc mặt hàng">
                Hãy chọn 1 nhà cung cấp ở trên (hoặc bật tùy chọn hiển thị SKU chưa liên kết) để hệ thống gợi ý các sản phẩm cần xin báo giá.
              </Notice>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleAutoPickCurrentPage}
                      disabled={candidates.length === 0}
                    >
                      Chọn nhanh trang này (trừ SKU đang có RFQ)
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleSelectAllFilteredNoOpenRfq}
                      disabled={isSelectingAll}
                    >
                      Chọn tất cả theo bộ lọc
                    </Button>
                  </div>
                  <span className="text-xs font-semibold text-aqs-ink-muted">
                    Đã chọn: <strong className="text-aqs-accent-hover">{selectedLines.length}</strong> SKU
                  </span>
                </div>

                <div className="max-h-[360px] overflow-auto rounded-card border border-aqs-border">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-aqs-surface-subtle text-[11px] font-bold uppercase text-aqs-ink-muted">
                      <tr>
                        <th className="w-10 px-3 py-2.5 text-center">Chọn</th>
                        <th className="px-3 py-2.5">Sản phẩm / SKU</th>
                        <th className="px-3 py-2.5 text-right">Khả dụng</th>
                        <th className="px-3 py-2.5 text-right">Đang về (PO)</th>
                        <th className="px-3 py-2.5">Trạng thái RFQ</th>
                        <th className="w-28 px-3 py-2.5 text-right">SL hỏi giá</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-aqs-border bg-aqs-surface">
                      {isFetching && candidates.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-aqs-ink-muted">
                            Đang lọc danh sách tồn kho...
                          </td>
                        </tr>
                      ) : candidates.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-8 text-center text-aqs-ink-muted">
                            Không có SKU nào khớp bộ lọc hiện tại.
                          </td>
                        </tr>
                      ) : (
                        candidates.map((c) => {
                          const selected = selectedMap[c.variantId]
                          const isChecked = Boolean(selected)
                          return (
                            <tr
                              key={c.variantId}
                              className={isChecked ? 'bg-aqs-accent-soft/30' : 'hover:bg-aqs-surface-subtle/40'}
                            >
                              <td className="px-3 py-2.5 text-center">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => handleToggle(c)}
                                  className="h-4 w-4 cursor-pointer accent-aqs-accent"
                                />
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="font-semibold text-aqs-ink">
                                  {c.productName || c.variantName}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-aqs-ink-muted">
                                  <CodeChip tone="neutral">{c.sku}</CodeChip>
                                  {c.categoryName && <span>· {c.categoryName}</span>}
                                  {!c.linkedToSupplier && supplierId && (
                                    <span className="text-amber-700">· Chưa gắn NCC</span>
                                  )}
                                  {c.hasContract && (
                                    <StatusBadge tone="positive">
                                      <FileCheck2 className="h-3 w-3" aria-hidden="true" />
                                      Có hợp đồng
                                    </StatusBadge>
                                  )}
                                </div>
                                {c.hasContract && (
                                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                                    {canOrderByContract ? (
                                      <>
                                        {c.contractRemainingQty != null && (
                                          <span className="font-medium text-teal-700 tabular-nums">
                                            Còn lại HĐ: {c.contractRemainingQty} {c.unit}
                                          </span>
                                        )}
                                        {(() => {
                                          const matchedContract = findContractForVariant(
                                            applicableContracts,
                                            c.variantId,
                                            supplierId || undefined,
                                          )
                                          if (!matchedContract) return null
                                          return (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setContractModalTarget({
                                                  supplierContractId: matchedContract.supplierContractId,
                                                  prefillQtyByVariant: {
                                                    [c.variantId]:
                                                      selected?.quantity ?? c.suggestedQty ?? 1,
                                                  },
                                                })
                                              }
                                              className="inline-flex items-center gap-1 rounded border border-teal-300 bg-teal-50 px-2 py-0.5 font-semibold text-teal-800 hover:bg-teal-100"
                                            >
                                              <ShoppingCart className="h-3 w-3" aria-hidden="true" />
                                              Đặt theo hợp đồng ({matchedContract.contractCode})
                                            </button>
                                          )
                                        })()}
                                      </>
                                    ) : (
                                      <span className="italic text-aqs-ink-muted">
                                        Báo chủ/kế toán đặt theo hợp đồng
                                      </span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums">
                                <span
                                  className={
                                    c.availableQty <= 0
                                      ? 'font-bold text-aqs-danger'
                                      : c.availableQty <= c.minimumQty
                                        ? 'font-bold text-amber-700'
                                        : 'text-aqs-ink'
                                  }
                                >
                                  {c.availableQty} {c.unit}
                                </span>
                                <div className="text-[10.5px] text-aqs-ink-faint">
                                  Min: {c.minimumQty}
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-right tabular-nums text-aqs-ink-muted">
                                {c.incomingQty > 0 ? `+${c.incomingQty} ${c.unit}` : '—'}
                              </td>
                              <td className="px-3 py-2.5">
                                {c.openRfqCount > 0 ? (
                                  <StatusBadge tone="warning">
                                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                    {c.rfqState === 'QUOTED'
                                      ? `Đã có báo giá (${c.openRfqCount})`
                                      : `Đang có RFQ mở (${c.openRfqCount})`}
                                  </StatusBadge>
                                ) : (
                                  <span className="text-[11px] text-aqs-ink-faint">Chưa hỏi</span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <input
                                  type="number"
                                  min="0.01"
                                  step="any"
                                  disabled={!isChecked}
                                  value={selected?.quantity ?? c.suggestedQty}
                                  onChange={(e) => handleQtyChange(c.variantId, e.target.value)}
                                  className="h-8 w-20 rounded-control border border-aqs-border bg-aqs-surface px-2 text-right text-xs font-semibold tabular-nums text-aqs-ink disabled:bg-aqs-surface-subtle disabled:text-aqs-ink-faint"
                                />
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {candidatesPage && candidatesPage.totalPages > 1 && (
                  <div className="flex items-center justify-between text-xs text-aqs-ink-muted">
                    <span>
                      Trang {candidatesPage.page} / {candidatesPage.totalPages} ({candidatesPage.totalElements} SKU)
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Trang trước
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={page >= candidatesPage.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        Trang sau
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="flex justify-end gap-2 border-t border-aqs-border pt-3">
              <Button variant="secondary" onClick={onClose}>
                Đóng
              </Button>
              <Button
                variant="primary"
                disabled={!supplierId || selectedLines.length === 0}
                onClick={handleProceedPreview}
              >
                Tiếp tục: Tạo tin nhắn Zalo ({selectedLines.length} SKU)
              </Button>
            </div>
          </>
        ) : (
          <>
            <Notice tone="info" title="Tin nhắn gửi Nhà cung cấp qua Zalo">
              Bạn có thể chỉnh sửa trực tiếp nội dung bên dưới trước khi sao chép gửi cho Nhà cung cấp.
            </Notice>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Nội dung tin nhắn Zalo
              </label>
              <textarea
                rows={8}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className="w-full rounded-control border border-aqs-border bg-aqs-surface p-3 font-sans text-sm text-aqs-ink"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Ghi chú nội bộ (tuỳ chọn)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ví dụ: Cần báo giá giao trong tuần..."
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm text-aqs-ink"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-aqs-border pt-3">
              <Button variant="secondary" onClick={() => setStep('SELECT')} disabled={isCreating}>
                Quay lại chọn SKU
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  icon={<Copy className="h-4 w-4" />}
                  onClick={async () => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      await navigator.clipboard.writeText(messageText)
                      toast.success('Đã copy nội dung tin nhắn!')
                    }
                  }}
                >
                  Chỉ copy
                </Button>
                <Button
                  variant="secondary"
                  icon={<Check className="h-4 w-4" />}
                  disabled={isCreating}
                  onClick={() => handleSubmit(false)}
                >
                  Lưu bản nháp
                </Button>
                <Button
                  variant="primary"
                  icon={<Send className="h-4 w-4" />}
                  disabled={isCreating}
                  onClick={() => handleSubmit(true)}
                >
                  Sao chép &amp; Đánh dấu đã gửi
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </ManagementDialog>
    {contractModalTarget && (
      <CreatePoFromContractModal
        isOpen
        supplierContractId={contractModalTarget.supplierContractId}
        prefillQtyByVariant={contractModalTarget.prefillQtyByVariant}
        onClose={() => setContractModalTarget(null)}
        onCreated={(poId) => {
          setContractModalTarget(null)
          onClose()
          navigate(`/app/purchase-orders/${poId}`)
        }}
      />
    )}
    </>
  )
}
