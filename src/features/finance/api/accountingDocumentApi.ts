import { baseApi } from '../../../shared/api/baseApi.ts'
import type { ApiResponse } from '../../../shared/api/types.ts'

export interface AccountingDocumentUploadResponse {
  fileName: string
  originalFileName: string
  contentType: string
  sizeBytes: number
  fileUrl: string
}

export const accountingDocumentApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    uploadAccountingDocument: builder.mutation<AccountingDocumentUploadResponse, File>({
      query: (file) => {
        const formData = new FormData()
        formData.append('file', file)
        return {
          url: '/finance/documents/upload',
          method: 'POST',
          body: formData,
        }
      },
      transformResponse: (response: ApiResponse<AccountingDocumentUploadResponse>) => {
        if (!response.data) {
          throw new Error(response.message || 'Không nhận được kết quả tải tệp từ máy chủ.')
        }
        return response.data
      },
    }),

    fetchAccountingDocumentBlob: builder.query<Blob, string>({
      query: (fileName) => ({
        url: `/finance/documents/${encodeURIComponent(fileName)}`,
        method: 'GET',
        responseHandler: (response) => response.blob(),
      }),
    }),
  }),
})

export const {
  useUploadAccountingDocumentMutation,
  useLazyFetchAccountingDocumentBlobQuery,
} = accountingDocumentApi
