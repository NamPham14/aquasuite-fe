import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Paperclip, Plus, Save, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import {
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
} from '../../shared/ui/ManagementPage'
import { Button } from '../../shared/ui/Button'
import { Notice } from '../../shared/ui/Badge'
import {
  useGetActiveSuppliersQuery,
  useGetSupplierItemsQuery,
} from '../../features/purchasing/api/purchaseOrderApi'
import { useGetRfqDetailQuery } from '../../features/purchasing/api/rfqApi'
import {
  useCreateSupplierQuotationMutation,
  useDeleteSupplierQuotationAttachmentMutation,
  useGetSupplierQuotationDetailQuery,
  useListSupplierVariantMappingsQuery,
  useUpdateSupplierQuotationMutation,
  useUploadSupplierQuotationAttachmentMutation,
} from '../../features/purchasing/api/supplierQuotationApi'
import {
  computeConvertedPreVatUnitCost,
  formatFileSize,
  formatUnitCostVnd,
} from '../../features/purchasing/lib/quotationPricePreview'

interface DraftLine {
  key: string
  rfqItemId?: string | null
  variantId?: string | null
  supplierItemCode: string
  supplierItemName: string
  uom: string
  conversionFactor: string
  minQty: string
  unitPrice: string
  leadTimeDays: string
  note: string
}

const makeEmptyLine = (): DraftLine => ({
  key: Math.random().toString(36).slice(2),
  rfqItemId: null,
  variantId: null,
  supplierItemCode: '',
  supplierItemName: '',
  uom: 'cái',
  conversionFactor: '1',
  minQty: '1',
  unitPrice: '0',
  leadTimeDays: '',
  note: '',
})

