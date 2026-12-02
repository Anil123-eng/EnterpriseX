/**
 * Document Storage Service Tests
 *
 * Tests document upload, download, delete, and list operations
 * including size limits, type validation, and path traversal protection.
 */

import { DocumentStorageService } from '../src/services/integrations/document.storage';
import fs from 'fs';
import os from 'os';
import path from 'path';

describe('Document Storage Service', () => {
  let service: DocumentStorageService;
  let testDir: string;

  beforeEach(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'enterprisex-docs-'));
    service = new DocumentStorageService(testDir, { maxFileSize: 5 * 1024 * 1024 }); // 5 MB for tests
  });

  afterEach(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
  });

  describe('upload()', () => {
    it('should upload a valid PDF document (main success path)', async () => {
      const pdfContent = Buffer.from('%PDF-1.4 mock pdf content');
      const result = await service.upload(
        pdfContent,
        'invoice-001.pdf',
        'invoice',
        '550e8400-e29b-41d4-a716-446655440000',
        'user-123'
      );

      expect(result.success).toBe(true);
      expect(result.file).toBeDefined();
      expect(result.file!.originalName).toBe('invoice-001.pdf');
      expect(result.file!.size).toBe(pdfContent.length);
      expect(result.file!.mimeType).toBe('application/pdf');
      expect(result.file!.purpose).toBe('invoice');
      expect(result.file!.sha256).toBeDefined();
    });

    it('should reject empty file (invalid input)', async () => {
      const result = await service.upload(
        Buffer.from(''),
        'empty.pdf',
        'invoice',
        '550e8400-e29b-41d4-a716-446655440000',
        'user-123'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('File is empty');
    });

    it('should reject oversized file (invalid input)', async () => {
      const largeContent = Buffer.alloc(6 * 1024 * 1024); // 6 MB > 5 MB limit
      const result = await service.upload(
        largeContent,
        'large.pdf',
        'invoice',
        '550e8400-e29b-41d4-a716-446655440000',
        'user-123'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('File too large');
    });

    it('should reject invalid file type (invalid input)', async () => {
      const exeContent = Buffer.from('MZ fake executable');
      const result = await service.upload(
        exeContent,
        'malware.exe',
        'invoice',
        '550e8400-e29b-41d4-a716-446655440000',
        'user-123'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid file type');
    });

    it('should reject invalid reference ID (invalid input)', async () => {
      const result = await service.upload(
        Buffer.from('test'),
        'test.pdf',
        'invoice',
        'not-a-uuid',
        'user-123'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid reference ID');
    });

    it('should sanitize dangerous filenames (boundary case)', async () => {
      const result = await service.upload(
        Buffer.from('test content'),
        '../../../etc/passwd.pdf',
        'receipt',
        '550e8400-e29b-41d4-a716-446655440000',
        'user-123'
      );

      expect(result.success).toBe(true);
      expect(result.file!.originalName).not.toContain('../');
      expect(result.file!.originalName).toBe('.._.._.._etc_passwd.pdf');
    });

    it('should deduplicate files by content hash (boundary case)', async () => {
      const content = Buffer.from('duplicate content');
      const refId = '550e8400-e29b-41d4-a716-446655440001';

      const result1 = await service.upload(content, 'file1.pdf', 'receipt', refId, 'user-123');
      const result2 = await service.upload(content, 'file1.pdf', 'receipt', refId, 'user-123');

      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      // Second upload should return the same file (deduplication)
      expect(result2.file!.filename).toBe(result1.file!.filename);
    });
  });

  describe('download()', () => {
    it('should download an existing document (main success path)', async () => {
      const content = Buffer.from('test document content');
      const uploadResult = await service.upload(
        content,
        'report.pdf',
        'report',
        '550e8400-e29b-41d4-a716-446655440002',
        'user-123'
      );

      const downloadResult = await service.download(uploadResult.file!.filename);

      expect(downloadResult.success).toBe(true);
      expect(downloadResult.filePath).toBeDefined();
      expect(downloadResult.fileName).toBe('report.pdf');
      expect(downloadResult.mimeType).toBe('application/pdf');

      const downloadedContent = fs.readFileSync(downloadResult.filePath!);
      expect(downloadedContent.toString()).toBe(content.toString());
    });

    it('should return 404 for non-existent file (failure path)', async () => {
      const result = await service.download('nonexistent.pdf');

      expect(result.success).toBe(false);
      expect(result.error).toBe('File not found');
    });

    it('should prevent path traversal (security)', async () => {
      const result = await service.download('../../../etc/passwd');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('delete()', () => {
    it('should delete an existing document (main success path)', async () => {
      const uploadResult = await service.upload(
        Buffer.from('to be deleted'),
        'temp.pdf',
        'temp',
        '550e8400-e29b-41d4-a716-446655440003',
        'user-123'
      );

      const deleteResult = await service.delete(uploadResult.file!.filename);
      expect(deleteResult.success).toBe(true);

      // Verify file is gone
      const downloadResult = await service.download(uploadResult.file!.filename);
      expect(downloadResult.success).toBe(false);
    });

    it('should return 404 for non-existent file (failure path)', async () => {
      const result = await service.delete('nonexistent.pdf');

      expect(result.success).toBe(false);
      expect(result.error).toBe('File not found');
    });
  });

  describe('list()', () => {
    it('should list all stored documents (main success path)', async () => {
      // Initially empty
      let files = await service.list();
      expect(files).toHaveLength(0);

      // Upload multiple files
      await service.upload(Buffer.from('file1'), 'a.pdf', 'invoice', '550e8400-e29b-41d4-a716-446655440004', 'user-1');
      await service.upload(Buffer.from('file2'), 'b.pdf', 'receipt', '550e8400-e29b-41d4-a716-446655440005', 'user-2');

      files = await service.list();
      expect(files).toHaveLength(2);
      expect(files[0].originalName).toBe('b.pdf'); // Most recent first
      expect(files[1].originalName).toBe('a.pdf');
    });

    it('should return empty list when no documents (boundary case)', async () => {
      const files = await service.list();
      expect(files).toEqual([]);
    });
  });
});
