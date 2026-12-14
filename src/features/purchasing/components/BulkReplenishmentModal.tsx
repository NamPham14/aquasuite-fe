import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Copy, MessageSquare, ShoppingCart, Sparkles, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { ManagementDialog } from '../../../shared/ui/ManagementDialog'
import { Button } from '../../../shared/ui/Button'
import { CodeChip, Notice, StatusBadge } from '../../../shared/ui/Badge'
import {
  useGetActiveSuppliersQuery,
  useGetReplenishmentCandidatesQuery,
  useGetReplenishmentCategoriesQuery,
  useLazyGetReplenishmentCandidatesQuery,
} from '../api/purchaseOrderApi'
import {
  buildAutoReplenishmentSelection,
  buildBulkPoNavigationTarget,
  formatZaloInquiryMessage,
  toggleReplenishmentSelection,
  type SelectedReplenishmentLine,
} from '../lib/bulkReplenishmentSelection'
import type { ReplenishmentCandidate, StockConditionFilter } from '../types/purchaseOrder.types'

interface BulkReplenishmentModalProps {
  isOpen: boolean
  initialVariantId?: string
  onClose: () => void
}

export function BulkReplenishmentModal({
  isOpen,
  initialVariantId,
  onClose,
}: BulkReplenishmentModalProps) {
  const navigate = useNavigate()
  const { data: suppliers = [] } = useGetActiveSuppliersQuery(undefined, { skip: !isOpen })
  const { data: categories = [] } = useGetReplenishmentCategoriesQuery(undefined, { skip: !isOpen })
  const [fetchAllCandidates, { isFetching: isSelectingAll }] =
    useLazyGetReplenishmentCandidatesQuery()

  const [supplierId, setSupplierId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [stockCondition, setStockCondition] = useState<StockConditionFilter>('LOW_STOCK')
  const [thresholdQty, setThresholdQty] = useState('10')
  const [keyword, setKeyword] = useState('')
  const [includeUnlinkedSkus, setIncludeUnlinkedSkus] = useState(Boolean(initialVariantId))
  const [page, setPage] = useState(1)

  const [selectedMap, setSelectedMap] = useState<Record<string, SelectedReplenishmentLine>>({})
  const [step, setStep] = useState<'SELECT' | 'ZALO_PREVIEW'>('SELECT')
  const [messageText, setMessageText] = useState('')
  const preselectedInitialRef = useRef(false)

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
    { skip: !isOpen },
  )

  const candidates = candidatesPage?.items ?? []
  const selectedLines = useMemo(() => Object.values(selectedMap), [selectedMap])

  useEffect(() => {
    if (!isOpen || !initialVariantId || preselectedInitialRef.current || candidates.length === 0) {
      return
    }
    const matched = candidates.find((c) => c.variantId === initialVariantId)
    if (matched) {
      preselectedInitialRef.current = true
      setSelectedMap((prev) =>
        prev[matched.variantId] ? prev : toggleReplenishmentSelection(prev, matched),
      )
    }
  }, [isOpen, initialVariantId, candidates])

  if (!isOpen) return null

  const handleToggle = (candidate: ReplenishmentCandidate) => {
    setSelectedMap((prev) => toggleReplenishmentSelection(prev, candidate))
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
    const beforeCount = Object.keys(selectedMap).length
    const next = buildAutoReplenishmentSelection(candidates, selectedMap)
    const addedCount = Object.keys(next).length - beforeCount
    setSelectedMap(next)
    if (addedCount > 0) {
      toast.success(`Đã tự động tick thêm ${addedCount} SKU cần nhập trên trang này.`)
    } else {
      toast.info('Không có thêm SKU mới cần tick (các SKU đang về đủ ngưỡng được bỏ qua mặc định).')
    }
  }

  const handleSelectAllFiltered = async () => {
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
      const beforeCount = Object.keys(selectedMap).length
      const next = buildAutoReplenishmentSelection(res.items, selectedMap)
      const addedCount = Object.keys(next).length - beforeCount
      setSelectedMap(next)
      if (addedCount > 0) {
        toast.success(`Đã tự động chọn thêm ${addedCount} SKU theo bộ lọc hiện tại.`)
      } else {
        toast.info('Tất cả SKU đủ điều kiện theo bộ lọc đã được chọn hoặc đang về đủ ngưỡng.')
      }
    } catch {
      toast.error('Không thể tải toàn bộ danh sách sản phẩm theo bộ lọc.')
    }
  }

  const handleCreatePo = () => {
    if (selectedLines.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 sản phẩm.')
      return
    }
    const target = buildBulkPoNavigationTarget(selectedLines, supplierId || undefined)
    onClose()
    navigate(`/app/purchase-orders/new${target.search}`, { state: target.state })
  }

  const handleOpenZaloPreview = () => {
    if (selectedLines.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 sản phẩm.')
      return
    }
    const supplierName = suppliers.find((s) => s.supplierId === supplierId)?.supplierName
    setMessageText(formatZaloInquiryMessage(selectedLines, supplierName))
    setStep('ZALO_PREVIEW')
  }

  return (
    <ManagementDialog
      title={
        step === 'SELECT'
          ? 'Chọn hàng loạt sản phẩm nhập kho / hỏi giá NCC'
          : 'Xem trước tin nhắn Zalo hỏi giá NCC'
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
                  Nhà cung cấp (tuỳ chọn)
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => {
                    setSupplierId(e.target.value)
                    setPage(1)
                  }}
                  className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-2.5 text-sm text-aqs-ink"
                >
                  <option value="">Tất cả nhà cung cấp</option>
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

              {supplierId && (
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
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Sparkles className="h-3.5 w-3.5" />}
                  onClick={handleAutoPickCurrentPage}
                  disabled={candidates.length === 0}
                >
                  Chọn nhanh trang này (hàng sắp hết)
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleSelectAllFiltered}
                  disabled={isSelectingAll}
                >
                  {isSelectingAll ? 'Đang tải...' : 'Chọn tất cả theo bộ lọc'}
                </Button>
                {selectedLines.length > 0 && (
                  <Button
                    variant="quiet"
                    size="sm"
                    onClick={() => setSelectedMap({})}
                  >
                    Bỏ chọn tất cả
                  </Button>
                )}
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
                    <th className="w-28 px-3 py-2.5 text-right">SL dự kiến đặt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aqs-border bg-aqs-surface">
                  {isFetching && candidates.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-aqs-ink-muted">
                        Đang lọc danh sách tồn kho...
                      </td>
                    </tr>
                  ) : candidates.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-aqs-ink-muted">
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
                          className={
                            isChecked
                              ? 'bg-aqs-accent-soft/30'
                              : 'hover:bg-aqs-surface-subtle/40'
                          }
                        >
                          <td className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggle(c)}
                              aria-label={`Chọn ${c.sku}`}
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
                            </div>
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
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {c.incomingQty > 0 ? (
                              <div className="inline-flex flex-col items-end gap-0.5">
                                <span className="font-semibold text-aqs-ink">
                                  +{c.incomingQty} {c.unit}
                                </span>
                                {c.coveredByIncoming ? (
                                  <StatusBadge tone="positive">
                                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                                    Đang về đủ
                                  </StatusBadge>
                                ) : (
                                  <StatusBadge tone="warning">
                                    <Truck className="h-3 w-3" aria-hidden="true" />
                                    Về một phần
                                  </StatusBadge>
                                )}
                              </div>
                            ) : (
                              <span className="text-aqs-ink-faint">—</span>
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
                  Trang {candidatesPage.page} / {candidatesPage.totalPages} (
                  {candidatesPage.totalElements} SKU)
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

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-aqs-border pt-3">
              <Button variant="secondary" onClick={onClose}>
                Đóng
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  icon={<MessageSquare className="h-4 w-4" />}
                  disabled={selectedLines.length === 0}
                  onClick={handleOpenZaloPreview}
                >
                  Copy tin nhắn Zalo ({selectedLines.length})
                </Button>
                <Button
                  variant="primary"
                  icon={<ShoppingCart className="h-4 w-4" />}
                  disabled={selectedLines.length === 0}
                  onClick={handleCreatePo}
                >
                  Tạo PO với {selectedLines.length} SKU
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
            <Notice tone="info" title="Tin nhắn hỏi giá qua Zalo">
              Bạn có thể chỉnh sửa trực tiếp nội dung bên dưới trước khi sao chép gửi cho Nhà cung cấp.
            </Notice>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Nội dung tin nhắn
              </label>
              <textarea
                rows={8}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className="w-full rounded-control border border-aqs-border bg-aqs-surface p-3 font-sans text-sm text-aqs-ink"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-aqs-border pt-3">
              <Button variant="secondary" onClick={() => setStep('SELECT')}>
                Quay lại chọn SKU
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  icon={<Copy className="h-4 w-4" />}
                  onClick={async () => {
                    if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      await navigator.clipboard.writeText(messageText)
                      toast.success('Đã sao chép nội dung tin nhắn Zalo!')
                    }
                  }}
                >
                  Sao chép tin nhắn
                </Button>
                <Button
                  variant="primary"
                  icon={<ShoppingCart className="h-4 w-4" />}
                  onClick={handleCreatePo}
                >
                  Tạo PO luôn ({selectedLines.length} SKU)
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </ManagementDialog>
  )
}
