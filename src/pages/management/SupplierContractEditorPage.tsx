import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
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
import { useListSupplierVariantMappingsQuery } from '../../features/purchasing/api/supplierQuotationApi'
import {
  useCreateSupplierContractMutation,
  useDeleteContractAttachmentMutation,
  useGetSupplierContractDetailQuery,
  useUpdateSupplierContractMutation,
  useUploadContractAttachmentMutation,
} from '../../features/purchasing/api/supplierContractApi'
import type {
  ContractCommitmentType,
  ContractPaymentType,
} from '../../features/purchasing/types/supplierContract.types'
import {
  computeConvertedPreVatUnitCost,
  formatFileSize,
  formatUnitCostVnd,
} from '../../features/purchasing/lib/quotationPricePreview'

interface DraftContractLine {
  key: string
  variantId: string
  supplierItemCode: string
  supplierItemName: string
  uom: string
  conversionFactor: string
  unitPrice: string
  contractQty: string
  note: string
}

const makeEmptyLine = (): DraftContractLine => ({
  key: Math.random().toString(36).slice(2),
  variantId: '',
  supplierItemCode: '',
  supplierItemName: '',
  uom: 'cái',
  conversionFactor: '1',
  unitPrice: '0',
  contractQty: '',
  note: '',
})

export function SupplierContractEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isEditMode = Boolean(id)

  const { data: suppliers = [] } = useGetActiveSuppliersQuery()
  const { data: existing, isLoading: isLoadingExisting } = useGetSupplierContractDetailQuery(id ?? '', {
    skip: !isEditMode,
  })
  const [createContract, { isLoading: isCreating }] = useCreateSupplierContractMutation()
  const [updateContract, { isLoading: isUpdating }] = useUpdateSupplierContractMutation()
  const [uploadAttachment, { isLoading: isUploading }] = useUploadContractAttachmentMutation()
  const [deleteAttachment] = useDeleteContractAttachmentMutation()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [pendingFiles, setPendingFiles] = useState<File[]>([])

  const today = new Date().toISOString().slice(0, 10)
  const nextYear = new Date(Date.now() + 364 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

  const [supplierId, setSupplierId] = useState('')
  const [contractNo, setContractNo] = useState('')
  const [signedDate, setSignedDate] = useState(today)
  const [effectiveFrom, setEffectiveFrom] = useState(today)
  const [effectiveTo, setEffectiveTo] = useState(nextYear)
  const [commitmentType, setCommitmentType] = useState<ContractCommitmentType>('NONE')
  const [paymentType, setPaymentType] = useState<ContractPaymentType>('NET_DAYS')
  const [paymentDays, setPaymentDays] = useState('30')
  const [paymentDueDate, setPaymentDueDate] = useState('')
  const [paymentNote, setPaymentNote] = useState('')
  const [priceIncludesVat, setPriceIncludesVat] = useState(false)
  const [vatRate, setVatRate] = useState('10')
  const [maxTotalAmount, setMaxTotalAmount] = useState('')
  const [deliveryTerms, setDeliveryTerms] = useState('')
  const [note, setNote] = useState('')
  const [lines, setLines] = useState<DraftContractLine[]>([makeEmptyLine()])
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
      setContractNo(existing.contractNo ?? '')
      setSignedDate(existing.signedDate ?? '')
      setEffectiveFrom(existing.effectiveFrom)
      setEffectiveTo(existing.effectiveTo)
      setCommitmentType(existing.commitmentType)
      setPaymentType(existing.paymentType)
      setPaymentDays(existing.paymentDays != null ? String(existing.paymentDays) : '30')
      setPaymentDueDate(existing.paymentDueDate ?? '')
      setPaymentNote(existing.paymentNote ?? '')
      setPriceIncludesVat(existing.priceIncludesVat)
      setVatRate(existing.vatRate != null ? String(existing.vatRate) : '10')
      setMaxTotalAmount(existing.maxTotalAmount != null ? String(existing.maxTotalAmount) : '')
      setDeliveryTerms(existing.deliveryTerms ?? '')
      setNote(existing.note ?? '')
      setLines(
        existing.items.map((it) => ({
          key: it.supplierContractItemId,
          variantId: it.variantId,
          supplierItemCode: it.supplierItemCode ?? '',
          supplierItemName: it.supplierItemName ?? '',
          uom: it.uom,
          conversionFactor: String(it.conversionFactor),
          unitPrice: String(it.unitPrice),
          contractQty: it.contractQty != null ? String(it.contractQty) : '',
          note: it.note ?? '',
        })),
      )
      setHydrated(true)
    }
  }, [isEditMode, existing, hydrated])

  const updateLine = (key: string, patch: Partial<DraftContractLine>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  }

  const handleCodeBlur = (key: string, code: string) => {
    const normalized = code.trim().toLowerCase()
    if (!normalized) return
    const matched = savedMappings.find(
      (m) => m.supplierItemCode.trim().toLowerCase() === normalized,
    )
    if (matched) {
      updateLine(key, {
        variantId: matched.variantId,
        supplierItemName: matched.supplierItemName ?? '',
        uom: matched.supplierUom ?? 'cái',
        conversionFactor: String(matched.conversionFactor),
      })
      toast.info(`Đã tự điền mapping SKU ${matched.internalSku || matched.variantId}`)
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
          await uploadAttachment({
            id: existing.supplierContractId,
            kind: 'CONTRACT',
            file,
          }).unwrap()
          toast.success(`Đã tải lên bản hợp đồng "${file.name}"`)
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supplierId) {
      toast.error('Vui lòng chọn nhà cung cấp')
      return
    }
    if (!effectiveFrom || !effectiveTo || effectiveTo < effectiveFrom) {
      toast.error('Ngày hết hiệu lực phải lớn hơn hoặc bằng ngày bắt đầu hiệu lực')
      return
    }
    const parsedVat = priceIncludesVat ? Number(vatRate) : null
    if (priceIncludesVat && (parsedVat === null || !Number.isFinite(parsedVat) || parsedVat < 0)) {
      toast.error('Bắt buộc nhập thuế suất VAT (%) khi chọn đơn giá đã gồm VAT')
      return
    }
    if (paymentType === 'NET_DAYS' && (!paymentDays || Number(paymentDays) < 0)) {
      toast.error('Vui lòng nhập số ngày trả sau (>= 0)')
      return
    }
    if (paymentType === 'SETTLE_BY_DATE' && !paymentDueDate) {
      toast.error('Vui lòng chọn ngày chốt thanh toán')
      return
    }
    if (lines.length === 0) {
      toast.error('Hợp đồng phải có ít nhất 1 dòng SKU')
      return
    }

    const seenVariants = new Set<string>()
    const payloadItems = []
    for (const line of lines) {
      if (!line.variantId) {
        toast.error('Mỗi dòng trong hợp đồng phải chọn SKU nội bộ')
        return
      }
      if (seenVariants.has(line.variantId)) {
        toast.error('Mỗi SKU chỉ được xuất hiện 1 dòng trong hợp đồng')
        return
      }
      seenVariants.add(line.variantId)

      const conv = Number(line.conversionFactor)
      const price = Number(line.unitPrice)
      if (!Number.isFinite(conv) || conv <= 0 || !Number.isFinite(price) || price < 0) {
        toast.error('Hệ số quy đổi (> 0) hoặc đơn giá (>= 0) không hợp lệ')
        return
      }
      const cQty = line.contractQty.trim() !== '' ? Number(line.contractQty) : null
      if (cQty !== null && (!Number.isFinite(cQty) || cQty <= 0)) {
        toast.error('Số lượng cam kết / trần phải > 0')
        return
      }
      payloadItems.push({
        variantId: line.variantId,
        supplierItemCode: line.supplierItemCode.trim() || undefined,
        supplierItemName: line.supplierItemName.trim() || undefined,
        uom: line.uom.trim() || 'cái',
        conversionFactor: conv,
        unitPrice: price,
        contractQty: cQty,
        note: line.note.trim() || undefined,
      })
    }

    const parsedCap = maxTotalAmount.trim() !== '' ? Number(maxTotalAmount) : null
    if (parsedCap !== null && (!Number.isFinite(parsedCap) || parsedCap <= 0)) {
      toast.error('Hạn mức tổng tiền phải > 0')
      return
    }

    try {
      if (isEditMode && existing) {
        const updated = await updateContract({
          id: existing.supplierContractId,
          body: {
            version: existing.version,
            contractNo: contractNo.trim() || undefined,
            signedDate: signedDate || undefined,
            effectiveFrom,
            effectiveTo,
            commitmentType,
            paymentType,
            paymentDays: paymentType === 'NET_DAYS' ? Number(paymentDays) : null,
            paymentDueDate: paymentType === 'SETTLE_BY_DATE' ? paymentDueDate : null,
            paymentNote: paymentNote.trim() || undefined,
            currency: 'VND',
            priceIncludesVat,
            vatRate: parsedVat,
            maxTotalAmount: parsedCap,
            deliveryTerms: deliveryTerms.trim() || undefined,
            note: note.trim() || undefined,
            items: payloadItems,
          },
        }).unwrap()
        toast.success(`Đã cập nhật hợp đồng ${updated.contractCode}`)
        navigate(`/app/supplier-contracts/${updated.supplierContractId}`)
      } else {
        const created = await createContract({
          supplierId,
          contractNo: contractNo.trim() || undefined,
          signedDate: signedDate || undefined,
          effectiveFrom,
          effectiveTo,
          commitmentType,
          paymentType,
          paymentDays: paymentType === 'NET_DAYS' ? Number(paymentDays) : null,
          paymentDueDate: paymentType === 'SETTLE_BY_DATE' ? paymentDueDate : null,
          paymentNote: paymentNote.trim() || undefined,
          currency: 'VND',
          priceIncludesVat,
          vatRate: parsedVat,
          maxTotalAmount: parsedCap,
          deliveryTerms: deliveryTerms.trim() || undefined,
          note: note.trim() || undefined,
          items: payloadItems,
        }).unwrap()

        if (pendingFiles.length > 0) {
          let uploadedCount = 0
          const failedNames: string[] = []
          for (const file of pendingFiles) {
            try {
              await uploadAttachment({
                id: created.supplierContractId,
                kind: 'CONTRACT',
                file,
              }).unwrap()
              uploadedCount += 1
            } catch {
              failedNames.push(file.name)
            }
          }
          if (failedNames.length === 0) {
            toast.success(
              `Đã tạo hợp đồng nháp ${created.contractCode} và tải lên ${uploadedCount} tệp bản ký!`,
            )
          } else {
            toast.warning(
              `Đã tạo hợp đồng nháp ${created.contractCode} (${uploadedCount}/${pendingFiles.length} tệp thành công). Tệp lỗi: ${failedNames.join(', ')}`,
            )
          }
        } else {
          toast.success(
            `Đã tạo hợp đồng nháp ${created.contractCode}. Hãy tải file bản ký trước khi kích hoạt.`,
          )
        }
        navigate(`/app/supplier-contracts/${created.supplierContractId}`)
      }
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Lưu hợp đồng thất bại')
    }
  }

  if (isEditMode && isLoadingExisting) {
    return (
      <ManagementPageShell>
        <div className="p-8 text-center text-sm text-aqs-ink-muted">Đang tải thông tin hợp đồng...</div>
      </ManagementPageShell>
    )
  }

  if (isEditMode && existing && existing.status !== 'DRAFT') {
    return (
      <ManagementPageShell>
        <Notice tone="warning" title="Không thể chỉnh sửa hợp đồng không ở trạng thái Bản nháp">
          Chỉ hợp đồng ở trạng thái Nháp (DRAFT) mới được sửa giá hoặc danh sách SKU. Để đổi giá hợp đồng đang chạy, hãy tạo phiên bản mới hoặc lập phụ lục trên trang chi tiết.
        </Notice>
        <div className="mt-4">
          <Button
            variant="secondary"
            onClick={() => navigate(`/app/supplier-contracts/${existing.supplierContractId}`)}
          >
            Quay lại chi tiết hợp đồng
          </Button>
        </div>
      </ManagementPageShell>
    )
  }

  const vatNum = priceIncludesVat ? Number(vatRate) : null

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title={isEditMode ? `Sửa hợp đồng ${existing?.contractCode ?? ''}` : 'Tạo hợp đồng nguyên tắc NCC'}
        description="Thiết lập kỳ hạn, loại cam kết, điều khoản thanh toán, thuế VAT và đơn giá cố định theo từng SKU."
        group="Kho vận & Cung ứng"
        breadcrumb={isEditMode ? 'Sửa hợp đồng' : 'Tạo hợp đồng mới'}
        actions={
          <Button
            variant="secondary"
            icon={<ArrowLeft className="h-4 w-4" />}
            onClick={() => navigate('/app/supplier-contracts')}
          >
            Danh sách
          </Button>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        <ManagementPanel headingId="sc-header-form" title="Thông tin chung, cam kết & điều khoản thanh toán">
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Nhà cung cấp <span className="text-aqs-danger">*</span>
              </label>
              <select
                value={supplierId}
                disabled={isEditMode}
                onChange={(e) => setSupplierId(e.target.value)}
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm disabled:bg-aqs-surface-subtle"
              >
                <option value="">-- Chọn nhà cung cấp --</option>
                {suppliers.map((s) => (
                  <option key={s.supplierId} value={s.supplierId}>
                    {s.supplierName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Số hợp đồng (trên bản ký)
              </label>
              <input
                type="text"
                value={contractNo}
                onChange={(e) => setContractNo(e.target.value)}
                placeholder="VD: HDNT-2026/01"
                className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">Ngày ký</label>
              <input
                type="date"
                value={signedDate}
                onChange={(e) => setSignedDate(e.target.value)}
                className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Hạn mức tổng tiền trước VAT (đ)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={maxTotalAmount}
                onChange={(e) => setMaxTotalAmount(e.target.value)}
                placeholder="Để trống = Không giới hạn"
                className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Hiệu lực từ ngày <span className="text-aqs-danger">*</span>
              </label>
              <input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                Hết hiệu lực ngày <span className="text-aqs-danger">*</span>
              </label>
              <input
                type="date"
                value={effectiveTo}
                onChange={(e) => setEffectiveTo(e.target.value)}
                className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">Loại cam kết lấy hàng</label>
              <select
                value={commitmentType}
                onChange={(e) => setCommitmentType(e.target.value as ContractCommitmentType)}
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm"
              >
                <option value="NONE">Lấy linh hoạt (NONE)</option>
                <option value="COMMITTED">Cam kết lấy đủ SL (COMMITTED)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">Hình thức thanh toán</label>
              <select
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value as ContractPaymentType)}
                className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm"
              >
                <option value="ON_DELIVERY">Trả ngay khi giao (ON_DELIVERY)</option>
                <option value="NET_DAYS">Trả sau N ngày từ ngày nhận (NET_DAYS)</option>
                <option value="SETTLE_BY_DATE">Chốt thanh toán 1 mốc (SETTLE_BY_DATE)</option>
              </select>
            </div>

            {paymentType === 'NET_DAYS' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                  Số ngày trả sau (N) <span className="text-aqs-danger">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={paymentDays}
                  onChange={(e) => setPaymentDays(e.target.value)}
                  className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm tabular-nums"
                />
              </div>
            )}

            {paymentType === 'SETTLE_BY_DATE' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">
                  Ngày chốt thanh toán <span className="text-aqs-danger">*</span>
                </label>
                <input
                  type="date"
                  value={paymentDueDate}
                  onChange={(e) => setPaymentDueDate(e.target.value)}
                  className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm"
                />
              </div>
            )}

            <div className="flex flex-col justify-end gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-aqs-ink">
                <input
                  type="checkbox"
                  checked={priceIncludesVat}
                  onChange={(e) => setPriceIncludesVat(e.target.checked)}
                  className="h-4 w-4 accent-aqs-accent"
                />
                Đơn giá hợp đồng đã gồm VAT
              </label>
              {priceIncludesVat && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-aqs-ink-muted">VAT (%):</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={vatRate}
                    onChange={(e) => setVatRate(e.target.value)}
                    className="h-8 w-24 rounded-control border border-aqs-border px-2 text-xs tabular-nums"
                  />
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">Điều khoản giao hàng / Ghi chú thanh toán</label>
              <input
                type="text"
                value={deliveryTerms}
                onChange={(e) => setDeliveryTerms(e.target.value)}
                placeholder="VD: Giao tại kho tổng trong 48h kể từ PO..."
                className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">Ghi chú hợp đồng</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú nội bộ..."
                className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm"
              />
            </div>
          </div>
        </ManagementPanel>

        <ManagementPanel
          headingId="sc-attachments-form"
          title={`Bản hợp đồng đã ký / Chứng từ gốc (${isEditMode ? (existing?.attachments.filter((a) => a.kind === 'CONTRACT').length ?? 0) : pendingFiles.length})`}
          description="Đính kèm bản scan/PDF hợp đồng đã ký hoặc file Excel bảng giá hợp đồng (tối đa 10 MB/tệp, lưu private trong ./uploads hoặc MinIO)."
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
                {isUploading ? 'Đang tải lên...' : 'Chọn ảnh / file hợp đồng đã ký'}
              </Button>
            </div>

            {isEditMode ? (
              (existing?.attachments.filter((a) => a.kind === 'CONTRACT').length ?? 0) === 0 ? (
                <p className="text-xs text-aqs-ink-faint">
                  Chưa có file bản hợp đồng ký (CONTRACT) nào. Cần ít nhất 1 tệp để Chủ cửa hàng kích hoạt.
                </p>
              ) : (
                <ul className="space-y-2">
                  {existing?.attachments
                    .filter((a) => a.kind === 'CONTRACT')
                    .map((att) => (
                      <li
                        key={att.attachmentId}
                        className="flex items-center justify-between gap-2 rounded-control border border-aqs-border bg-aqs-surface-subtle/50 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-aqs-ink">
                            <Paperclip className="mr-1 inline h-3.5 w-3.5" />
                            [{att.kind}] {att.fileName}
                          </p>
                          <p className="text-[11px] text-aqs-ink-faint">
                            {formatFileSize(att.fileSize)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            deleteAttachment({
                              id: existing.supplierContractId,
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
                Chưa chọn tệp nào (bạn có thể chọn ngay tại đây hoặc tải lên sau ở màn Chi tiết).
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
                        [CONTRACT] {file.name}
                      </p>
                      <p className="text-[11px] text-aqs-ink-faint">
                        {formatFileSize(file.size)} · Sẽ tự tải lên khi lưu hợp đồng nháp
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
          headingId="sc-items-form"
          title={`Danh mục SKU & Bảng giá cố định (${lines.length} dòng)`}
          description="Mỗi SKU cấu hình 1 mức giá trong hợp đồng. Giá quy đổi trước VAT theo 1 ĐVT tồn kho được tính trước theo công thức Backend."
          headerActions={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setLines((prev) => [...prev, makeEmptyLine()])}
            >
              Thêm dòng SKU
            </Button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-aqs-surface-subtle font-bold uppercase text-aqs-ink-muted">
                <tr>
                  <th className="px-3 py-2.5">Mã hàng NCC</th>
                  <th className="px-3 py-2.5">SKU nội bộ (*)</th>
                  <th className="px-3 py-2.5">Tên theo HĐ</th>
                  <th className="px-3 py-2.5">ĐVT NCC</th>
                  <th className="px-3 py-2.5 text-right">Hệ số QĐ</th>
                  <th className="px-3 py-2.5 text-right">Đơn giá HĐ</th>
                  <th className="px-3 py-2.5 text-right">Giá kho (trước VAT)</th>
                  <th className="px-3 py-2.5 text-right">
                    {commitmentType === 'COMMITTED' ? 'SL cam kết (*)' : 'SL trần (tùy chọn)'}
                  </th>
                  <th className="px-3 py-2.5 text-center">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aqs-border bg-aqs-surface">
                {lines.map((line) => {
                  const converted = computeConvertedPreVatUnitCost(
                    Number(line.unitPrice),
                    Number(line.conversionFactor),
                    priceIncludesVat,
                    vatNum,
                  )
                  return (
                    <tr key={line.key}>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={line.supplierItemCode}
                          onChange={(e) => updateLine(line.key, { supplierItemCode: e.target.value })}
                          onBlur={(e) => handleCodeBlur(line.key, e.target.value)}
                          placeholder="Mã hàng NCC"
                          className="h-8 w-24 rounded border border-aqs-border px-2"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <select
                          value={line.variantId}
                          onChange={(e) => updateLine(line.key, { variantId: e.target.value })}
                          className="h-8 w-52 rounded border border-aqs-border px-2"
                        >
                          <option value="">-- Chọn SKU nội bộ --</option>
                          {skuOptions.map((sku) => (
                            <option key={sku.variantId} value={sku.variantId}>
                              {sku.sku} · {sku.productName}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={line.supplierItemName}
                          onChange={(e) => updateLine(line.key, { supplierItemName: e.target.value })}
                          placeholder="Tên trên hợp đồng"
                          className="h-8 w-36 rounded border border-aqs-border px-2"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={line.uom}
                          onChange={(e) => updateLine(line.key, { uom: e.target.value })}
                          className="h-8 w-20 rounded border border-aqs-border px-2"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          value={line.conversionFactor}
                          onChange={(e) => updateLine(line.key, { conversionFactor: e.target.value })}
                          className="h-8 w-20 rounded border border-aqs-border px-2 text-right tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={line.unitPrice}
                          onChange={(e) => updateLine(line.key, { unitPrice: e.target.value })}
                          className="h-8 w-28 rounded border border-aqs-border px-2 text-right tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-aqs-accent-hover">
                        {formatUnitCostVnd(converted)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={line.contractQty}
                          onChange={(e) => updateLine(line.key, { contractQty: e.target.value })}
                          placeholder={commitmentType === 'COMMITTED' ? 'Bắt buộc' : 'Không giới hạn'}
                          className="h-8 w-24 rounded border border-aqs-border px-2 text-right tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          disabled={lines.length <= 1}
                          onClick={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                          className="rounded p-1 text-aqs-ink-muted hover:text-aqs-danger disabled:opacity-40"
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
        </ManagementPanel>

        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/app/supplier-contracts')}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="primary"
            icon={<Save className="h-4 w-4" />}
            disabled={isCreating || isUpdating || isUploading}
          >
            {isCreating || isUpdating || isUploading ? 'Đang lưu...' : isEditMode ? 'Lưu thay đổi nháp' : 'Tạo hợp đồng nháp'}
          </Button>
        </div>
      </form>
    </ManagementPageShell>
  )
}