export function SupplierQuotationEditorPage() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const isEditMode = Boolean(id)
  const initialRfqId = searchParams.get('rfqId') || ''

  const { data: suppliers = [] } = useGetActiveSuppliersQuery()
  const { data: existing, isLoading: isLoadingExisting } = useGetSupplierQuotationDetailQuery(id ?? '', {
    skip: !isEditMode,
  })
  const { data: rfq } = useGetRfqDetailQuery(initialRfqId, {
    skip: isEditMode || !initialRfqId,
  })

  const [createSq, { isLoading: isCreating }] = useCreateSupplierQuotationMutation()
  const [updateSq, { isLoading: isUpdating }] = useUpdateSupplierQuotationMutation()
  const [uploadAttachment, { isLoading: isUploading }] = useUploadSupplierQuotationAttachmentMutation()
  const [deleteAttachment] = useDeleteSupplierQuotationAttachmentMutation()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [pendingFiles, setPendingFiles] = useState<File[]>([])

  const today = new Date().toISOString().slice(0, 10)
  const [supplierId, setSupplierId] = useState('')
  const [rfqId, setRfqId] = useState(initialRfqId)
  const [supplierQuoteNo, setSupplierQuoteNo] = useState('')
  const [quotationDate, setQuotationDate] = useState(today)
  const [validUntil, setValidUntil] = useState('')
  const [priceIncludesVat, setPriceIncludesVat] = useState(false)
  const [vatRate, setVatRate] = useState('10')
  const [paymentTerms, setPaymentTerms] = useState('')
  const [leadTimeDays, setLeadTimeDays] = useState('')
  const [deliveryTerms, setDeliveryTerms] = useState('')
  const [note, setNote] = useState('')
  const [lines, setLines] = useState<DraftLine[]>([makeEmptyLine()])
  const [hydrated, setHydrated] = useState(false)

  const { data: skuOptions = [] } = useGetSupplierItemsQuery(
    { supplierId, all: true },
    { skip: !supplierId },
  )
  const { data: savedMappings = [] } = useListSupplierVariantMappingsQuery(supplierId, {
    skip: !supplierId,
  })

  useEffect(() => {
    if (isEditMode && existing && !hydrated) {
      setSupplierId(existing.supplierId)
      setRfqId(existing.rfqId ?? '')
      setSupplierQuoteNo(existing.supplierQuoteNo ?? '')
      setQuotationDate(existing.quotationDate)
      setValidUntil(existing.validUntil ?? '')
      setPriceIncludesVat(existing.priceIncludesVat)
      setVatRate(existing.vatRate != null ? String(existing.vatRate) : '10')
      setPaymentTerms(existing.paymentTerms ?? '')
      setLeadTimeDays(existing.leadTimeDays != null ? String(existing.leadTimeDays) : '')
      setDeliveryTerms(existing.deliveryTerms ?? '')
      setNote(existing.note ?? '')
      setLines(
        existing.items.map((it) => ({
          key: it.supplierQuotationItemId,
          rfqItemId: it.rfqItemId,
          variantId: it.variantId,
          supplierItemCode: it.supplierItemCode ?? '',
          supplierItemName: it.supplierItemName,
          uom: it.uom,
          conversionFactor: String(it.conversionFactor),
          minQty: String(it.minQty),
          unitPrice: String(it.unitPrice),
          leadTimeDays: it.leadTimeDays != null ? String(it.leadTimeDays) : '',
          note: it.note ?? '',
        })),
      )
      setHydrated(true)
    }
  }, [isEditMode, existing, hydrated])

  useEffect(() => {
    if (!isEditMode && rfq && !hydrated) {
      setSupplierId(rfq.supplierId)
      setRfqId(rfq.rfqId)
      if (rfq.items.length > 0) {
        setLines(
          rfq.items.map((it) => ({
            key: it.rfqItemId,
            rfqItemId: it.rfqItemId,
            variantId: it.variantId,
            supplierItemCode: '',
            supplierItemName: it.productName,
            uom: it.unit || 'cái',
            conversionFactor: '1',
            minQty: '1',
            unitPrice: '0',
            leadTimeDays: '',
            note: '',
          })),
        )
      }
      setHydrated(true)
    }
  }, [isEditMode, rfq, hydrated])

  if (isEditMode && isLoadingExisting) {
    return (
      <ManagementPageShell>
        <div className="p-8 text-center text-sm text-aqs-ink-muted">Đang tải dữ liệu báo giá...</div>
      </ManagementPageShell>
    )
  }

  if (isEditMode && existing && existing.status !== 'DRAFT') {
    return (
      <ManagementPageShell>
        <Notice tone="warning" title="Không thể sửa trực tiếp báo giá không còn ở Bản nháp">
          Chỉ báo giá trạng thái DRAFT mới sửa được. Nếu cần thương lượng lại hoặc sửa báo giá đã duyệt, hãy vào trang chi tiết và bấm &quot;Nhân bản vòng mới (Clone)&quot;.
        </Notice>
        <div className="mt-4">
          <Button variant="secondary" onClick={() => navigate(`/app/supplier-quotations/${existing.supplierQuotationId}`)}>
            Quay lại chi tiết báo giá
          </Button>
        </div>
      </ManagementPageShell>
    )
  }

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  }

  const handleSupplierCodeBlur = (line: DraftLine) => {
    const code = line.supplierItemCode.trim().toLowerCase()
    if (!code || line.variantId) return
    const match = savedMappings.find((m) => m.supplierItemCode.trim().toLowerCase() === code)
    if (match) {
      updateLine(line.key, {
        variantId: match.variantId,
        uom: match.supplierUom || line.uom,
        conversionFactor: String(match.conversionFactor || 1),
      })
      toast.info(`Đã tự gợi ý map mã hàng NCC "${match.supplierItemCode}" -> SKU ${match.internalSku}`)
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return

    const validFiles: File[] = []
    for (const file of files) {
      if (file.size > 10 * 1024 * 1024) {
        toast.error(`Tệp "${file.name}" vượt quá giới hạn 10 MB`)
        continue
      }
      validFiles.push(file)
    }
    if (validFiles.length === 0) return

    if (isEditMode && existing) {
      for (const file of validFiles) {
        try {
          await uploadAttachment({ id: existing.supplierQuotationId, file }).unwrap()
          toast.success(`Đã tải lên tệp "${file.name}"`)
        } catch (err: any) {
          toast.error(err?.data?.message || err?.message || `Không thể tải lên "${file.name}"`)
        }
      }
      return
    }

    setPendingFiles((prev) => {
      const existingKeys = new Set(prev.map((f) => `${f.name}::${f.size}::${f.lastModified}`))
      const next = [...prev]
      for (const file of validFiles) {
        const key = `${file.name}::${file.size}::${file.lastModified}`
        if (!existingKeys.has(key)) {
          existingKeys.add(key)
          next.push(file)
        }
      }
      return next
    })
  }

  const parsedVatRate = priceIncludesVat ? Number(vatRate) : null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supplierId) {
      toast.error('Vui lòng chọn nhà cung cấp.')
      return
    }
    if (priceIncludesVat && (vatRate === '' || Number.isNaN(Number(vatRate)) || Number(vatRate) < 0)) {
      toast.error('Khi chọn Đã gồm VAT thì bắt buộc phải nhập thuế suất VAT (%).')
      return
    }
    const validLines = lines.filter((l) => l.supplierItemName.trim() !== '')
    if (validLines.length === 0) {
      toast.error('Báo giá phải có ít nhất 1 dòng sản phẩm.')
      return
    }

    const mappedItems = validLines.map((l) => ({
      rfqItemId: l.rfqItemId || null,
      variantId: l.variantId || null,
      supplierItemCode: l.supplierItemCode.trim() || undefined,
      supplierItemName: l.supplierItemName.trim(),
      uom: l.uom.trim() || 'cái',
      conversionFactor: Number(l.conversionFactor) > 0 ? Number(l.conversionFactor) : 1,
      minQty: Number(l.minQty) > 0 ? Number(l.minQty) : 1,
      unitPrice: Number(l.unitPrice) >= 0 ? Number(l.unitPrice) : 0,
      leadTimeDays: l.leadTimeDays !== '' ? Number(l.leadTimeDays) : null,
      note: l.note.trim() || undefined,
    }))

    try {
      if (isEditMode && existing) {
        const updated = await updateSq({
          id: existing.supplierQuotationId,
          body: {
            version: existing.version,
            rfqId: rfqId || null,
            supplierQuoteNo: supplierQuoteNo.trim() || undefined,
            quotationDate,
            validUntil: validUntil || undefined,
            currency: 'VND',
            priceIncludesVat,
            vatRate: priceIncludesVat ? Number(vatRate) : null,
            paymentTerms: paymentTerms.trim() || undefined,
            leadTimeDays: leadTimeDays !== '' ? Number(leadTimeDays) : null,
            deliveryTerms: deliveryTerms.trim() || undefined,
            note: note.trim() || undefined,
            items: mappedItems,
          },
        }).unwrap()
        toast.success(`Đã cập nhật báo giá ${updated.quotationCode}!`)
        navigate(`/app/supplier-quotations/${updated.supplierQuotationId}`)
      } else {
        const created = await createSq({
          supplierId,
          rfqId: rfqId || null,
          supplierQuoteNo: supplierQuoteNo.trim() || undefined,
          quotationDate,
          validUntil: validUntil || undefined,
          currency: 'VND',
          priceIncludesVat,
          vatRate: priceIncludesVat ? Number(vatRate) : null,
          paymentTerms: paymentTerms.trim() || undefined,
          leadTimeDays: leadTimeDays !== '' ? Number(leadTimeDays) : null,
          deliveryTerms: deliveryTerms.trim() || undefined,
          note: note.trim() || undefined,
          items: mappedItems,
        }).unwrap()

        if (pendingFiles.length > 0) {
          let uploadedCount = 0
          const failedNames: string[] = []
          for (const file of pendingFiles) {
            try {
              await uploadAttachment({ id: created.supplierQuotationId, file }).unwrap()
              uploadedCount += 1
            } catch {
              failedNames.push(file.name)
            }
          }
          if (failedNames.length === 0) {
            toast.success(`Đã tạo bản nháp ${created.quotationCode} và tải lên ${uploadedCount} tệp đính kèm!`)
          } else {
            toast.warning(
              `Đã tạo bản nháp ${created.quotationCode} (${uploadedCount}/${pendingFiles.length} tệp tải lên thành công). Tệp lỗi: ${failedNames.join(', ')}`,
            )
          }
        } else {
          toast.success(`Đã tạo bản nháp ${created.quotationCode}. Hãy tải lên file gốc ở màn chi tiết để kích hoạt!`)
        }
        navigate(`/app/supplier-quotations/${created.supplierQuotationId}`)
      }
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể lưu báo giá NCC')
    }
  }

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title={isEditMode ? `Sửa báo giá ${existing?.quotationCode ?? ''}` : 'Nhập báo giá Nhà cung cấp'}
        description="Chuẩn hóa dòng báo giá theo ĐVT NCC, hệ số quy đổi về ĐVT kho, bậc số lượng MOQ và VAT."
        group="Kho & Mua hàng"
        breadcrumb={isEditMode ? 'Sửa báo giá' : 'Nhập báo giá'}
        actions={
          <Button
            variant="secondary"
            icon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate('/app/supplier-quotations')}
          >
            Quay lại
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        <ManagementPanel headingId="sq-header-form" title="Thông tin chung & Điều kiện thuế">
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Nhà cung cấp <span className="text-aqs-danger">*</span>
              </label>
              <select
                disabled={isEditMode || Boolean(initialRfqId)}
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-2.5 text-sm text-aqs-ink disabled:bg-aqs-surface-subtle"
              >
                <option value="">-- Chọn nhà cung cấp --</option>
                {suppliers.map((s) => (
                  <option key={s.supplierId} value={s.supplierId}>
                    {s.supplierName} ({s.supplierCode})
                  </option>
                ))}
              </select>
              {!isEditMode && initialRfqId && (
                <p className="mt-1 text-[11px] text-aqs-ink-faint">
                  Đã khóa nhà cung cấp theo RFQ {rfq?.rfqCode || initialRfqId}.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Số báo giá trên giấy tờ của NCC
              </label>
              <input
                type="text"
                value={supplierQuoteNo}
                onChange={(e) => setSupplierQuoteNo(e.target.value)}
                placeholder="VD: BG-INAX-2026-08"
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm text-aqs-ink"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Liên kết mã RFQ (tuỳ chọn)
              </label>
              <input
                type="text"
                disabled={Boolean(initialRfqId)}
                value={rfqId}
                onChange={(e) => setRfqId(e.target.value)}
                placeholder="UUID RFQ (nếu có)"
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm text-aqs-ink disabled:bg-aqs-surface-subtle"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Ngày báo giá <span className="text-aqs-danger">*</span>
              </label>
              <input
                type="date"
                required
                value={quotationDate}
                onChange={(e) => setQuotationDate(e.target.value)}
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm text-aqs-ink"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Hiệu lực đến ngày
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm text-aqs-ink"
              />
            </div>

            <div className="flex items-end gap-3">
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-control border border-aqs-border bg-aqs-surface-subtle/60 px-3 text-sm font-medium text-aqs-ink">
                <input
                  type="checkbox"
                  checked={priceIncludesVat}
                  onChange={(e) => setPriceIncludesVat(e.target.checked)}
                  className="h-4 w-4 accent-aqs-accent"
                />
                Giá đã gồm VAT
              </label>
              {priceIncludesVat && (
                <div className="w-28">
                  <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                    VAT (%) <span className="text-aqs-danger">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    required
                    value={vatRate}
                    onChange={(e) => setVatRate(e.target.value)}
                    className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-2.5 text-sm text-aqs-ink"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Điều khoản thanh toán
              </label>
              <input
                type="text"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                placeholder="VD: Công nợ 15 ngày / Tiền mặt"
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm text-aqs-ink"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Thời gian giao (ngày)
              </label>
              <input
                type="number"
                min="0"
                value={leadTimeDays}
                onChange={(e) => setLeadTimeDays(e.target.value)}
                placeholder="VD: 3"
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm text-aqs-ink"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Điều kiện giao hàng / Ghi chú
              </label>
              <input
                type="text"
                value={deliveryTerms || note}
                onChange={(e) => {
                  setDeliveryTerms(e.target.value)
                  setNote(e.target.value)
                }}
                placeholder="VD: Giao tại kho Thám Vân Home"
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm text-aqs-ink"
              />
            </div>
          </div>
        </ManagementPanel>

        <ManagementPanel
          headingId="sq-attachments-form"
          title={`Ảnh / File báo giá gốc của NCC (${isEditMode ? (existing?.attachments.length ?? 0) : pendingFiles.length})`}
          description="Đính kèm ảnh chụp Zalo/email, PDF hoặc Excel báo giá gốc (tối đa 10 MB/tệp, lưu private trên MinIO)."
        >
          <div className="space-y-3 p-5">
            <div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".png,.jpg,.jpeg,.webp,.pdf,.xls,.xlsx"
                className="hidden"
                onChange={handleFileChange}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<Upload className="h-4 w-4" />}
                disabled={isUploading || isCreating || isUpdating}
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploading ? 'Đang tải lên...' : 'Chọn ảnh / file báo giá gốc'}
              </Button>
            </div>

            {isEditMode ? (
              (existing?.attachments.length ?? 0) === 0 ? (
                <p className="text-xs text-aqs-ink-faint">
                  Chưa có tệp đính kèm nào. Cần ít nhất 1 tệp để kích hoạt báo giá.
                </p>
              ) : (
                <ul className="space-y-2">
                  {existing?.attachments.map((att) => (
                    <li
                      key={att.attachmentId}
                      className="flex items-center justify-between gap-2 rounded-control border border-aqs-border bg-aqs-surface-subtle/50 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-aqs-ink">
                          <Paperclip className="mr-1 inline h-3.5 w-3.5" />
                          {att.fileName}
                        </p>
                        <p className="text-[11px] text-aqs-ink-faint">{formatFileSize(att.fileSize)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          deleteAttachment({
                            id: existing.supplierQuotationId,
                            attachmentId: att.attachmentId,
                          })
                        }
                        className="rounded p-1 text-aqs-ink-muted hover:text-aqs-danger"
                        title="Xóa tệp"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : pendingFiles.length === 0 ? (
              <p className="text-xs text-aqs-ink-faint">
                Chưa chọn tệp nào (bạn có thể chọn ngay tại đây hoặc tải lên sau ở màn chi tiết).
              </p>
            ) : (
              <ul className="space-y-2">
                {pendingFiles.map((file, idx) => (
                  <li
                    key={`${file.name}::${file.size}::${file.lastModified}`}
                    className="flex items-center justify-between gap-2 rounded-control border border-aqs-border bg-aqs-surface-subtle/50 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-aqs-ink">
                        <Paperclip className="mr-1 inline h-3.5 w-3.5" />
                        {file.name}
                      </p>
                      <p className="text-[11px] text-aqs-ink-faint">
                        {formatFileSize(file.size)} · Sẽ tự tải lên khi lưu bản nháp
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="rounded p-1 text-aqs-ink-muted hover:text-aqs-danger"
                      title="Bỏ tệp này"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </ManagementPanel>

        <ManagementPanel
          headingId="sq-items-form"
          title="Bảng dòng sản phẩm chuẩn hóa"
          description="Cho phép để trống SKU nội bộ nếu là mặt hàng mới chưa tạo SKU. Giá PO sẽ quy đổi tự động về giá trước VAT / 1 ĐVT kho."
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-aqs-surface-subtle font-bold uppercase text-aqs-ink-muted">
                <tr>
                  <th className="px-3 py-2.5">Mã hàng NCC</th>
                  <th className="px-3 py-2.5">Tên hàng theo NCC *</th>
                  <th className="px-3 py-2.5">SKU nội bộ (Map)</th>
                  <th className="w-24 px-3 py-2.5">ĐVT NCC *</th>
                  <th className="w-24 px-3 py-2.5 text-right">Quy đổi</th>
                  <th className="w-24 px-3 py-2.5 text-right">MOQ</th>
                  <th className="w-32 px-3 py-2.5 text-right">Đơn giá NCC *</th>
                  <th className="w-32 px-3 py-2.5 text-right">Giá kho (trước VAT)</th>
                  <th className="w-10 px-2 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-aqs-border bg-aqs-surface">
                {lines.map((line) => {
                  const preview = computeConvertedPreVatUnitCost(
                    Number(line.unitPrice) || 0,
                    Number(line.conversionFactor) || 1,
                    priceIncludesVat,
                    parsedVatRate,
                  )
                  return (
                    <tr key={line.key}>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={line.supplierItemCode}
                          onChange={(e) => updateLine(line.key, { supplierItemCode: e.target.value })}
                          onBlur={() => handleSupplierCodeBlur(line)}
                          placeholder="Mã hàng NCC..."
                          className="h-8 w-24 rounded-control border border-aqs-border px-2 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          required
                          value={line.supplierItemName}
                          onChange={(e) => updateLine(line.key, { supplierItemName: e.target.value })}
                          placeholder="Tên trên báo giá NCC..."
                          className="h-8 w-full min-w-[160px] rounded-control border border-aqs-border px-2 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={line.variantId ?? ''}
                          onChange={(e) => updateLine(line.key, { variantId: e.target.value || null })}
                          className="h-8 w-full min-w-[170px] rounded-control border border-aqs-border bg-aqs-surface px-2 text-xs"
                        >
                          <option value="">-- Hàng mới (chưa map SKU) --</option>
                          {skuOptions.map((sku) => (
                            <option key={sku.variantId} value={sku.variantId}>
                              {sku.sku} · {sku.productName} ({sku.unit})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          required
                          value={line.uom}
                          onChange={(e) => updateLine(line.key, { uom: e.target.value })}
                          className="h-8 w-20 rounded-control border border-aqs-border px-2 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          value={line.conversionFactor}
                          onChange={(e) => updateLine(line.key, { conversionFactor: e.target.value })}
                          className="h-8 w-20 rounded-control border border-aqs-border px-2 text-right text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={line.minQty}
                          onChange={(e) => updateLine(line.key, { minQty: e.target.value })}
                          className="h-8 w-20 rounded-control border border-aqs-border px-2 text-right text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={line.unitPrice}
                          onChange={(e) => updateLine(line.key, { unitPrice: e.target.value })}
                          className="h-8 w-28 rounded-control border border-aqs-border px-2 text-right text-xs font-semibold tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-aqs-accent-hover">
                        {formatUnitCostVnd(preview)}
                      </td>
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setLines((prev) => (prev.length > 1 ? prev.filter((x) => x.key !== line.key) : prev))
                          }
                          className="text-aqs-ink-muted hover:text-aqs-danger"
                          title="Xóa dòng"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-aqs-border bg-aqs-surface-subtle/40 px-5 py-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setLines((prev) => [...prev, makeEmptyLine()])}
            >
              Thêm dòng báo giá
            </Button>

            <Button
              type="submit"
              variant="primary"
              icon={<Save className="h-4 w-4" />}
              disabled={isCreating || isUpdating || isUploading}
            >
              {isEditMode ? 'Lưu cập nhật bản nháp' : 'Lưu bản nháp báo giá'}
            </Button>
          </div>
        </ManagementPanel>
      </form>
    </ManagementPageShell>
  )
}
