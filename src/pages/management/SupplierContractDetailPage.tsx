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
  FilePlus2,
  Paperclip,
  ShoppingCart,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
} from '../../shared/ui/ManagementPage'
import { Button } from '../../shared/ui/Button'
import { CodeChip, Notice, StatusBadge } from '../../shared/ui/Badge'
import { useAuth } from '../../features/iam/hooks/useAuth'
import {
  useActivateSupplierContractMutation,
  useArchiveSupplierContractDraftMutation,
  useCreateContractAmendmentMutation,
  useCreateContractNewVersionMutation,
  useDeleteContractAttachmentMutation,
  useDeleteSupplierContractDraftMutation,
  useGetSupplierContractDetailQuery,
  useGetSupplierContractUsageQuery,
  useListContractAmendmentsQuery,
  useTerminateSupplierContractMutation,
  useUploadContractAttachmentMutation,
} from '../../features/purchasing/api/supplierContractApi'
import { SupplierContractStatusBadge } from '../../features/purchasing/components/SupplierContractStatusBadge'
import { SupplierContractCompareModal } from '../../features/purchasing/components/SupplierContractCompareModal'
import { CreatePoFromContractModal } from '../../features/purchasing/components/CreatePoFromContractModal'
import { PurchaseOrderStatusBadge } from '../../features/purchasing/components/PurchaseOrderStatusBadge'
import type { PurchaseOrderStatus } from '../../features/purchasing/types/purchaseOrder.types'
import {
  formatContractPaymentSummary,
  type ContractAmendmentField,
} from '../../features/purchasing/types/supplierContract.types'
import { triggerAuthorizedFileDownload } from '../../features/purchasing/lib/authorizedFileDownload'
import { formatFileSize, formatUnitCostVnd } from '../../features/purchasing/lib/quotationPricePreview'

type DetailTab = 'INFO' | 'USAGE' | 'AMENDMENTS' | 'ATTACHMENTS'

