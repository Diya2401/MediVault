import type { ID } from '../domain/models'

export interface StoredFileEntry {
  file: File
  objectUrl?: string
}

/**
 * In-memory file handle store kept strictly outside serializable Session state.
 * Disposes object URLs on replacement, removal, cancellation or reset.
 */
export class FileStore {
  private entries = new Map<ID, StoredFileEntry>()
  private transientUrls = new Set<string>()

  private canUseObjectUrl(): boolean {
    return typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
  }

  private safeRevoke(url: string | undefined): void {
    if (!url) return
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url)
    }
  }

  createTransientUrl(file: File): string | undefined {
    if (!this.canUseObjectUrl()) return undefined
    const url = URL.createObjectURL(file)
    this.transientUrls.add(url)
    return url
  }

  revokeTransientUrl(url: string | undefined): void {
    if (!url) return
    this.transientUrls.delete(url)
    this.safeRevoke(url)
  }

  put(fileKey: ID, file: File): void {
    const existing = this.entries.get(fileKey)
    if (existing?.objectUrl) {
      this.safeRevoke(existing.objectUrl)
    }
    this.entries.set(fileKey, { file })
  }

  getFile(fileKey: ID | undefined): File | undefined {
    if (!fileKey) return undefined
    return this.entries.get(fileKey)?.file
  }

  getPreviewUrl(fileKey: ID | undefined): string | undefined {
    if (!fileKey) return undefined
    const entry = this.entries.get(fileKey)
    if (!entry) return undefined
    if (!entry.objectUrl && this.canUseObjectUrl()) {
      entry.objectUrl = URL.createObjectURL(entry.file)
    }
    return entry.objectUrl
  }

  remove(fileKey: ID | undefined): void {
    if (!fileKey) return
    const existing = this.entries.get(fileKey)
    if (existing?.objectUrl) {
      this.safeRevoke(existing.objectUrl)
    }
    this.entries.delete(fileKey)
  }

  clear(): void {
    for (const entry of this.entries.values()) {
      if (entry.objectUrl) {
        this.safeRevoke(entry.objectUrl)
      }
    }
    this.entries.clear()
    for (const url of this.transientUrls) {
      this.safeRevoke(url)
    }
    this.transientUrls.clear()
  }

  getActiveUrlCount(): number {
    let count = this.transientUrls.size
    for (const entry of this.entries.values()) {
      if (entry.objectUrl) count += 1
    }
    return count
  }
}
