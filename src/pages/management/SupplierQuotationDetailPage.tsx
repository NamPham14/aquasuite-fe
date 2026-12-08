import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  CopyPlus,
  Download,
  Edit,
  Eye,
  FileCheck2,
  FilePlus2,
  Lock,
  Paperclip,
  Trash2,
  Upload,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
} from '../../shared/ui/ManagementPage'
import { Button } from '../../shared/ui/Button'
import { CodeChip, Notice } from '../../shared/ui/Badge'
import {
  useCreatePurchaseOrderFromQuotationMutation,
  useGetSupplierItemsQuery,
} from '../../features/purchasing/api/purchaseOrderApi'
import { useCreateContractFromQuotationMutation } from '../../features/purchasing/api/supplierContractApi'
import {
  useAcceptSupplierQuotationMutation,
  useArchiveSupplierQuotationMutation,
  useCloneSupplierQuotationMutation,
  useDeleteSupplierQuotationAttachmentMutation,
  useGetSupplierQuotationDetailQuery,
  useMapSupplierQuotationItemVariantMutation,
  useUploadSupplierQuotationAttachmentMutation,
  useVerifyAndActivateSupplierQuotationMutation,
} from '../../features/purchasing/api/supplierQuotationApi'
import { SupplierQuotationStatusBadge } from '../../features/purchasing/components/SupplierQuotationStatusBadge'
import { SupplierQuotationCompareModal } from '../../features/purchasing/components/SupplierQuotationCompareModal'
import { triggerAuthorizedFileDownload } from '../../features/purchasing/lib/authorizedFileDownload'
import { formatFileSize, formatUnitCostVnd } from '../../features/purchasing/lib/quotationPricePreview'