export function SupplierContractDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const isShopOwner = (user?.roles ?? []).some((r) => r === 'SHOP_OWNER' || r === 'ROLE_SHOP_OWNER')

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [uploadKind, setUploadKind] = useState<'CONTRACT' | 'AMENDMENT'>('CONTRACT')
  const [activeTab, setActiveTab] = useState<DetailTab>('INFO')
  const [compareModal, setCompareModal] = useState<{
    mode: 'verify' | 'preview'
    attachmentId?: string | null
  } | null>(null)
  const [isCreatePoOpen, setIsCreatePoOpen] = useState(false)

  const [isTerminateOpen, setIsTerminateOpen] = useState(false)
  const [terminateReason, setTerminateReason] = useState('')
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false)

  const [amdField, setAmdField] = useState<ContractAmendmentField>('EFFECTIVE_TO')
  const [amdItemId, setAmdItemId] = useState('')
  const [amdNewTo, setAmdNewTo] = useState('')
  const [amdNewCap, setAmdNewCap] = useState('')
  const [amdNewQty, setAmdNewQty] = useState('')
  const [amdReason, setAmdReason] = useState('')

  const { data: contract, isLoading, isError } = useGetSupplierContractDetailQuery(id ?? '', {
    skip: !id,
  })
  const { data: amendments = [] } = useListContractAmendmentsQuery(id ?? '', {
    skip: !id,
  })
  const { data: usage } = useGetSupplierContractUsageQuery(id ?? '', {
    skip: !id || !contract || contract.status === 'DRAFT',
  })

  const [activateContract, { isLoading: isActivating }] = useActivateSupplierContractMutation()
  const [archiveDraft, { isLoading: isArchivingDraft }] = useArchiveSupplierContractDraftMutation()
  const [deleteDraft, { isLoading: isDeletingDraft }] = useDeleteSupplierContractDraftMutation()
  const [terminateContract, { isLoading: isTerminating }] = useTerminateSupplierContractMutation()
  const [createNewVersion, { isLoading: isCloning }] = useCreateContractNewVersionMutation()
  const [createAmendment, { isLoading: isAmending }] = useCreateContractAmendmentMutation()
  const [uploadAttachment, { isLoading: isUploading }] = useUploadContractAttachmentMutation()
  const [deleteAttachment] = useDeleteContractAttachmentMutation()

  if (isLoading) {
    return (
      <ManagementPageShell>
        <div className="p-8 text-center text-sm text-aqs-ink-muted">Đang tải chi tiết hợp đồng...</div>
      </ManagementPageShell>
    )
  }

  if (isError || !contract) {
    return (
      <ManagementPageShell>
        <Notice tone="danger" title="Không tìm thấy hợp đồng nguyên tắc">
          Hợp đồng không tồn tại hoặc bạn không có quyền truy cập.
        </Notice>
        <div className="mt-4">
          <Link to="/app/supplier-contracts" className="text-sm font-semibold text-aqs-accent-hover hover:underline">
            ← Quay lại danh sách hợp đồng
          </Link>
        </div>
      </ManagementPageShell>
    )
  }

  const isDraft = contract.status === 'DRAFT'
  const isActive = contract.status === 'ACTIVE'
  const signedContractFiles = contract.attachments.filter((a) => a.kind === 'CONTRACT')
  const canActivate = isShopOwner && isDraft && signedContractFiles.length > 0 && contract.items.length > 0

  const handleActivate = async (payload: { contractNo: string; signedDate: string }) => {
    try {
      const res = await activateContract({
        id: contract.supplierContractId,
        version: contract.version,
        contractNo: payload.contractNo,
        signedDate: payload.signedDate,
      }).unwrap()
      setCompareModal(null)
      const warnMsg =
        res.affectedDraftPoCodes.length > 0
          ? ` Lưu ý PO nháp cũ bị ảnh hưởng: ${res.affectedDraftPoCodes.join(', ')}`
          : ''
      toast.success(`Đã kích hoạt hợp đồng ${res.contractCode}.${warnMsg}`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Kích hoạt hợp đồng thất bại')
    }
  }

  const handleArchiveDraft = async () => {
    try {
      await archiveDraft({
        id: contract.supplierContractId,
        version: contract.version,
        reason: 'Bỏ dở bản nháp hợp đồng',
      }).unwrap()
      toast.success(`Đã lưu trữ hợp đồng nháp ${contract.contractCode}.`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể lưu trữ bản nháp')
    }
  }

  const handleDeleteDraft = async () => {
    try {
      await deleteDraft(contract.supplierContractId).unwrap()
      setIsDeleteConfirmOpen(false)
      toast.success(`Đã xóa vĩnh viễn hợp đồng nháp ${contract.contractCode}.`)
      navigate('/app/supplier-contracts')
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể xóa bản nháp')
    }
  }

  const handleNewVersion = async () => {
    try {
      const next = await createNewVersion(contract.supplierContractId).unwrap()
      toast.success(`Đã tạo phiên bản nháp mới ${next.contractCode} (số HĐ văn bản để trống).`)
      navigate(`/app/supplier-contracts/${next.supplierContractId}/edit`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể tạo phiên bản mới')
    }
  }

  const handleTerminate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!terminateReason.trim()) {
      toast.error('Vui lòng nhập lý do chấm dứt hợp đồng')
      return
    }
    try {
      await terminateContract({
        id: contract.supplierContractId,
        version: contract.version,
        reason: terminateReason.trim(),
      }).unwrap()
      setIsTerminateOpen(false)
      setTerminateReason('')
      toast.success(`Đã chấm dứt hợp đồng ${contract.contractCode}.`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Chấm dứt hợp đồng thất bại')
    }
  }

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      await uploadAttachment({
        id: contract.supplierContractId,
        kind: uploadKind,
        file,
      }).unwrap()
      toast.success(`Đã tải lên tệp "${file.name}"`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Tải tệp thất bại')
    }
  }

  const handleDownloadAttachment = async (attachmentId: string, fileName: string) => {
    try {
      await triggerAuthorizedFileDownload(
        `/purchasing/supplier-contracts/${contract.supplierContractId}/attachments/${attachmentId}/download`,
        fileName,
      )
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải tệp hợp đồng')
    }
  }

  const handleSubmitAmendment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!amdReason.trim()) {
      toast.error('Bắt buộc nhập lý do lập phụ lục')
      return
    }
    try {
      await createAmendment({
        id: contract.supplierContractId,
        body: {
          version: contract.version,
          fieldName: amdField,
          supplierContractItemId: amdField === 'ITEM_CONTRACT_QTY' ? amdItemId || undefined : undefined,
          newEffectiveTo: amdField === 'EFFECTIVE_TO' ? amdNewTo || undefined : undefined,
          newMaxTotalAmount: amdField === 'MAX_TOTAL_AMOUNT' ? Number(amdNewCap) : undefined,
          newContractQty: amdField === 'ITEM_CONTRACT_QTY' ? Number(amdNewQty) : undefined,
          reason: amdReason.trim(),
        },
      }).unwrap()
      setAmdReason('')
      toast.success('Đã lập phụ lục hợp đồng và ghi nhật ký thay đổi!')
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Lập phụ lục thất bại')
    }
  }

  const formatMoney = (val?: number | null) =>
    val == null ? 'Không giới hạn' : `${new Intl.NumberFormat('vi-VN').format(val)} đ`

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title={`Hợp đồng ${contract.contractCode}`}
        description={`Nhà cung cấp: ${contract.supplierName || '—'}${contract.contractNo ? ` · Số HĐ: ${contract.contractNo}` : ''}`}
        group="Kho vận & Cung ứng"
        breadcrumb={contract.contractCode}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              icon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => navigate('/app/supplier-contracts')}
            >
              Danh sách
            </Button>

            {isDraft && (
              <>
                <Button
                  variant="secondary"
                  icon={<Edit className="h-4 w-4" />}
                  onClick={() => navigate(`/app/supplier-contracts/${contract.supplierContractId}/edit`)}
                >
                  Sửa bản nháp
                </Button>
                <Button
                  variant="secondary"
                  icon={<Archive className="h-4 w-4" />}
                  disabled={isArchivingDraft}
                  onClick={handleArchiveDraft}
                >
                  {isArchivingDraft ? 'Đang lưu trữ...' : 'Lưu trữ nháp'}
                </Button>
                <Button
                  variant="secondary"
                  icon={<Trash2 className="h-4 w-4" />}
                  disabled={isDeletingDraft}
                  onClick={() => setIsDeleteConfirmOpen(true)}
                >
                  Xóa nháp
                </Button>
              </>
            )}

            {isDraft && isShopOwner && (
              <Button
                variant="primary"
                icon={<CheckCircle2 className="h-4 w-4" />}
                disabled={!canActivate || isActivating}
                onClick={() =>
                  setCompareModal({
                    mode: 'verify',
                    attachmentId: signedContractFiles[0]?.attachmentId,
                  })
                }
                title={signedContractFiles.length === 0 ? 'Cần tải lên ít nhất 1 file hợp đồng đã ký' : undefined}
              >
                Đối chiếu &amp; Kích hoạt
              </Button>
            )}

            {contract.effectiveStatus === 'EFFECTIVE' ? (
              <Button
                variant="primary"
                icon={<ShoppingCart className="h-4 w-4" />}
                onClick={() => setIsCreatePoOpen(true)}
              >
                Tạo PO theo hợp đồng
              </Button>
            ) : (
              <span
                title="Chỉ được tạo PO khi hợp đồng đã kích hoạt (ACTIVE) và nằm trong kỳ hạn hiệu lực"
                className="inline-flex h-9 items-center gap-1.5 rounded-control border border-aqs-border bg-aqs-surface-subtle px-3 text-xs font-medium text-aqs-ink-muted"
              >
                Chưa thể đặt PO (HĐ chưa hiệu lực)
              </span>
            )}

            {!isDraft && (
              <Button
                variant="secondary"
                icon={<CopyPlus className="h-4 w-4" />}
                disabled={isCloning}
                onClick={handleNewVersion}
              >
                Phiên bản mới (Đổi giá)
              </Button>
            )}

            {isActive && isShopOwner && (
              <Button
                variant="secondary"
                icon={<XCircle className="h-4 w-4" />}
                onClick={() => setIsTerminateOpen(true)}
              >
                Chấm dứt HĐ
              </Button>
            )}
          </div>
        }
      />

      {isDraft && signedContractFiles.length === 0 && (
        <Notice tone="info" title="Cần tải bản hợp đồng đã ký (kind = CONTRACT) trước khi kích hoạt">
          Chuyển sang tab <strong>Tệp đính kèm</strong> hoặc bấm nút tải file bên dưới để upload bản hợp đồng đã ký trước khi Chủ cửa hàng bấm Kích hoạt.
        </Notice>
      )}

      {!isShopOwner && isDraft && (
        <Notice tone="warning" title="Quyền kích hoạt thuộc Chủ cửa hàng (SHOP_OWNER)">
          Kế toán có thể soạn nháp và upload file hợp đồng ký, nhưng chỉ Chủ cửa hàng mới được kích hoạt, chấm dứt hoặc lập phụ lục.
        </Notice>
      )}

      {contract.skippedMessages.length > 0 && (
        <Notice tone="info" title="Lưu ý chuyển đổi từ báo giá">
          <ul className="list-disc pl-4 text-xs">
            {contract.skippedMessages.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Notice>
      )}

      <div className="flex flex-wrap gap-2 border-b border-aqs-border pb-2">
        {(
          [
            { key: 'INFO', label: `Thông tin & Dòng giá (${contract.items.length})` },
            { key: 'USAGE', label: `Tiến độ & PO phát sinh (${usage?.purchaseOrders.length ?? 0})` },
            { key: 'AMENDMENTS', label: `Phụ lục (${amendments.length})` },
            { key: 'ATTACHMENTS', label: `Tệp đính kèm (${contract.attachments.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-control px-3 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === tab.key
                ? 'bg-aqs-accent text-white'
                : 'bg-aqs-surface-subtle text-aqs-ink-muted hover:text-aqs-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'USAGE' && (
        <div className="space-y-5">
          {!usage ? (
            <ManagementPanel headingId="sc-usage-empty" title="Tiến độ tiêu thụ hợp đồng">
              <div className="p-6 text-sm text-aqs-ink-muted">
                {isDraft
                  ? 'Hợp đồng đang ở trạng thái Nháp nên chưa có số liệu tiêu thụ hoặc PO phát sinh.'
                  : 'Đang tải dữ liệu tiến độ tiêu thụ...'}
              </div>
            </ManagementPanel>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-aqs-border bg-white p-4 shadow-sm">
                  <p className="text-xs text-aqs-ink-faint">
                    {usage.maxTotalAmount != null ? 'Hạn mức tổng tiền hợp đồng' : 'Giá trị cam kết ước tính'}
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-aqs-ink">
                    {formatMoney(usage.maxTotalAmount ?? usage.contractValue)}
                  </p>
                </div>
                <div className="rounded-xl border border-aqs-border bg-white p-4 shadow-sm">
                  <p className="text-xs text-aqs-ink-faint">Đã tiêu thụ (CONFIRMED+)</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-sky-700">
                    {formatMoney(usage.consumedAmount)}
                  </p>
                  {usage.valueProgressPercent != null && (
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-sky-600"
                          style={{ width: `${Math.min(100, usage.valueProgressPercent)}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-600">
                        {usage.valueProgressPercent}%
                      </span>
                    </div>
                  )}
                </div>
                <div className="rounded-xl border border-aqs-border bg-white p-4 shadow-sm">
                  <p className="text-xs text-aqs-ink-faint">Hạn mức tiền còn lại</p>
                  <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
                    {usage.remainingAmount != null ? formatMoney(usage.remainingAmount) : 'Không giới hạn'}
                  </p>
                </div>
              </div>

              <ManagementPanel headingId="sc-usage-skus" title="Tiến độ theo từng SKU">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-aqs-surface-subtle text-xs font-bold uppercase text-aqs-ink-muted">
                      <tr>
                        <th className="px-4 py-3">SKU</th>
                        <th className="px-4 py-3 text-right">Đơn giá kho</th>
                        <th className="px-4 py-3 text-right">SL cam kết</th>
                        <th className="px-4 py-3 text-right">Đã tiêu thụ</th>
                        <th className="px-4 py-3 text-right">Còn lại</th>
                        <th className="px-4 py-3 text-center w-44">Tiến độ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-aqs-border-subtle">
                      {usage.skuProgress.map((row) => {
                        const pct = row.progressPercent != null ? Math.min(100, row.progressPercent) : null
                        return (
                          <tr key={row.supplierContractItemId}>
                            <td className="px-4 py-3">
                              <div className="font-mono text-xs font-semibold text-aqs-ink">
                                {row.internalSku || '—'}
                              </div>
                              <div className="text-xs text-aqs-ink-faint">{row.internalProductName}</div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs">
                              {formatUnitCostVnd(row.convertedPreVatUnitCost)}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              {row.contractQty != null ? `${row.contractQty} ${row.internalUnit || ''}` : 'Không giới hạn'}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums text-sky-700">
                              {row.consumedQty}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">
                              {row.remainingQty != null ? row.remainingQty : '—'}
                            </td>
                            <td className="px-4 py-3">
                              {pct != null ? (
                                <div className="flex items-center gap-2">
                                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                      className={`h-full rounded-full ${pct >= 100 ? 'bg-emerald-500' : 'bg-sky-500'}`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span className="w-11 text-right font-mono text-xs text-slate-600">
                                    {row.progressPercent}%
                                  </span>
                                </div>
                              ) : (
                                <span className="block text-center text-xs text-aqs-ink-faint">—</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </ManagementPanel>

              <ManagementPanel headingId="sc-usage-pos" title="Danh sách PO phát sinh từ hợp đồng">
                {usage.purchaseOrders.length === 0 ? (
                  <div className="p-6 text-center text-sm text-aqs-ink-muted">
                    Chưa có đơn mua hàng nào được tạo từ hợp đồng này.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-aqs-surface-subtle text-xs font-bold uppercase text-aqs-ink-muted">
                        <tr>
                          <th className="px-4 py-3">Mã PO</th>
                          <th className="px-4 py-3">Trạng thái</th>
                          <th className="px-4 py-3 text-right">Giá trị tính vào hạn mức (trước VAT)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-aqs-border-subtle">
                        {usage.purchaseOrders.map((poRow) => (
                          <tr key={poRow.purchaseOrderId}>
                            <td className="px-4 py-3 font-mono font-semibold">
                              <Link
                                to={`/app/purchase-orders/${poRow.purchaseOrderId}`}
                                className="text-sky-600 hover:underline"
                              >
                                {poRow.poCode}
                              </Link>
                            </td>
                            <td className="px-4 py-3">
                              <PurchaseOrderStatusBadge status={poRow.status as PurchaseOrderStatus} />
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                              {formatMoney(poRow.countedAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </ManagementPanel>
            </>
          )}
        </div>
      )}

      {activeTab === 'INFO' && (
        <div className="space-y-5">
          <ManagementPanel headingId="sc-detail-info" title="Thông tin hợp đồng & Điều khoản">
            <div className="grid grid-cols-2 gap-4 p-5 text-sm sm:grid-cols-4">
              <div>
                <p className="text-xs text-aqs-ink-faint">Trạng thái hiệu lực</p>
                <div className="mt-1">
                  <SupplierContractStatusBadge effectiveStatus={contract.effectiveStatus} />
                </div>
              </div>
              <div>
                <p className="text-xs text-aqs-ink-faint">Kỳ hạn hiệu lực</p>
                <p className="mt-1 font-semibold tabular-nums text-aqs-ink">
                  {contract.effectiveFrom} → {contract.effectiveTo}
                </p>
              </div>
              <div>
                <p className="text-xs text-aqs-ink-faint">Cam kết lấy hàng</p>
                <div className="mt-1">
                  <StatusBadge tone={contract.commitmentType === 'COMMITTED' ? 'accent' : 'neutral'}>
                    {contract.commitmentType === 'COMMITTED' ? 'Cam kết lấy đủ SL' : 'Lấy linh hoạt'}
                  </StatusBadge>
                </div>
              </div>
              <div>
                <p className="text-xs text-aqs-ink-faint">Thanh toán</p>
                <p className="mt-1 font-medium text-aqs-ink">
                  {formatContractPaymentSummary(
                    contract.paymentType,
                    contract.paymentDays,
                    contract.paymentDueDate,
                  )}
                </p>
              </div>
              <div>
                <p className="text-xs text-aqs-ink-faint">Thuế VAT</p>
                <p className="mt-1 text-aqs-ink">
                  {contract.priceIncludesVat ? `Đã gồm VAT (${contract.vatRate ?? 0}%)` : 'Chưa gồm VAT'}
                </p>
              </div>
              <div>
                <p className="text-xs text-aqs-ink-faint">Hạn mức tổng tiền</p>
                <p className="mt-1 font-semibold tabular-nums text-aqs-ink">
                  {formatMoney(contract.maxTotalAmount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-aqs-ink-faint">Nguồn báo giá / Phiên bản trước</p>
                <div className="mt-1 space-y-0.5 text-xs">
                  {contract.sourceQuotationCode && contract.sourceQuotationId ? (
                    <Link
                      to={`/app/supplier-quotations/${contract.sourceQuotationId}`}
                      className="block font-semibold text-aqs-accent-hover hover:underline"
                    >
                      Từ báo giá: {contract.sourceQuotationCode}
                    </Link>
                  ) : (
                    <span>Ký trực tiếp</span>
                  )}
                  {contract.previousContractId && (
                    <Link
                      to={`/app/supplier-contracts/${contract.previousContractId}`}
                      className="block text-aqs-ink-muted hover:underline"
                    >
                      Xem phiên bản cũ →
                    </Link>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs text-aqs-ink-faint">Phê duyệt / Chấm dứt</p>
                <p className="mt-1 text-xs text-aqs-ink">
                  Tạo: {contract.createdByName || '—'}
                  {contract.verifiedByName ? ` · Duyệt: ${contract.verifiedByName}` : ''}
                  {contract.terminateReason ? ` · Chấm dứt: ${contract.terminateReason}` : ''}
                </p>
              </div>
            </div>
          </ManagementPanel>

          <ManagementPanel headingId="sc-detail-items" title="Bảng giá cố định theo SKU">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-aqs-surface-subtle text-xs font-bold uppercase text-aqs-ink-muted">
                  <tr>
                    <th className="px-4 py-3">SKU nội bộ</th>
                    <th className="px-4 py-3">Mã / Tên theo HĐ</th>
                    <th className="px-4 py-3">ĐVT &amp; QĐ</th>
                    <th className="px-4 py-3 text-right">Đơn giá HĐ</th>
                    <th className="px-4 py-3 text-right">Giá kho (trước VAT)</th>
                    <th className="px-4 py-3 text-right">SL cam kết / trần</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aqs-border bg-aqs-surface">
                  {contract.items.map((it) => (
                    <tr key={it.supplierContractItemId}>
                      <td className="px-4 py-3">
                        <CodeChip tone="accent">{it.internalSku || '—'}</CodeChip>
                        <p className="mt-0.5 text-xs text-aqs-ink-muted">
                          {it.internalProductName} ({it.internalUnit})
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-medium text-aqs-ink">{it.supplierItemName || '—'}</p>
                        {it.supplierItemCode && (
                          <p className="text-aqs-ink-faint">Mã hàng NCC: {it.supplierItemCode}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        {it.uom} (×{it.conversionFactor})
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums">
                        {formatUnitCostVnd(it.unitPrice)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-aqs-accent-hover">
                        {formatUnitCostVnd(it.convertedPreVatUnitCost)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {it.contractQty != null ? it.contractQty : 'Không giới hạn'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ManagementPanel>
        </div>
      )}

      {activeTab === 'AMENDMENTS' && (
        <div className="space-y-5">
          {isActive && isShopOwner && (
            <ManagementPanel headingId="sc-amd-form" title="Lập phụ lục điều chỉnh (SHOP_OWNER)">
              <form onSubmit={handleSubmitAmendment} className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">Loại phụ lục</label>
                  <select
                    value={amdField}
                    onChange={(e) => setAmdField(e.target.value as ContractAmendmentField)}
                    className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm"
                  >
                    <option value="EFFECTIVE_TO">Gia hạn ngày hết hiệu lực</option>
                    <option value="MAX_TOTAL_AMOUNT">Tăng / đặt hạn mức tiền</option>
                    <option value="ITEM_CONTRACT_QTY">Điều chỉnh SL cam kết dòng SKU</option>
                  </select>
                </div>

                {amdField === 'EFFECTIVE_TO' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">Ngày hết hạn mới</label>
                    <input
                      type="date"
                      value={amdNewTo}
                      onChange={(e) => setAmdNewTo(e.target.value)}
                      className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm"
                    />
                  </div>
                )}

                {amdField === 'MAX_TOTAL_AMOUNT' && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">Hạn mức mới (đ)</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={amdNewCap}
                      onChange={(e) => setAmdNewCap(e.target.value)}
                      className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm tabular-nums"
                    />
                  </div>
                )}

                {amdField === 'ITEM_CONTRACT_QTY' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">Dòng SKU</label>
                      <select
                        value={amdItemId}
                        onChange={(e) => setAmdItemId(e.target.value)}
                        className="h-9 w-full rounded-control border border-aqs-border bg-aqs-surface px-3 text-sm"
                      >
                        <option value="">-- Chọn SKU --</option>
                        {contract.items.map((it) => (
                          <option key={it.supplierContractItemId} value={it.supplierContractItemId}>
                            {it.internalSku} (hiện: {it.contractQty ?? 'KGH'})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">SL mới</label>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={amdNewQty}
                        onChange={(e) => setAmdNewQty(e.target.value)}
                        className="h-9 w-full rounded-control border border-aqs-border px-3 text-sm tabular-nums"
                      />
                    </div>
                  </>
                )}

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-aqs-ink-muted">Lý do phụ lục (*)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={amdReason}
                      onChange={(e) => setAmdReason(e.target.value)}
                      placeholder="VD: Hai bên ký phụ lục gia hạn thêm 6 tháng..."
                      className="h-9 flex-1 rounded-control border border-aqs-border px-3 text-sm"
                    />
                    <Button type="submit" variant="primary" icon={<FilePlus2 className="h-4 w-4" />} disabled={isAmending}>
                      {isAmending ? 'Đang lưu...' : 'Ghi phụ lục'}
                    </Button>
                  </div>
                </div>
              </form>
            </ManagementPanel>
          )}

          <ManagementPanel headingId="sc-amd-history" title="Lịch sử phụ lục hợp đồng">
            {amendments.length === 0 ? (
              <p className="p-5 text-xs text-aqs-ink-faint">Chưa có phụ lục điều chỉnh nào.</p>
            ) : (
              <ul className="divide-y divide-aqs-border">
                {amendments.map((a) => (
                  <li key={a.amendmentId} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                    <div>
                      <span className="font-bold text-aqs-ink">{a.fieldName}</span>:{' '}
                      <span className="text-aqs-ink-muted">{a.oldValue || 'Không giới hạn'}</span> →{' '}
                      <span className="font-semibold text-aqs-accent-hover">{a.newValue}</span>
                      <p className="mt-0.5 text-aqs-ink-muted">Lý do: {a.reason}</p>
                    </div>
                    <div className="text-right text-[11px] text-aqs-ink-faint">
                      <div>{a.createdByName || '—'}</div>
                      <div>{new Date(a.createdAt).toLocaleString('vi-VN')}</div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ManagementPanel>
        </div>
      )}

      {activeTab === 'ATTACHMENTS' && (
        <ManagementPanel
          headingId="sc-files"
          title={`Tệp hợp đồng & phụ lục (${contract.attachments.length})`}
          description="Lưu trữ private trên MinIO (PDF, Excel, Ảnh chụp ≤ 10MB)."
        >
          <div className="space-y-4 p-5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.pdf,.xls,.xlsx"
              className="hidden"
              onChange={handleUploadFile}
            />
            <div className="flex flex-wrap gap-2">
              {isDraft && (
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Upload className="h-4 w-4" />}
                  disabled={isUploading}
                  onClick={() => {
                    setUploadKind('CONTRACT')
                    fileInputRef.current?.click()
                  }}
                >
                  {isUploading ? 'Đang tải...' : 'Tải lên bản hợp đồng ký (CONTRACT)'}
                </Button>
              )}
              {isActive && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Upload className="h-4 w-4" />}
                  disabled={isUploading}
                  onClick={() => {
                    setUploadKind('AMENDMENT')
                    fileInputRef.current?.click()
                  }}
                >
                  {isUploading ? 'Đang tải...' : 'Tải lên file phụ lục (AMENDMENT)'}
                </Button>
              )}
            </div>

            {contract.attachments.length === 0 ? (
              <p className="text-xs text-aqs-ink-faint">Chưa có tệp đính kèm nào.</p>
            ) : (
              <ul className="space-y-2">
                {contract.attachments.map((att) => (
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
                        {formatFileSize(att.fileSize)} · Tải lên: {att.uploadedByName || '—'}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCompareModal({
                            mode: isDraft && isShopOwner ? 'verify' : 'preview',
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
                      {isDraft && att.kind === 'CONTRACT' && (
                        <button
                          type="button"
                          onClick={() =>
                            deleteAttachment({
                              id: contract.supplierContractId,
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
      )}

      {isTerminateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleTerminate}
            className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">
              Chấm dứt hợp đồng {contract.contractCode}
            </h3>
            <p className="text-xs text-slate-500">
              Các đơn PO đã Confirm trước đó vẫn được nhập kho bình thường; PO còn ở trạng thái Nháp sẽ không thể Confirm thêm.
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Lý do chấm dứt <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                value={terminateReason}
                onChange={(e) => setTerminateReason(e.target.value)}
                placeholder="Nhập lý do chấm dứt hợp đồng..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setIsTerminateOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" variant="primary" disabled={isTerminating}>
                {isTerminating ? 'Đang xử lý...' : 'Xác nhận chấm dứt'}
              </Button>
            </div>
          </form>
        </div>
      )}
      {isCreatePoOpen && (
        <CreatePoFromContractModal
          isOpen={isCreatePoOpen}
          supplierContractId={contract.supplierContractId}
          onClose={() => setIsCreatePoOpen(false)}
        />
      )}

      <SupplierContractCompareModal
        isOpen={Boolean(compareModal)}
        contract={contract}
        mode={compareModal?.mode ?? 'preview'}
        initialAttachmentId={compareModal?.attachmentId}
        canActivate={canActivate}
        isActivating={isActivating}
        onClose={() => setCompareModal(null)}
        onEditDraft={() => {
          setCompareModal(null)
          navigate(`/app/supplier-contracts/${contract.supplierContractId}/edit`)
        }}
        onDownloadAttachment={handleDownloadAttachment}
        onConfirmActivate={handleActivate}
      />

      {isDeleteConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Xác nhận xóa hợp đồng nháp"
        >
          <div className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">
              Xóa hợp đồng nháp {contract.contractCode}?
            </h3>
            <p className="text-xs text-slate-600">
              Hợp đồng nháp chưa phát sinh dữ liệu liên kết sẽ bị xóa vĩnh viễn cùng các tệp đính kèm. Nếu muốn giữ lại lịch sử tham khảo, bạn có thể chọn <strong>Lưu trữ nháp</strong> thay vì xóa.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                disabled={isDeletingDraft}
                onClick={() => setIsDeleteConfirmOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={isDeletingDraft}
                onClick={handleDeleteDraft}
              >
                {isDeletingDraft ? 'Đang xóa...' : 'Xác nhận xóa hẳn'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </ManagementPageShell>
  )
}
