import { useRef, useState, type ChangeEvent } from 'react'
import { ExternalLink, FileText, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { normalizeApiError } from '../../../shared/api/apiError.ts'
import { Button } from '../../../shared/ui/Button.tsx'
import {
  useLazyFetchAccountingDocumentBlobQuery,
  useUploadAccountingDocumentMutation,
} from '../api/accountingDocumentApi.ts'

const MAX_BYTES = 5 * 1024 * 1024
const ACCEPTED_TYPES = '.pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp'

function extractStoredFileName(fileUrl: string): string | null {
  const match = fileUrl.match(/\/api\/v1\/finance\/documents\/([^/?#]+)$/)
  return match ? decodeURIComponent(match[1]) : null
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function AccountingDocumentViewButton({
  fileUrl,
  label = 'Xem tệp đính kèm',
}: {
  fileUrl: string
  label?: string
}) {
  const [fetchBlob, { isFetching }] = useLazyFetchAccountingDocumentBlobQuery()

  async function handleOpen() {
    const storedName = extractStoredFileName(fileUrl)
    if (!storedName) {
      window.open(fileUrl, '_blank', 'noopener,noreferrer')
      return
    }
    try {
      const blob = await fetchBlob(storedName).unwrap()
      const objectUrl = URL.createObjectURL(blob)
      window.open(objectUrl, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000)
    } catch (err) {
      toast.error(normalizeApiError(err).message)
    }
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      icon={<ExternalLink />}
      loading={isFetching}
      onClick={() => void handleOpen()}
    >
      {label}
    </Button>
  )
}

export function AccountingFileUploadField({
  id,
  value,
  onChange,
  disabled = false,
  placeholderLabel = 'Chọn tệp PDF hoặc ảnh từ máy tính (tối đa 5MB)',
}: {
  id: string
  value: string
  onChange: (fileUrl: string) => void
  disabled?: boolean
  placeholderLabel?: string
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [displayName, setDisplayName] = useState('')
  const [displaySize, setDisplaySize] = useState<number | undefined>(undefined)
  const [uploadDocument, { isLoading }] = useUploadAccountingDocumentMutation()

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (file.size > MAX_BYTES) {
      toast.error('Tệp vượt quá giới hạn tối đa 5MB.')
      return
    }

    try {
      const uploaded = await uploadDocument(file).unwrap()
      setDisplayName(uploaded.originalFileName || uploaded.fileName)
      setDisplaySize(uploaded.sizeBytes)
      onChange(uploaded.fileUrl)
      toast.success(`Đã tải lên tệp "${uploaded.originalFileName || uploaded.fileName}".`)
    } catch (err) {
      toast.error(normalizeApiError(err).message)
    }
  }

  function handleClear() {
    setDisplayName('')
    setDisplaySize(undefined)
    onChange('')
  }

  const labelShown = displayName || extractStoredFileName(value) || value

  return (
    <div className="mt-1 space-y-2">
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ACCEPTED_TYPES}
        disabled={disabled || isLoading}
        onChange={(e) => void handleFileChange(e)}
        className="sr-only"
      />

      {!value ? (
        <div className="flex flex-wrap items-center gap-2 rounded-control border border-dashed border-aqs-border-strong bg-aqs-surface-subtle px-3 py-2.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<Upload />}
            loading={isLoading}
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            {isLoading ? 'Đang tải lên...' : 'Chọn tệp từ máy tính'}
          </Button>
          <span className="text-xs text-aqs-ink-faint">{placeholderLabel}</span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-aqs-border bg-aqs-surface-subtle px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-aqs-accent" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-aqs-ink" title={labelShown}>
                {labelShown}
              </p>
              {displaySize ? (
                <p className="text-[11px] text-aqs-ink-faint">{formatFileSize(displaySize)}</p>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <AccountingDocumentViewButton fileUrl={value} label="Xem tệp" />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<Upload />}
              loading={isLoading}
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              Đổi tệp
            </Button>
            <Button
              type="button"
              variant="quiet"
              size="sm"
              icon={<Trash2 />}
              disabled={disabled || isLoading}
              onClick={handleClear}
              aria-label="Xóa tệp đính kèm"
            >
              Xóa
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