export function SupplierQuotationDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [mappingItemId, setMappingItemId] = useState<string | null>(null)
  const [mappingVariantId, setMappingVariantId] = useState('')
  const [compareModal, setCompareModal] = useState<{
    mode: 'verify' | 'preview'
    attachmentId?: string | null
  } | null>(null)
  const [isCloneConfirmOpen, setIsCloneConfirmOpen] = useState(false)
  const [isPoModalOpen, setIsPoModalOpen] = useState(false)
  const [poExpectedDate, setPoExpectedDate] = useState('')
  const [poNote, setPoNote] = useState('')
  const [poQuantities, setPoQuantities] = useState<Record<string, { checked: boolean; qty: string }>>({})

  const { data: sq, isLoading, isError } = useGetSupplierQuotationDetailQuery(id ?? '', {
    skip: !id,
  })
  const { data: skuOptions = [] } = useGetSupplierItemsQuery(
    { supplierId: sq?.supplierId ?? '', all: true },
    { skip: !sq?.supplierId },
  )

  const [uploadAttachment, { isLoading: isUploading }] = useUploadSupplierQuotationAttachmentMutation()
  const [deleteAttachment] = useDeleteSupplierQuotationAttachmentMutation()
  const [verifyAndActivate, { isLoading: isVerifying }] = useVerifyAndActivateSupplierQuotationMutation()
  const [acceptSq, { isLoading: isAccepting }] = useAcceptSupplierQuotationMutation()
  const [archiveSq, { isLoading: isArchiving }] = useArchiveSupplierQuotationMutation()
  const [cloneSq, { isLoading: isCloning }] = useCloneSupplierQuotationMutation()
  const [mapVariant, { isLoading: isMapping }] = useMapSupplierQuotationItemVariantMutation()
  const [createPoFromQuotation, { isLoading: isCreatingPo }] = useCreatePurchaseOrderFromQuotationMutation()
  const [createContractFromQuotation, { isLoading: isCreatingContract }] =
    useCreateContractFromQuotationMutation()

  if (isLoading) {
    return (
      <ManagementPageShell>
        <div className="p-8 text-center text-sm text-aqs-ink-muted">Đang tải chi tiết báo giá...</div>
      </ManagementPageShell>
    )
  }

  if (isError || !sq) {
    return (
      <ManagementPageShell>
        <Notice tone="danger" title="Không tìm thấy báo giá NCC">
          Báo giá không tồn tại hoặc bạn không có quyền xem.
        </Notice>
        <div className="mt-4">
          <Link to="/app/supplier-quotations" className="text-sm font-semibold text-aqs-accent-hover hover:underline">
            ← Quay lại danh sách báo giá NCC
          </Link>
        </div>
      </ManagementPageShell>
    )
  }

  const isDraft = sq.status === 'DRAFT'
  const canActivate = isDraft && !sq.lockedByPo && sq.attachments.length > 0 && sq.items.length > 0
  const canAccept = sq.status === 'ACTIVE' && !sq.expired
  const canCreatePo = sq.status === 'ACCEPTED' && !sq.expired && !sq.lockedByPo
  const canArchive = sq.status !== 'ARCHIVED'

  // Gom nhóm dòng đã map theo variantId (trường hợp 1 SKU có nhiều bậc MOQ)
  const mappedVariantGroups = Object.values(
    sq.items.reduce<
      Record<
        string,
        {
          variantId: string
          internalSku: string
          internalProductName: string
          internalUnit: string
          defaultQty: number
          minTierPrice: number
          tierCount: number
        }
      >
    >((acc, it) => {
      if (!it.variantId) return acc
      const qtyCandidate = Math.max((it.minQty ?? 1) * (it.conversionFactor ?? 1), 1)
      const existing = acc[it.variantId]
      if (!existing) {
        acc[it.variantId] = {
          variantId: it.variantId,
          internalSku: it.internalSku || '—',
          internalProductName: it.internalProductName || it.supplierItemName,
          internalUnit: it.internalUnit || 'cái',
          defaultQty: qtyCandidate,
          minTierPrice: it.convertedPreVatUnitCost,
          tierCount: 1,
        }
      } else {
        existing.tierCount += 1
        existing.defaultQty = Math.min(existing.defaultQty, qtyCandidate)
        existing.minTierPrice = Math.min(existing.minTierPrice, it.convertedPreVatUnitCost)
      }
      return acc
    }, {}),
  )
  const unmappedItems = sq.items.filter((it) => !it.variantId)

  const openCreatePoModal = () => {
    const initial: Record<string, { checked: boolean; qty: string }> = {}
    for (const grp of mappedVariantGroups) {
      initial[grp.variantId] = { checked: true, qty: String(grp.defaultQty) }
    }
    setPoQuantities(initial)
    setPoExpectedDate('')
    setPoNote(`Tạo từ báo giá ${sq.quotationCode}`)
    setIsPoModalOpen(true)
  }

  const handleSubmitCreatePo = async (e: React.FormEvent) => {
    e.preventDefault()
    const selectedLines = mappedVariantGroups
      .filter((grp) => poQuantities[grp.variantId]?.checked)
      .map((grp) => ({
        variantId: grp.variantId,
        quantity: parseFloat(poQuantities[grp.variantId]?.qty ?? '0'),
        sku: grp.internalSku,
      }))

    if (selectedLines.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 SKU đã map để tạo PO')
      return
    }
    for (const line of selectedLines) {
      if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
        toast.error(`Số lượng đặt của ${line.sku} phải lớn hơn 0`)
        return
      }
    }

    try {
      const res = await createPoFromQuotation({
        supplierQuotationId: sq.supplierQuotationId,
        warehouseCode: 'WH_MAIN',
        expectedDate: poExpectedDate || undefined,
        note: poNote.trim() || undefined,
        items: selectedLines.map(({ variantId, quantity }) => ({ variantId, quantity })),
      }).unwrap()

      const skippedMsg =
        res.skippedItems.length > 0
          ? ` (${res.skippedItems.length} SKU bị bỏ qua: ${res.skippedItems.map((s) => s.sku).join(', ')})`
          : ''
      toast.success(
        `Đã tạo PO nháp ${res.purchaseOrder.poCode} với ${res.appliedItems.length} dòng áp giá${skippedMsg}`,
      )
      setIsPoModalOpen(false)
      navigate(`/app/purchase-orders/${res.purchaseOrder.purchaseOrderId}`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể tạo PO từ báo giá')
    }
  }

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      await uploadAttachment({ id: sq.supplierQuotationId, file }).unwrap()
      toast.success(`Đã tải lên tệp "${file.name}"`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Tải tệp đính kèm thất bại')
    }
  }

  const handleDownloadAttachment = async (attachmentId: string, fileName: string) => {
    try {
      await triggerAuthorizedFileDownload(
        `/purchasing/supplier-quotations/${sq.supplierQuotationId}/attachments/${attachmentId}/download`,
        fileName,
      )
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải tệp đính kèm')
    }
  }

  const handleVerifyActivate = async () => {
    try {
      await verifyAndActivate({ id: sq.supplierQuotationId, version: sq.version }).unwrap()
      setCompareModal(null)
      toast.success(`Đã đối chiếu & kích hoạt báo giá ${sq.quotationCode}!`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể kích hoạt báo giá')
    }
  }

  const handleAccept = async () => {
    try {
      await acceptSq({ id: sq.supplierQuotationId, version: sq.version }).unwrap()
      toast.success(`Đã CHỐT báo giá ${sq.quotationCode}! Sẵn sàng tạo PO.`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể chốt báo giá')
    }
  }

  const handleArchive = async () => {
    try {
      await archiveSq({ id: sq.supplierQuotationId, version: sq.version }).unwrap()
      toast.success(`Đã lưu trữ báo giá ${sq.quotationCode}.`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể lưu trữ báo giá')
    }
  }

  const handleClone = async () => {
    try {
      const wasAccepted = sq.status === 'ACCEPTED'
      const cloned = await cloneSq(sq.supplierQuotationId).unwrap()
      setIsCloneConfirmOpen(false)
      toast.success(
        wasAccepted
          ? `Đã chuyển ${sq.quotationCode} sang Đã lưu trữ và nhân bản sang bản nháp ${cloned.quotationCode}!`
          : `Đã nhân bản sang bản nháp ${cloned.quotationCode} (số báo giá NCC để trống).`,
      )
      navigate(`/app/supplier-quotations/${cloned.supplierQuotationId}/edit`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể nhân bản báo giá')
    }
  }

  const handleSaveMapping = async () => {
    if (!mappingItemId || !mappingVariantId) return
    try {
      await mapVariant({
        id: sq.supplierQuotationId,
        itemId: mappingItemId,
        variantId: mappingVariantId,
        version: sq.version,
      }).unwrap()
      setMappingItemId(null)
      setMappingVariantId('')
      toast.success('Đã liên kết SKU nội bộ cho dòng báo giá!')
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể map SKU')
    }
  }

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title={`Báo giá ${sq.quotationCode}`}
        description={`Nhà cung cấp: ${sq.supplierName || '—'}${sq.supplierQuoteNo ? ` · Số NCC: ${sq.supplierQuoteNo}` : ''}`}
        group="Kho & Mua hàng"
        breadcrumb={sq.quotationCode}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => navigate('/app/supplier-quotations')}
            >
              Danh sách
            </Button>

            {isDraft && !sq.lockedByPo && (
              <Button
                variant="secondary"
                icon={<Edit className="h-4 w-4" />}
                onClick={() => navigate(`/app/supplier-quotations/${sq.supplierQuotationId}/edit`)}
              >
                Sửa bản nháp
              </Button>
            )}

            {isDraft && (
              <Button
                variant="primary"
                icon={<FileCheck2 className="h-4 w-4" />}
                disabled={!canActivate || isVerifying}
                onClick={() => setCompareModal({ mode: 'verify', attachmentId: sq.attachments[0]?.attachmentId })}
              >
                Đối chiếu &amp; Kích hoạt
              </Button>
            )}

            {canAccept && (
              <Button
                variant="primary"
                icon={<CheckCircle2 className="h-4 w-4" />}
                disabled={isAccepting}
                onClick={handleAccept}
              >
                Chốt chọn báo giá
              </Button>
            )}

            {sq.status === 'ACCEPTED' &&
              (sq.linkedContractId ? (
                <Button
                  variant="primary"
                  icon={<FileCheck2 className="h-4 w-4" />}
                  onClick={() => navigate(`/app/supplier-contracts/${sq.linkedContractId}`)}
                >
                  Mở hợp đồng ({sq.linkedContractCode || 'HĐ'})
                </Button>
              ) : (
                <Button
                  variant="primary"
                  icon={<FileCheck2 className="h-4 w-4" />}
                  disabled={mappedVariantGroups.length === 0 || isCreatingContract}
                  onClick={async () => {
                    try {
                      const contract = await createContractFromQuotation(sq.supplierQuotationId).unwrap()
                      toast.success(`Đã tạo hợp đồng nháp ${contract.contractCode} từ báo giá ${sq.quotationCode}`)
                      navigate(`/app/supplier-contracts/${contract.supplierContractId}/edit`)
                    } catch (err: any) {
                      toast.error(err?.data?.message || err?.message || 'Không thể tạo hợp đồng từ báo giá')
                    }
                  }}
                >
                  Tạo hợp đồng từ báo giá
                </Button>
              ))}

            {canCreatePo && (
              <Button
                variant="secondary"
                icon={<FilePlus2 className="h-4 w-4" />}
                disabled={mappedVariantGroups.length === 0 || isCreatingPo}
                onClick={openCreatePoModal}
                title={mappedVariantGroups.length === 0 ? 'Báo giá chưa có SKU nội bộ nào được map' : undefined}
              >
                Tạo PO lẻ (1 lần)
              </Button>
            )}

            <Button
              variant="secondary"
              icon={<CopyPlus className="h-4 w-4" />}
              disabled={isCloning}
              onClick={() => {
                if (sq.status === 'ACCEPTED') {
                  setIsCloneConfirmOpen(true)
                } else {
                  handleClone()
                }
              }}
            >
              Nhân bản (Thương lượng lại)
            </Button>

            {canArchive && (
              <Button
                variant="secondary"
                icon={<Archive className="h-4 w-4" />}
                disabled={isArchiving}
                onClick={handleArchive}
              >
                Lưu trữ
              </Button>
            )}
          </div>
        }
      />

      {sq.status === 'ACCEPTED' && !sq.lockedByPo && (
        <Notice tone="info" title="Bước tiếp theo sau khi chốt báo giá">
          Chọn <strong>Tạo hợp đồng từ báo giá</strong> để ký Hợp đồng nguyên tắc dài hạn (tải file ký → Chủ cửa hàng kích hoạt <code>ACTIVE</code> → gọi nhiều PO theo hợp đồng), hoặc chọn <strong>Tạo PO lẻ (1 lần)</strong> nếu chỉ mua 1 đợt không ký hợp đồng.
        </Notice>
      )}

      {sq.lockedByPo && (
        <Notice tone="warning" title="Báo giá đã bị khóa chỉnh sửa">
          <Lock className="mr-1 inline h-4 w-4" />
          Đã có đơn mua hàng (PO) xác nhận tham chiếu báo giá này. Bạn chỉ có thể Lưu trữ hoặc Nhân bản sang báo giá vòng mới.
        </Notice>
      )}

      {isDraft && sq.attachments.length === 0 && (
        <Notice tone="info" title="Cần tải tệp chứng từ gốc trước khi kích hoạt">
          Theo quy trình 2 lớp, hãy đính kèm file PDF/Excel/Ảnh chụp báo giá gốc của NCC bên dưới trước khi bấm &quot;Đối chiếu &amp; Kích hoạt&quot;.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <ManagementPanel headingId="sq-info" title="Thông tin báo giá & VAT">
          <div className="grid grid-cols-2 gap-4 p-5 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-aqs-ink-faint">Trạng thái</p>
              <div className="mt-1">
                <SupplierQuotationStatusBadge status={sq.status} expired={sq.expired} />
              </div>
            </div>
            <div>
              <p className="text-xs text-aqs-ink-faint">Ngày báo giá / Hết hạn</p>
              <p className="mt-1 font-semibold tabular-nums text-aqs-ink">
                {sq.quotationDate} → {sq.validUntil || 'Không giới hạn'}
              </p>
            </div>
            <div>
              <p className="text-xs text-aqs-ink-faint">Thuế VAT</p>
              <p className="mt-1 font-semibold text-aqs-ink">
                {sq.priceIncludesVat ? `Đã gồm VAT (${sq.vatRate ?? 0}%)` : 'Chưa gồm VAT'}
              </p>
            </div>
            <div>
              <p className="text-xs text-aqs-ink-faint">RFQ liên kết</p>
              <p className="mt-1 font-semibold text-aqs-ink">
                {sq.rfqCode ? (
                  <Link to={`/app/rfqs/${sq.rfqId}`} className="text-aqs-accent-hover hover:underline">
                    {sq.rfqCode}
                  </Link>
                ) : (
                  'Báo giá độc lập'
                )}
              </p>
            </div>
            <div>
              <p className="text-xs text-aqs-ink-faint">Thanh toán / Giao hàng</p>
              <p className="mt-1 text-aqs-ink">
                {sq.paymentTerms || '—'} {sq.leadTimeDays != null ? `· ${sq.leadTimeDays} ngày` : ''}
              </p>
            </div>
            <div>
              <p className="text-xs text-aqs-ink-faint">Người tạo / Chốt</p>
              <p className="mt-1 text-xs text-aqs-ink">
                Tạo: {sq.createdByName || '—'}
                {sq.acceptedByName ? ` · Chốt: ${sq.acceptedByName}` : ''}
              </p>
            </div>
          </div>
        </ManagementPanel>

        <ManagementPanel
          headingId="sq-attachments"
          title={`Tệp chứng từ gốc (${sq.attachments.length})`}
          description="Lưu trữ private trên MinIO (PNG, JPEG, WEBP, PDF, XLS, XLSX)."
        >
          <div className="space-y-3 p-5">
            {isDraft && !sq.lockedByPo && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.pdf,.xls,.xlsx"
                  className="hidden"
                  onChange={handleUploadFile}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Upload className="h-4 w-4" />}
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isUploading ? 'Đang tải lên...' : 'Tải lên file báo giá gốc'}
                </Button>
              </div>
            )}

            {sq.attachments.length === 0 ? (
              <p className="text-xs text-aqs-ink-faint">Chưa có tệp đính kèm nào.</p>
            ) : (
              <ul className="space-y-2">
                {sq.attachments.map((att) => (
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
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCompareModal({
                            mode: isDraft ? 'verify' : 'preview',
                            attachmentId: att.attachmentId,
                          })
                        }
                        className="rounded p-1 text-aqs-ink-muted hover:bg-aqs-accent-soft hover:text-aqs-accent-hover"
                        title="Xem & đối chiếu 2 bên"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadAttachment(att.attachmentId, att.fileName)}
                        className="rounded p-1 text-aqs-accent-hover hover:bg-aqs-accent-soft"
                        title="Tải xuống"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      {isDraft && !sq.lockedByPo && (
                        <button
                          type="button"
                          onClick={() =>
                            deleteAttachment({
                              id: sq.supplierQuotationId,
                              attachmentId: att.attachmentId,
                            })
                          }
                          className="rounded p-1 text-aqs-ink-muted hover:text-aqs-danger"
                          title="Xóa tệp"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </ManagementPanel>
      </div>

      <ManagementPanel
        headingId="sq-items-detail"
        title="Chi tiết dòng báo giá & Quy đổi giá kho"
        description="Hiển thị đơn giá theo ĐVT NCC và đơn giá quy đổi trước VAT trên 1 đơn vị tồn kho."
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-aqs-surface-subtle text-xs font-bold uppercase text-aqs-ink-muted">
              <tr>
                <th className="px-4 py-3">SKU nội bộ</th>
                <th className="px-4 py-3">Mã / Tên theo NCC</th>
                <th className="px-4 py-3">ĐVT &amp; Quy đổi</th>
                <th className="px-4 py-3 text-right">MOQ</th>
                <th className="px-4 py-3 text-right">Đơn giá NCC</th>
                <th className="px-4 py-3 text-right">Giá kho (trước VAT)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aqs-border bg-aqs-surface">
              {sq.items.map((it) => (
                <tr key={it.supplierQuotationItemId}>
                  <td className="px-4 py-3">
                    {it.variantId ? (
                      <div>
                        <CodeChip tone="accent">{it.internalSku}</CodeChip>
                        <p className="mt-0.5 text-xs text-aqs-ink-muted">
                          {it.internalProductName} ({it.internalUnit})
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-amber-700">Chưa map SKU</span>
                        {isDraft && !sq.lockedByPo && (
                          <div>
                            {mappingItemId === it.supplierQuotationItemId ? (
                              <div className="flex items-center gap-1">
                                <select
                                  value={mappingVariantId}
                                  onChange={(e) => setMappingVariantId(e.target.value)}
                                  className="h-7 rounded border border-aqs-border px-1.5 text-xs"
                                >
                                  <option value="">-- Chọn SKU --</option>
                                  {skuOptions.map((sku) => (
                                    <option key={sku.variantId} value={sku.variantId}>
                                      {sku.sku} · {sku.productName}
                                    </option>
                                  ))}
                                </select>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={!mappingVariantId || isMapping}
                                  onClick={handleSaveMapping}
                                >
                                  Lưu
                                </Button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setMappingItemId(it.supplierQuotationItemId)
                                  setMappingVariantId('')
                                }}
                                className="text-xs font-semibold text-aqs-accent-hover hover:underline"
                              >
                                + Gán SKU nội bộ
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-aqs-ink">{it.supplierItemName}</p>
                    {it.supplierItemCode && (
                      <p className="text-xs text-aqs-ink-faint">Mã hàng NCC: {it.supplierItemCode}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs tabular-nums">
                    <span>{it.uom}</span>
                    <span className="ml-1 text-aqs-ink-muted">(×{it.conversionFactor})</span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{it.minQty}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">
                    {formatUnitCostVnd(it.unitPrice)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-aqs-accent-hover">
                    {formatUnitCostVnd(it.convertedPreVatUnitCost)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ManagementPanel>

      {isPoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900">
                Tạo PO nháp từ báo giá {sq.quotationCode}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Hệ thống tự động chọn bậc giá theo MOQ và quy đổi về giá gốc trước VAT theo đơn vị tồn kho.
              </p>
            </div>

            <form onSubmit={handleSubmitCreatePo} className="space-y-4 p-6">
              {unmappedItems.length > 0 && (
                <Notice tone="warning" title={`${unmappedItems.length} dòng chưa map SKU nội bộ sẽ được bỏ qua`}>
                  {unmappedItems.map((u) => u.supplierItemName).join(', ')}
                </Notice>
              )}

              <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2 w-8 text-center">Chọn</th>
                      <th className="px-3 py-2">SKU / Sản phẩm</th>
                      <th className="px-3 py-2 text-right">Giá quy đổi min</th>
                      <th className="px-3 py-2 text-right w-32">Số lượng đặt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mappedVariantGroups.map((grp) => {
                      const state = poQuantities[grp.variantId] ?? {
                        checked: true,
                        qty: String(grp.defaultQty),
                      }
                      return (
                        <tr key={grp.variantId} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 text-center">
                            <input
                              type="checkbox"
                              checked={state.checked}
                              onChange={(e) =>
                                setPoQuantities((prev) => ({
                                  ...prev,
                                  [grp.variantId]: { ...state, checked: e.target.checked },
                                }))
                              }
                            />
                          </td>
                          <td className="px-3 py-2">
                            <span className="font-mono font-semibold text-slate-900">{grp.internalSku}</span>
                            <span className="ml-1.5 text-slate-600">{grp.internalProductName}</span>
                            {grp.tierCount > 1 && (
                              <span className="ml-1.5 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                                {grp.tierCount} bậc MOQ
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-medium tabular-nums text-sky-700">
                            {formatUnitCostVnd(grp.minTierPrice)}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                disabled={!state.checked}
                                value={state.qty}
                                onChange={(e) =>
                                  setPoQuantities((prev) => ({
                                    ...prev,
                                    [grp.variantId]: { ...state, qty: e.target.value },
                                  }))
                                }
                                className="w-20 rounded border border-slate-300 px-2 py-1 text-right tabular-nums disabled:bg-slate-100"
                              />
                              <span className="text-slate-400">{grp.internalUnit}</span>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ngày giao dự kiến (để trống nếu dùng lead time {sq.leadTimeDays ?? 'mặc định'})
                  </label>
                  <input
                    type="date"
                    value={poExpectedDate}
                    onChange={(e) => setPoExpectedDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ghi chú đơn mua hàng
                  </label>
                  <input
                    type="text"
                    value={poNote}
                    onChange={(e) => setPoNote(e.target.value)}
                    placeholder="Ghi chú giao hàng / thanh toán..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button type="button" variant="secondary" onClick={() => setIsPoModalOpen(false)}>
                  Hủy
                </Button>
                <Button type="submit" variant="primary" disabled={isCreatingPo}>
                  {isCreatingPo ? 'Đang tạo PO...' : 'Tạo PO nháp'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SupplierQuotationCompareModal
        isOpen={Boolean(compareModal)}
        quotation={sq}
        mode={compareModal?.mode ?? 'preview'}
        initialAttachmentId={compareModal?.attachmentId}
        canActivate={canActivate}
        isActivating={isVerifying}
        onClose={() => setCompareModal(null)}
        onEditDraft={() => {
          setCompareModal(null)
          navigate(`/app/supplier-quotations/${sq.supplierQuotationId}/edit`)
        }}
        onDownloadAttachment={handleDownloadAttachment}
        onConfirmActivate={handleVerifyActivate}
      />

      {isCloneConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận nhân bản báo giá đã chốt"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="border-b border-slate-100 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900">
                Xác nhận nhân bản để thương lượng lại
              </h3>
            </div>
            <div className="space-y-4 p-6">
              <Notice tone="warning" title={`Báo giá ${sq.quotationCode} hiện đang ở trạng thái Đã chốt`}>
                Nếu nhân bản để thương lượng lại, báo giá đã chốt này sẽ tự động chuyển sang trạng thái{' '}
                <strong>Đã lưu trữ (ARCHIVED)</strong> và không dùng để tạo Hợp đồng hay PO mới nữa. Bạn có muốn chuyển không?
              </Notice>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isCloning}
                  onClick={() => setIsCloneConfirmOpen(false)}
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={isCloning}
                  onClick={handleClone}
                >
                  {isCloning ? 'Đang xử lý...' : 'Đồng ý chuyển & Nhân bản'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ManagementPageShell>
  )
}
