import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, ChevronDown, Search, Trash2 } from 'lucide-react'
import { ManagementDialog } from '../../../shared/ui/ManagementDialog'
import { toast } from 'sonner'
import { formatVnd } from '../../../shared/lib/money'
import { Button } from '../../../shared/ui/Button'
import { ManagementPageHeader, ManagementPageShell, ManagementPanel } from '../../../shared/ui/ManagementPage'
import { useCreatePoBatchMutation, useGetActiveSuppliersQuery, usePreviewRestockQuery } from '../api/purchaseOrderApi'
import { assignSupplier, draftLines, formatPrice, groupLines, parsePrice, type DraftLine } from '../lib/restockBatch'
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
  const [resetId, setResetId] = useState(0)
  const [review, setReview] = useState(false)
  const [showPending, setShowPending] = useState(false)
  const [filter, setFilter] = useState('')
  const [error, setError] = useState('')
  const [uncertain, setUncertain] = useState(false)
  const pending = useRef<{ key: string; groups: CreatePurchaseOrderRequest[] } | null>(null)
  const back = <Button disabled={isLoading} onClick={() => navigate('/app/inventory')}><ArrowLeft size={15} /> Tồn kho</Button>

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
  const assigned = lines.filter(l => l.supplierId)
  const missing = assigned.filter(l => l.unitCost == null).length
  const pendingTab = unassigned > 0 && (showPending || count === 0)
  const overflow = Array.from(groups).some(([id, rows]) => id && subtotal(rows) >= 1e13)
  const ready = !overflow && count > 0 && assigned.every(l => names.has(l.supplierId) && l.quantity > 0 && Number.isInteger(Number((l.quantity * 100).toFixed(6))) && !l.priceError)
  const visible = Array.from(groups).filter(([id]) => pendingTab ? !id : !!id)
  const matches = (line: DraftLine) => [line.sku.sku, line.sku.productName, names.get(line.supplierId)]
    .join(' ').toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase())
  const switchTab = (pending: boolean) => { setFilter(''); setShowPending(pending) }
  const change = (line: DraftLine, update: Partial<DraftLine>) =>
    setEdited(lines.map(l => l === line ? { ...l, ...update } : l))

  async function submit() {
    if (!ready || isLoading) return
    pending.current ??= {
      key: newKey(),
      groups: Array.from(groups).filter(([id]) => !!id).map(([supplierId, rows]) => ({
        supplierId, ...notes[supplierId],
        items: rows.map(({ sku, quantity, unitCost }) => ({ variantId: sku.variantId, quantity, unitCost })),
      })),
    }
    try {
      const orders = await save(pending.current).unwrap()
      toast.success('Đã tạo đơn nháp ' + orders.map(o => o.poCode).join(', '))
      navigate(orders.length === 1 ? '/app/purchase-orders/' + orders[0].purchaseOrderId : '/app/purchase-orders', { replace: true })
    } catch (cause) {
      setReview(false)
      const err = cause as { status?: number | string; data?: { message?: string } }
      const retry = typeof err.status !== 'number' || err.status >= 500
      if (!retry) pending.current = null
      setUncertain(retry)
      setError(retry ? 'Chưa xác định được kết quả. Thử lại cùng yêu cầu để tránh tạo trùng.' :
        err.data?.message || 'Không tạo được đơn. Hãy kiểm tra lại các dòng hàng.')
    }
  }

  return <ManagementPageShell>
    <ManagementPageHeader group="Kho & Mua hàng" breadcrumb="Đặt mua" title="Đặt mua từ tồn kho"
      description="Kiểm tra số lượng và giá theo từng nhà cung cấp. Mỗi nhóm tạo một đơn nháp."
      actions={back} />
    <form className="space-y-4" onSubmit={e => {
      e.preventDefault()
      if (ready && unassigned && !uncertain) setReview(true)
      else void submit()
    }}>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-aqs-border bg-aqs-surface p-4">
        <div className="grid w-full grid-cols-4 gap-2 text-xs sm:w-auto sm:gap-x-5 text-aqs-ink-muted">
          {[['SKU đã chọn', lines.length], ['Đã phân bổ', assigned.length], ['Chưa phân bổ', unassigned], ['Đơn dự kiến', count]].map(([label, value]) =>
            <div key={label}><span>{label}</span><strong className="block text-xl tabular-nums text-aqs-ink">{value}</strong></div>)}
        </div>
        <div className="sm:text-right" aria-live="polite">
          <div className="text-xs text-aqs-ink-muted">Tạm tính · {assigned.length - missing}/{assigned.length} SKU đã phân bổ có giá</div>
          <strong className="text-xl tabular-nums text-aqs-accent-hover">{assigned.length > missing ? formatVnd(subtotal(assigned)) : 'Chưa có giá'}</strong>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-control border border-aqs-border bg-aqs-surface p-1">
          <Button size="sm" aria-pressed={!pendingTab} variant={!pendingTab ? 'primary' : 'quiet'} disabled={!count}
            onClick={() => switchTab(false)}>Đã phân bổ ({assigned.length})</Button>
          <Button size="sm" aria-pressed={pendingTab} variant={pendingTab ? 'primary' : 'quiet'} disabled={!unassigned}
            onClick={() => switchTab(true)}>Chưa phân bổ ({unassigned})</Button>
        </div>
        <label className="flex h-9 w-full items-center gap-2 rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm text-aqs-ink-muted focus-within:border-aqs-accent sm:w-72">
          <Search size={16} />
          <input type="search" className="min-w-0 flex-1 bg-transparent outline-none" aria-label="Tìm trong nhóm"
            placeholder="Tìm SKU, sản phẩm, NCC" value={filter} onChange={e => setFilter(e.target.value)} />
        </label>
      </div>
      <fieldset disabled={isLoading || uncertain} className="min-w-0 space-y-4">
        {visible.map(([id, rows]) => {
          const shown = rows.filter(matches)
          if (!shown.length) return null
          return <ManagementPanel key={id} headingId={'group-' + (id || 'none')}
            title={id ? names.get(id) ?? 'NCC không còn hoạt động' : 'Chọn nhà cung cấp'}
            description={id ? rows.length + ' SKU · ' + rows.filter(l => l.unitCost != null).length + ' có giá' : 'Chọn NCC để chuyển sản phẩm sang nhóm đặt mua. Các dòng còn lại sẽ được bỏ qua lần này.'}
            headerActions={id && <strong className="tabular-nums">{rows.some(l => l.unitCost != null) ? formatVnd(subtotal(rows)) : 'Chưa có giá'}</strong>}>
            {shown.map(line => {
              const { sku } = line
              const linked = sku.supplierOptions.some(o => o.supplierId === id)
              return <div key={sku.variantId} className="grid grid-cols-2 items-start gap-3 border-t border-aqs-border p-4 text-xs text-aqs-ink-muted xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1.35fr)_6rem_9rem_8rem_2rem]">
                <div className="col-span-2 min-w-0 self-center xl:col-span-1">
                  <strong className="mb-1 block text-sm text-aqs-ink">{sku.productName}</strong>
                  {sku.sku} · Còn {sku.availableQty} · Đang về {sku.incomingQty}
                </div>
                <label className="col-span-2 min-w-0 xl:col-span-1">Nhà cung cấp
                  <select className={field + ' truncate'} value={id} title={names.get(id)}
                    onChange={e => {
                      const target = e.target.value
                      change(line, assignSupplier(line, target))
                      if (pendingTab && unassigned === 1) switchTab(false)
                      if (!pendingTab && assigned.length === 1 && !target) switchTab(true)
                      if (target) toast.success(sku.sku + ' → ' + names.get(target))
                    }}>
                    <option value="">Chưa phân bổ</option>
                    {options.map(s => <option key={s.supplierId} value={s.supplierId}>
                      {s.supplierName} {sku.supplierOptions.some(o => o.supplierId === s.supplierId) ? '· Đã liên kết' : ''}
                    </option>)}
                  </select>
                  {id && <span className="mt-1 block">{linked ? 'Đã liên kết' : 'Cần đồng ý liên kết khi xác nhận'}</span>}
                </label>
                <label>Số lượng ({sku.unit})
                  <input className={field + ' text-right tabular-nums'} required={!!id} type="number" min={id ? "0.01" : undefined} step={id ? "0.01" : "any"}
                    value={line.quantity || ''} onChange={e => change(line, { quantity: Number(e.target.value) })} />
                </label>
                {id && <div>
                  <PriceInput key={resetId} line={line} update={change} />
                  {line.priceError ? <span role="alert" className="text-aqs-danger">Giá không hợp lệ · Ví dụ 12.500,50</span> : line.unitCost != null ? <span className="mt-1 block">{line.priceLabel}</span>
                    : sku.referenceCost != null && sku.referenceCost > 0 ?
                      <button type="button" className="mt-1 cursor-pointer text-left font-semibold text-aqs-accent-hover underline"
                        onClick={() => change(line, { unitCost: sku.referenceCost!, priceLabel: 'Giá vốn đã chọn' })}>
                        Dùng giá vốn {formatPrice(sku.referenceCost)} ₫
                      </button> : <span>Nhập giá sau</span>}
                </div>}
                {id && <div className="xl:text-right">Thành tiền
                  <div className="mt-1 py-2 text-sm font-semibold tabular-nums text-aqs-ink">
                    {line.unitCost == null ? '—' : formatVnd(line.quantity * line.unitCost)}
                  </div>
                </div>}
                <button type="button" className="mt-4 cursor-pointer justify-self-end rounded-control p-2 hover:bg-aqs-surface-subtle hover:text-aqs-danger xl:col-start-6"
                  title="Bỏ dòng" aria-label={'Bỏ ' + sku.sku} onClick={() => setEdited(lines.filter(l => l !== line))}>
                  <Trash2 size={16} />
                </button>
              </div>
            })}
            {id && <details className="border-t border-aqs-border bg-aqs-surface-subtle px-4 py-3 text-sm">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-aqs-ink-muted">
                <ChevronDown size={15} /> Ngày nhận & ghi chú {notes[id]?.expectedDate || notes[id]?.note ? <Check size={15} /> : null}
              </summary>
              <div className="mt-3 grid gap-3 text-xs sm:grid-cols-[1fr_3fr]">
                <label>Ngày mong muốn nhận<input className={field} type="date" value={notes[id]?.expectedDate ?? ''}
                  onChange={e => setNotes({ ...notes, [id]: { ...notes[id], expectedDate: e.target.value || undefined } })} /></label>
                <label>Ghi chú đơn mua<input className={field} maxLength={1000} value={notes[id]?.note ?? ''}
                  onChange={e => setNotes({ ...notes, [id]: { ...notes[id], note: e.target.value } })} /></label>
              </div>
            </details>}
          </ManagementPanel>
        })}
        {!visible.some(([, rows]) => rows.some(matches)) &&
          <p className="p-5 text-center text-sm">{lines.length ? 'Không có kết quả trong nhóm này.' : 'Đã bỏ hết sản phẩm. Khôi phục đề xuất để chọn lại.'}</p>}
      </fieldset>
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-card border border-aqs-border bg-aqs-surface p-4 shadow-sm">
        <div className="text-sm text-aqs-ink-muted" aria-live="polite">
          {error ? <span role="alert" className="text-aqs-danger">{error}</span> :
            !count ? 'Chọn nhà cung cấp cho ít nhất một SKU.' :
            overflow ? 'Tổng mỗi đơn phải dưới 10.000.000.000.000 ₫.' :
            !ready ? 'Kiểm tra lại số lượng, giá và NCC trong nhóm đã phân bổ.' :
            <>{assigned.length} SKU sẽ đặt mua{unassigned > 0 && ' · ' + unassigned + ' SKU để lại lần sau'}{missing > 0 && ' · ' + missing + ' dòng cần bổ sung giá'}</>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={isLoading || uncertain} onClick={() => { setResetId(i => i + 1); setEdited(undefined); setNotes({}); setError(''); switchTab(false) }}>Khôi phục đề xuất</Button>
          <Button type="submit" variant="primary" loading={isLoading} disabled={!ready}>
            {uncertain ? 'Thử lại' : count ? 'Tạo ' + count + ' đơn nháp' : 'Tạo đơn nháp'}
          </Button>
        </div>
      </div>
    </form>
    {review && <ManagementDialog title={'Tạo ' + count + ' đơn mua nháp?'} closeDisabled={isLoading} onClose={() => setReview(false)}>
      <div className="space-y-4 p-5 text-sm">
        <p>Đặt mua <strong>{assigned.length} SKU</strong> từ {count} nhà cung cấp. {assigned.length > missing ? 'Tạm tính ' + formatVnd(subtotal(assigned)) + ' cho ' + (assigned.length - missing) + ' SKU có giá.' : 'Các đơn chưa có giá, cần bổ sung trước khi xác nhận.'}</p>
        <p className="rounded-control bg-aqs-surface-subtle p-3"><strong>{unassigned} SKU chưa phân bổ</strong> sẽ không được đưa vào đơn lần này. Bạn có thể chọn lại từ tồn kho.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button disabled={isLoading} onClick={() => { setReview(false); switchTab(true) }}>Phân bổ tiếp</Button>
          <Button variant="primary" loading={isLoading} onClick={() => void submit()}>Xác nhận tạo đơn</Button>
        </div>
      </div>
    </ManagementDialog>}
  </ManagementPageShell>
}

function PriceInput({ line, update }: { line: DraftLine; update: (line: DraftLine, patch: Partial<DraftLine>) => void }) {
  const [raw, setRaw] = useState<string>()
  return <label>Đơn giá (₫)
    <input className={field + ' text-right tabular-nums'} inputMode="decimal" placeholder="Chưa có"
      value={raw ?? formatPrice(line.unitCost)} aria-invalid={!!line.priceError}
      onFocus={e => e.currentTarget.select()}
      onChange={e => {
        const text = e.target.value
        setRaw(text)
        const value = parsePrice(text)

        update(line, { priceError: Number.isNaN(value), unitCost: Number.isNaN(value) ? null : value, priceLabel: 'Nhập tay' })
      }}
      onBlur={() => { if (!line.priceError) setRaw(undefined) }} />
  </label>
}
