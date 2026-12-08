import { useEffect, useState } from 'react'
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Paperclip,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { Notice } from '../../../shared/ui/Badge'
import { fetchAuthorizedBlob, fetchAuthorizedJson } from '../lib/authorizedFileDownload'
import { formatFileSize } from '../lib/quotationPricePreview'
import type { SupplierQuotationExcelPreview } from '../types/supplierQuotation.types'

export interface PreviewableAttachment {
  attachmentId: string
  fileName: string
  mimeType: string
  fileSize: number
  badgeLabel?: string
}

type PreviewKind = 'image' | 'pdf' | 'excel' | 'unsupported'

export function detectAttachmentPreviewKind(att: PreviewableAttachment | null): PreviewKind {
  if (!att) return 'unsupported'
  const mime = (att.mimeType || '').toLowerCase()
  const name = (att.fileName || '').toLowerCase()
  if (
    mime.startsWith('image/') ||
    name.endsWith('.png') ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.webp')
  ) {
    return 'image'
  }
  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return 'pdf'
  }
  if (
    mime === 'application/vnd.ms-excel' ||
    mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    name.endsWith('.xls') ||
    name.endsWith('.xlsx')
  ) {
    return 'excel'
  }
  return 'unsupported'
}

function getColumnLabel(index: number): string {
  let n = index
  let label = ''
  while (n >= 0) {
    label = String.fromCharCode((n % 26) + 65) + label
    n = Math.floor(n / 26) - 1
  }
  return label
}

interface AttachmentPreviewPaneProps {
  title: string
  attachments: PreviewableAttachment[]
  initialAttachmentId?: string | null
  buildDownloadPath: (attachmentId: string) => string
  buildExcelPreviewPath: (attachmentId: string) => string
  onDownloadAttachment: (attachmentId: string, fileName: string) => void
}

