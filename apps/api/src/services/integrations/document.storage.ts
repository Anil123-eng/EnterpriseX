/**
 * Document Storage Service - Secure file storage with hashed filenames
 *
 * Provides file upload with size limits, type validation,
 * secure storage, and metadata tracking.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

interface StoredFile {
  filename: string;
  originalName: string;
  storagePath: string;
  size: number;
  mimeType: string;
  purpose: string;
  referenceId: string;
  uploadedBy: string;
  uploadedAt: string;
  sha256: string;
}

interface UploadResult {
  success: boolean;
  file?: StoredFile;
  error?: string;
}

interface DownloadResult {
  success: boolean;
  filePath?: string;
  fileName?: string;
  mimeType?: string;
  error?: string;
}

const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export class DocumentStorageService {
  private storageDir: string;
  private maxFileSize: number;
  private allowedMimeTypes: string[];
  private lastUploadTimestamp = 0;

  constructor(storageDir: string, options?: { maxFileSize?: number; allowedMimeTypes?: string[] }) {
    this.storageDir = storageDir;
    this.maxFileSize = options?.maxFileSize || MAX_FILE_SIZE;
    this.allowedMimeTypes = options?.allowedMimeTypes || ALLOWED_MIME_TYPES;

    // Ensure storage directory exists
    if (!fs.existsSync(this.storageDir)) {
      fs.mkdirSync(this.storageDir, { recursive: true });
    }
  }

  /**
   * Produce a strictly increasing upload timestamp so that list() ordering
   * ("most recent first") is deterministic even when multiple uploads happen
   * within the same millisecond.
   */
  private nextUploadTimestamp(): string {
    const now = Date.now();
    this.lastUploadTimestamp = now > this.lastUploadTimestamp ? now : this.lastUploadTimestamp + 1;
    return new Date(this.lastUploadTimestamp).toISOString();
  }

  /**
   * Sanitize a filename to prevent path traversal attacks.
   */
  private sanitizeFilename(filename: string): string {
    return filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  /**
   * Generate a hashed filename to prevent collisions and information leakage.
   */
  private generateHashedFilename(originalName: string, content: Buffer): string {
    const hash = crypto.createHash('sha256').update(content).digest('hex').substring(0, 16);
    const ext = path.extname(originalName);
    const base = path.basename(originalName, ext);
    const safeBase = this.sanitizeFilename(base).substring(0, 32);
    return `${safeBase}_${hash}${ext}`;
  }

  /**
   * Compute SHA-256 hash of file content for integrity verification.
   */
  private computeSha256(content: Buffer): string {
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  /**
   * Upload a document to storage.
   * Validates size, type, and sanitizes the filename.
   */
  async upload(
    fileBuffer: Buffer,
    originalName: string,
    purpose: string,
    referenceId: string,
    uploadedBy: string
  ): Promise<UploadResult> {
    // Validate file size
    if (fileBuffer.length === 0) {
      return { success: false, error: 'File is empty' };
    }
    if (fileBuffer.length > this.maxFileSize) {
      return { success: false, error: 'File too large' };
    }

    // Validate file type by extension
    const ext = path.extname(originalName).toLowerCase();
    const mimeType = this.getMimeType(ext);
    if (!this.allowedMimeTypes.includes(mimeType)) {
      return { success: false, error: 'Invalid file type' };
    }

    // Validate referenceId is a UUID
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(referenceId)) {
      return { success: false, error: 'Invalid reference ID' };
    }

    try {
      const hashedFilename = this.generateHashedFilename(originalName, fileBuffer);
      const storagePath = path.join(this.storageDir, hashedFilename);
      const sha256 = this.computeSha256(fileBuffer);

      // Check if file already exists (deduplication by hash)
      if (fs.existsSync(storagePath)) {
        const existing = this.getStoredFileMetadata(storagePath);
        if (existing && existing.sha256 === sha256) {
          return { success: true, file: existing };
        }
      }

      // Write file to storage
      fs.writeFileSync(storagePath, fileBuffer);

      const storedFile: StoredFile = {
        filename: hashedFilename,
        originalName: this.sanitizeFilename(originalName),
        storagePath,
        size: fileBuffer.length,
        mimeType,
        purpose,
        referenceId,
        uploadedBy,
        uploadedAt: this.nextUploadTimestamp(),
        sha256,
      };

      // Save metadata sidecar
      const metadataPath = storagePath + '.meta.json';
      fs.writeFileSync(metadataPath, JSON.stringify(storedFile, null, 2));

      return { success: true, file: storedFile };
    } catch (err: any) {
      return { success: false, error: 'Failed to store document' };
    }
  }

  /**
   * Download a document by filename.
   * Returns the file path and metadata for streaming.
   */
  async download(filename: string): Promise<DownloadResult> {
    const safeFilename = this.sanitizeFilename(filename);
    const storagePath = path.join(this.storageDir, safeFilename);

    // Prevent path traversal
    const resolved = path.resolve(storagePath);
    const resolvedStorage = path.resolve(this.storageDir);
    if (!resolved.startsWith(resolvedStorage + path.sep) && resolved !== resolvedStorage) {
      return { success: false, error: 'Invalid file path' };
    }

    if (!fs.existsSync(resolved)) {
      return { success: false, error: 'File not found' };
    }

    const metadata = this.getStoredFileMetadata(resolved);
    if (!metadata) {
      return { success: false, error: 'File metadata not found' };
    }

    return {
      success: true,
      filePath: resolved,
      fileName: metadata.originalName,
      mimeType: metadata.mimeType,
    };
  }

  /**
   * Delete a document by filename.
   */
  async delete(filename: string): Promise<{ success: boolean; error?: string }> {
    const safeFilename = this.sanitizeFilename(filename);
    const storagePath = path.join(this.storageDir, safeFilename);

    const resolved = path.resolve(storagePath);
    const resolvedStorage = path.resolve(this.storageDir);
    if (!resolved.startsWith(resolvedStorage + path.sep) && resolved !== resolvedStorage) {
      return { success: false, error: 'Invalid file path' };
    }

    if (!fs.existsSync(resolved)) {
      return { success: false, error: 'File not found' };
    }

    try {
      fs.unlinkSync(resolved);
      // Also remove metadata sidecar
      const metadataPath = resolved + '.meta.json';
      if (fs.existsSync(metadataPath)) {
        fs.unlinkSync(metadataPath);
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: 'Failed to delete document' };
    }
  }

  /**
   * List all stored files with metadata.
   */
  async list(): Promise<StoredFile[]> {
    const files: StoredFile[] = [];
    try {
      const entries = fs.readdirSync(this.storageDir);
      for (const entry of entries) {
        if (entry.endsWith('.meta.json')) {
          const metadataPath = path.join(this.storageDir, entry);
          try {
            const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
            files.push(metadata);
          } catch {
            // Skip corrupt metadata files
          }
        }
      }
      files.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
    } catch {
      // Directory might not exist yet
    }
    return files;
  }

  /**
   * Get stored file metadata from sidecar file.
   */
  private getStoredFileMetadata(storagePath: string): StoredFile | null {
    const metadataPath = storagePath + '.meta.json';
    if (!fs.existsSync(metadataPath)) {
      return null;
    }
    try {
      return JSON.parse(fs.readFileSync(metadataPath, 'utf8')) as StoredFile;
    } catch {
      return null;
    }
  }

  /**
   * Map file extension to MIME type.
   */
  private getMimeType(ext: string): string {
    const mimeMap: Record<string, string> = {
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.csv': 'text/csv',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    };
    return mimeMap[ext] || 'application/octet-stream';
  }
}

/**
 * Create a DocumentStorageService instance from environment variables.
 */
export function createDocumentStorageFromEnv(): DocumentStorageService {
  const storageDir = process.env.DOCUMENT_STORAGE_PATH || path.join(process.cwd(), 'data', 'documents');
  const maxFileSize = parseInt(process.env.MAX_FILE_SIZE || '10485760', 10);
  return new DocumentStorageService(storageDir, { maxFileSize });
}
