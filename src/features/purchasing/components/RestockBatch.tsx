import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { formatVnd } from '../../../shared/lib/money'
import { Button } from '../../../shared/ui/Button'
import { ManagementPageHeader, ManagementPageShell, ManagementPanel } from '../../../shared/ui/ManagementPage'
import { useCreatePoBatchMutation, useGetActiveSuppliersQuery, usePreviewRestockQuery } from '../api/purchaseOrderApi'
import { assignSupplier, draftLines, groupLines, type DraftLine } from '../lib/restockBatch'
import type { CreatePurchaseOrderItemRequest, CreatePurchaseOrderRequest } from '../types/purchaseOrder.types'

const field = 'mt-1 block h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-2 text-sm text-aqs-ink'
const subtotal = (lines: DraftLine[]) => lines.reduce((sum, l) => sum + l.quantity * (l.unitCost ?? 0), 0)

function newKey() {
  if (crypto.randomUUID) return crypto.randomUUID()
  // EC2 over HTTP can expose getRandomValues without randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return Array.from(bytes, (n, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + n.toString(16).padStart(2, '0')).join('')
}

export function RestockBatch({ items }: { items: CreatePurchaseOrderItemRequest[] }) {
  const navigate = useNavigate()
  const preview = usePreviewRestockQuery(items)
  const suppliers = useGetActiveSuppliersQuery()
  const [save, { isLoading }] = useCreatePoBatchMutation()
  const [edited, setEdited] = useState<DraftLine[]>()
  const [notes, setNotes] = useState<Record<string, { note?: string; expectedDate?: string }>>({})
  const [error, setError] = useState('')
  const [uncertain, setUncertain] = useState(false)
  const pending = useRef<{ key: string; groups: CreatePurchaseOrderRequest[] } | null>(null)
  const back = <Button disabled={isLoading} onClick={() => navigate('/app/inventory')}>Về tồn kho</Button>

  if (preview.isError || suppliers.isError) {
    return <div role="alert" className="space-y-3 p-6">
      <p>Không thể tải đề xuất hoặc danh sách nhà cung cấp. Kiểm tra lại SKU và số lượng đã chọn.</p>
      {back} <Button onClick={() => { preview.refetch(); suppliers.refetch() }}>Thử lại</Button>
    </div>
  }
  if (!preview.data || !suppliers.data) return <p role="status">Đang phân nhóm nhà cung cấp…</p>

  const lines = edited ?? draftLines(preview.data)
  const groups = groupLines(lines)
  const unassigned = groups.get('')?.length ?? 0
  const count = groups.size - Number(unassigned > 0)
  const options = suppliers.data
  const names = new Map(options.map(s => [s.supplierId, s.supplierName]))
  const ready = count > 0 && !unassigned && lines.every(l => names.has(l.supplierId) && l.quantity > 0)
  const change = (line: DraftLine, update: Partial<DraftLine>) =>
    setEdited(lines.map(l => l === line ? { ...l, ...update } : l))

  async function submit() {
    if (!ready || isLoading) return
    pending.current ??= {
      key: newKey(),
      groups: Array.from(groups, ([supplierId, rows]) => ({
        supplierId, ...notes[supplierId],
        items: rows.map(({ sku, quantity, unitCost }) => ({ variantId: sku.variantId, quantity, unitCost })),
      })),
    }
    try {
      const orders = await save(pending.current).unwrap()
      toast.success('Đã tạo đơn nháp ' + orders.map(o => o.poCode).join(', '))
      navigate(orders.length === 1 ? '/app/purchase-orders/' + orders[0].purchaseOrderId : '/app/purchase-orders', { replace: true })
    } catch (cause) {
      const err = cause as { status?: number | string; data?: { message?: string } }
      const retry = typeof err.status !== 'number' || err.status >= 500
      if (!retry) pending.current = null
      setUncertain(retry)
      setError(retry ? 'Chưa xác định được kết quả. Thử lại cùng yêu cầu để tránh tạo trùng.' :
        err.data?.message || 'Không tạo được đơn. Hãy kiểm tra lại các dòng hàng.')
    }
  }

  return <ManagementPageShell>
    <ManagementPageHeader group="Kho & Mua hàng" breadcrumb="Phân nhóm đặt mua" title="Đặt mua từ tồn kho"
      description="Mỗi nhà cung cấp sẽ nhận một đơn nháp. Đổi nhà cung cấp trên từng dòng để chuyển nhóm và cập nhật giá."
      actions={back} />
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); void submit() }}>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-aqs-ink" aria-live="polite">
        <strong>{lines.length} SKU · {count} đơn dự kiến · {unassigned} chưa phân bổ</strong>
        <span>Tạm tính {formatVnd(subtotal(lines))} · {lines.filter(l => l.unitCost == null).length} dòng chưa có giá</span>
      </div>
      <fieldset disabled={isLoading || uncertain} className="min-w-0 space-y-4">
        {Array.from(groups, ([id, rows]) => <ManagementPanel key={id} headingId={'group-' + (id || 'none')}
          title={id ? names.get(id) ?? 'NCC không còn hoạt động' : 'Chưa phân bổ nhà cung cấp'}
          description={id ? rows.length + ' SKU · Tạm tính ' + formatVnd(subtotal(rows)) : 'Chọn nhà cung cấp hoặc bỏ dòng chưa cần mua.'}>
          {rows.map(line => {
            const { sku } = line
            const linked = sku.supplierOptions.some(o => o.supplierId === id)
            return <div key={sku.variantId} className="grid grid-cols-2 items-end gap-3 border-t border-aqs-border p-4 text-xs text-aqs-ink-muted lg:grid-cols-[2fr_2fr_1fr_1fr_auto]">
              <div className="col-span-2 self-center lg:col-span-1">
                <strong className="block text-sm text-aqs-ink">{sku.productName}</strong>
                {sku.sku} · Khả dụng {sku.availableQty} · Đang về {sku.incomingQty}
                {id && !linked && <p className="font-semibold text-aqs-ink">Cần đồng ý liên kết khi xác nhận PO</p>}
              </div>
              <label className="col-span-2 lg:col-span-1">Nhà cung cấp
                <select className={field} value={id} onChange={e => change(line, assignSupplier(line, e.target.value))}>
                  <option value="">Chưa phân bổ</option>
                  {options.map(s => <option key={s.supplierId} value={s.supplierId}>
                    {s.supplierName} {sku.supplierOptions.some(o => o.supplierId === s.supplierId) ? '· Đã liên kết' : ''}
                  </option>)}
                </select>
              </label>
              <label>Số lượng ({sku.unit})
                <input className={field} required type="number" min="0.01" step="0.01" value={line.quantity || ''}
                  onChange={e => change(line, { quantity: Number(e.target.value) })} />
              </label>
              <label>Đơn giá (₫)
                <input className={field} disabled={!id} type="number" min="0" step="0.01" placeholder="Chưa có" value={line.unitCost ?? ''}
                  onChange={e => change(line, { unitCost: e.target.value === '' ? null : Number(e.target.value) })} />
              </label>
              <Button variant="quiet" aria-label={'Bỏ ' + sku.sku} onClick={() => setEdited(lines.filter(l => l !== line))}>Bỏ dòng</Button>
            </div>
          })}
          {id && <div className="grid gap-3 bg-aqs-surface-subtle p-4 text-xs text-aqs-ink-muted sm:grid-cols-[1fr_3fr]">
            <label>Dự kiến nhận<input className={field} type="date" value={notes[id]?.expectedDate ?? ''}
              onChange={e => setNotes({ ...notes, [id]: { ...notes[id], expectedDate: e.target.value || undefined } })} /></label>
            <label>Ghi chú đơn mua<input className={field} maxLength={1000} value={notes[id]?.note ?? ''}
              onChange={e => setNotes({ ...notes, [id]: { ...notes[id], note: e.target.value } })} /></label>
          </div>}
        </ManagementPanel>)}
      </fieldset>
      {error && <p role="alert" className="text-aqs-danger">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <Button disabled={isLoading || uncertain} onClick={() => { setEdited(undefined); setNotes({}); setError('') }}>Khôi phục đề xuất</Button>
        <Button type="submit" variant="primary" loading={isLoading} disabled={!ready}>
          {uncertain ? 'Thử lại' : 'Tạo ' + count + ' đơn nháp'}
        </Button>
      </div>
    </form>
  </ManagementPageShell>
}