export function AttachmentPreviewPane({
  title,
  attachments,
  initialAttachmentId,
  buildDownloadPath,
  buildExcelPreviewPath,
  onDownloadAttachment,
}: AttachmentPreviewPaneProps) {
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<string | null>(
    initialAttachmentId ?? null,
  )
  const [selectedSheetIndex, setSelectedSheetIndex] = useState(0)
  const [imageZoomed, setImageZoomed] = useState(false)

  const [blobResult, setBlobResult] = useState<{
    attachmentId: string
    url: string | null
    error: string | null
  }>({ attachmentId: '', url: null, error: null })

  const [excelResult, setExcelResult] = useState<{
    attachmentId: string
    data: SupplierQuotationExcelPreview | null
    error: string | null
  }>({ attachmentId: '', data: null, error: null })

  const activeAttachment =
    attachments.find((a) => a.attachmentId === (selectedAttachmentId ?? initialAttachmentId)) ??
    attachments[0] ??
    null
  const activeAttachmentId = activeAttachment?.attachmentId ?? ''
  const previewKind = detectAttachmentPreviewKind(activeAttachment)
  const needsBlob = Boolean(activeAttachmentId) && (previewKind === 'image' || previewKind === 'pdf')
  const needsExcel = Boolean(activeAttachmentId) && previewKind === 'excel'

  useEffect(() => {
    if (!needsBlob || !activeAttachment) {
      return
    }
    let cancelled = false
    let createdUrl: string | null = null

    async function loadBlob() {
      try {
        const typedBlob = await fetchAuthorizedBlob(
          buildDownloadPath(activeAttachment!.attachmentId),
          activeAttachment!.mimeType,
        )
        createdUrl = URL.createObjectURL(typedBlob)
        if (cancelled) {
          URL.revokeObjectURL(createdUrl)
          return
        }
        setBlobResult({ attachmentId: activeAttachment!.attachmentId, url: createdUrl, error: null })
      } catch (err: any) {
        if (!cancelled) {
          setBlobResult({
            attachmentId: activeAttachment!.attachmentId,
            url: null,
            error: err?.message || 'Không thể tải tệp chứng từ để hiển thị xem trước.',
          })
        }
      }
    }

    loadBlob()
    return () => {
      cancelled = true
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [needsBlob, activeAttachment, buildDownloadPath])

  useEffect(() => {
    if (!needsExcel || !activeAttachment) {
      return
    }
    let cancelled = false

    async function loadExcel() {
      try {
        const data = await fetchAuthorizedJson<SupplierQuotationExcelPreview>(
          buildExcelPreviewPath(activeAttachment!.attachmentId),
        )
        if (!cancelled) {
          setExcelResult({ attachmentId: activeAttachment!.attachmentId, data, error: null })
        }
      } catch (err: any) {
        if (!cancelled) {
          setExcelResult({
            attachmentId: activeAttachment!.attachmentId,
            data: null,
            error: err?.message || 'Không đọc được file Excel để xem trước.',
          })
        }
      }
    }

    loadExcel()
    return () => {
      cancelled = true
    }
  }, [needsExcel, activeAttachment, buildExcelPreviewPath])

  const activeBlobUrl = blobResult.attachmentId === activeAttachmentId ? blobResult.url : null
  const activeBlobError = blobResult.attachmentId === activeAttachmentId ? blobResult.error : null
  const isBlobLoading = needsBlob && blobResult.attachmentId !== activeAttachmentId

  const activeExcelData = excelResult.attachmentId === activeAttachmentId ? excelResult.data : null
  const activeExcelError = excelResult.attachmentId === activeAttachmentId ? excelResult.error : null
  const isExcelLoading = needsExcel && excelResult.attachmentId !== activeAttachmentId

  const sheets = activeExcelData?.sheets ?? []
  const activeSheet = sheets[selectedSheetIndex] ?? sheets[0] ?? null
  const colCount = activeSheet
    ? Math.max(activeSheet.totalColumns, ...activeSheet.rows.map((r) => r.length), 1)
    : 0

  return (
    <div className="flex min-h-0 flex-col bg-slate-50/70">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-aqs-border bg-amber-50/70 px-4 py-2">
        <p className="text-xs font-bold uppercase tracking-wide text-amber-900">
          {title} ({attachments.length})
        </p>

        {activeAttachment && (
          <div className="flex flex-wrap items-center gap-1.5">
            {previewKind === 'image' && (
              <button
                type="button"
                onClick={() => setImageZoomed((z) => !z)}
                className="inline-flex items-center gap-1 rounded border border-aqs-border bg-white px-2 py-1 text-[11px] font-medium text-aqs-ink hover:bg-aqs-surface-subtle"
              >
                {imageZoomed ? (
                  <>
                    <ZoomOut className="h-3.5 w-3.5" /> Vừa khung
                  </>
                ) : (
                  <>
                    <ZoomIn className="h-3.5 w-3.5" /> Phóng to 100%
                  </>
                )}
              </button>
            )}
            {activeBlobUrl && (
              <a
                href={activeBlobUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded border border-aqs-border bg-white px-2 py-1 text-[11px] font-medium text-aqs-ink hover:bg-aqs-surface-subtle"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Mở tab mới
              </a>
            )}
            <button
              type="button"
              onClick={() =>
                onDownloadAttachment(activeAttachment.attachmentId, activeAttachment.fileName)
              }
              className="inline-flex items-center gap-1 rounded border border-aqs-border bg-white px-2 py-1 text-[11px] font-medium text-aqs-accent-hover hover:bg-aqs-surface-subtle"
            >
              <Download className="h-3.5 w-3.5" /> Tải về
            </button>
          </div>
        )}
      </div>

      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-1.5 border-b border-aqs-border bg-white px-4 py-2">
          {attachments.map((att) => {
            const isActive = att.attachmentId === activeAttachmentId
            const kind = detectAttachmentPreviewKind(att)
            const Icon =
              kind === 'excel' ? FileSpreadsheet : kind === 'image' ? ImageIcon : FileText
            return (
              <button
                key={att.attachmentId}
                type="button"
                onClick={() => {
                  setSelectedAttachmentId(att.attachmentId)
                  setSelectedSheetIndex(0)
                  setImageZoomed(false)
                }}
                className={`inline-flex max-w-xs items-center gap-1.5 rounded-control border px-2.5 py-1 text-xs transition ${
                  isActive
                    ? 'border-aqs-accent bg-aqs-accent-soft font-semibold text-aqs-accent-hover'
                    : 'border-aqs-border bg-aqs-surface text-aqs-ink-muted hover:text-aqs-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {att.badgeLabel && (
                  <span className="shrink-0 rounded bg-slate-200/80 px-1 py-0.5 text-[10px] font-bold text-slate-700">
                    {att.badgeLabel}
                  </span>
                )}
                <span className="truncate">{att.fileName}</span>
                <span className="shrink-0 text-[10px] opacity-75">
                  ({formatFileSize(att.fileSize)})
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto p-3">
        {!activeAttachment ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-xs text-aqs-ink-faint">
            <Paperclip className="mb-2 h-6 w-6" />
            Chưa có tệp chứng từ gốc nào được đính kèm.
          </div>
        ) : previewKind === 'image' ? (
          isBlobLoading ? (
            <div className="flex h-full items-center justify-center text-xs text-aqs-ink-muted">
              Đang tải ảnh chứng từ...
            </div>
          ) : activeBlobError ? (
            <Notice tone="danger" title="Không tải được ảnh xem trước">
              {activeBlobError}
            </Notice>
          ) : activeBlobUrl ? (
            <div className="flex min-h-full items-start justify-center">
              <img
                src={activeBlobUrl}
                alt={activeAttachment.fileName}
                className={
                  imageZoomed
                    ? 'max-w-none rounded border border-aqs-border bg-white shadow-sm'
                    : 'max-h-full max-w-full rounded border border-aqs-border bg-white object-contain shadow-sm'
                }
              />
            </div>
          ) : null
        ) : previewKind === 'pdf' ? (
          isBlobLoading ? (
            <div className="flex h-full items-center justify-center text-xs text-aqs-ink-muted">
              Đang tải file PDF...
            </div>
          ) : activeBlobError ? (
            <Notice tone="danger" title="Không tải được PDF xem trước">
              {activeBlobError}
            </Notice>
          ) : activeBlobUrl ? (
            <iframe
              src={activeBlobUrl}
              title={activeAttachment.fileName}
              className="h-full min-h-[460px] w-full rounded border border-aqs-border bg-white"
            />
          ) : null
        ) : previewKind === 'excel' ? (
          isExcelLoading ? (
            <div className="flex h-full items-center justify-center text-xs text-aqs-ink-muted">
              Đang đọc dữ liệu bảng tính Excel...
            </div>
          ) : activeExcelError || !activeExcelData ? (
            <Notice tone="danger" title="Không đọc được file Excel để xem trước">
              {activeExcelError || 'Vui lòng bấm Tải về để mở trực tiếp bằng Excel.'}
            </Notice>
          ) : (
            <div className="flex h-full flex-col gap-2">
              {sheets.length > 1 && (
                <div className="flex flex-wrap gap-1">
                  {sheets.map((s, idx) => (
                    <button
                      key={`${s.name}-${idx}`}
                      type="button"
                      onClick={() => setSelectedSheetIndex(idx)}
                      className={`rounded border px-2.5 py-1 text-xs ${
                        (sheets[selectedSheetIndex] ? selectedSheetIndex : 0) === idx
                          ? 'border-emerald-600 bg-emerald-50 font-semibold text-emerald-800'
                          : 'border-aqs-border bg-white text-aqs-ink-muted hover:text-aqs-ink'
                      }`}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}

              {activeSheet?.truncated && (
                <Notice tone="info" title="Đang hiển thị bản xem trước rút gọn">
                  Sheet có {activeSheet.totalRows} dòng; màn đối chiếu hiển thị tối đa 200 dòng × 30 cột đầu tiên.
                </Notice>
              )}

              {!activeSheet || activeSheet.rows.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded border border-aqs-border bg-white text-xs text-aqs-ink-faint">
                  Sheet này không có dữ liệu.
                </div>
              ) : (
                <div className="min-h-0 flex-1 overflow-auto rounded border border-aqs-border bg-white">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-100 text-[11px] font-semibold text-slate-600">
                      <tr>
                        <th className="w-10 border-b border-r border-slate-200 px-2 py-1 text-center">
                          #
                        </th>
                        {Array.from({ length: colCount }, (_, cIdx) => (
                          <th
                            key={cIdx}
                            className="min-w-[90px] border-b border-r border-slate-200 px-2 py-1 text-center"
                          >
                            {getColumnLabel(cIdx)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {activeSheet.rows.map((row, rIdx) => (
                        <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-50/80 font-semibold' : ''}>
                          <td className="border-b border-r border-slate-200 bg-slate-50 px-2 py-1 text-center text-[11px] text-slate-500 tabular-nums">
                            {rIdx + 1}
                          </td>
                          {Array.from({ length: colCount }, (_, cIdx) => (
                            <td
                              key={cIdx}
                              className="whitespace-pre-wrap border-b border-r border-slate-200 px-2 py-1 text-aqs-ink"
                            >
                              {row[cIdx] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-xs text-aqs-ink-muted">
            <p>Định dạng tệp này chưa hỗ trợ xem trước trực tiếp.</p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Download className="h-4 w-4" />}
              onClick={() =>
                onDownloadAttachment(activeAttachment.attachmentId, activeAttachment.fileName)
              }
            >
              Tải xuống để xem
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
