export type BibleImportStatus = 'imported' | 'updated' | 'exists' | 'error'

export interface BibleImportResult {
  filename: string
  code?: string
  name?: string
  language?: string
  status: BibleImportStatus
  books?: number
  verses?: number
  message?: string
}

export interface BibleImportResponse {
  results: BibleImportResult[]
}
