/**
 * Email Service Tests
 *
 * Tests the EmailService class including:
 * - Send valid email (main success path)
 * - Invalid email format (invalid input)
 * - Missing required fields (invalid input)
 * - Template-based email sending (boundary case)
 * - Service not configured (failure path)
 */

import { EmailService } from '../src/services/integrations/email.service';

describe('Email Service', () => {
  const config = {
    host: 'smtp.test.com',
    port: 587,
    from: 'test@example.com',
  };

  describe('send()', () => {
    it('should send a valid email (main success path)', async () => {
      const service = new EmailService(config);

      // Mock the transporter since nodemailer may not be installed
      const mockTransporter = {
        sendMail: jest.fn().mockResolvedValue({ messageId: '<test-123@test.com>' }),
        verify: jest.fn().mockResolvedValue(true),
      };

      // Override private transporter for test
      service['transporter'] = mockTransporter;

      const result = await service.send({
        to: 'user@example.com',
        subject: 'Test Invoice',
        text: 'Your invoice is ready.',
      });

      expect(result.success).toBe(true);
      expect(result.messageId).toBe('<test-123@test.com>');
      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'user@example.com',
          subject: 'Test Invoice',
          from: 'test@example.com',
        })
      );
    });

    it('should reject invalid email format (invalid input)', async () => {
      const service = new EmailService(config);

      const result = await service.send({
        to: 'not-an-email',
        subject: 'Test',
        text: 'Hello',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid recipient email address');
    });

    it('should reject missing subject (invalid input)', async () => {
      const service = new EmailService(config);

      const result = await service.send({
        to: 'user@example.com',
        subject: '',
        text: 'Hello',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Subject is required');
    });

    it('should handle missing transporter gracefully (failure path)', async () => {
      const service = new EmailService({
        host: 'invalid.host',
        port: 9999,
        from: 'test@example.com',
      });

      // Don't set a transporter - it will try to create one and fail
      const result = await service.send({
        to: 'user@example.com',
        subject: 'Test',
        text: 'Hello',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('sendTemplate()', () => {
    it('should render template with context (boundary case)', async () => {
      const service = new EmailService(config);

      const mockTransporter = {
        sendMail: jest.fn().mockResolvedValue({ messageId: '<tpl-456@test.com>' }),
        verify: jest.fn().mockResolvedValue(true),
      };
      // Override private transporter for test
      service['transporter'] = mockTransporter;

      // Create a temporary template file
      const fs = require('fs');
      const path = require('path');
      const templateDir = path.join(__dirname, '..', 'src', 'services', 'integrations', 'templates');
      if (!fs.existsSync(templateDir)) {
        fs.mkdirSync(templateDir, { recursive: true });
      }
      fs.writeFileSync(
        path.join(templateDir, 'test_template.html'),
        'Hello {{name}}, your invoice {{invoiceNumber}} is for {{amount}}.'
      );

      const result = await service.sendTemplate(
        'test_template',
        'user@example.com',
        'Invoice Notification',
        { name: 'John', invoiceNumber: 'INV-001', amount: '$100.00' }
      );

      expect(result.success).toBe(true);

      // Verify the template was rendered
      const mailCall = mockTransporter.sendMail.mock.calls[0][0];
      expect(mailCall.html).toContain('Hello John');
      expect(mailCall.html).toContain('INV-001');
      expect(mailCall.html).toContain('$100.00');

      // Cleanup
      fs.unlinkSync(path.join(templateDir, 'test_template.html'));
    });

    it('should return error for missing template (failure path)', async () => {
      const service = new EmailService(config);

      const result = await service.sendTemplate(
        'nonexistent_template',
        'user@example.com',
        'Test',
        {}
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('Template not found');
    });
  });

  describe('sendInvoice()', () => {
    it('should send invoice email with optional PDF attachment', async () => {
      const service = new EmailService(config);

      const mockTransporter = {
        sendMail: jest.fn().mockResolvedValue({ messageId: '<inv-789@test.com>' }),
        verify: jest.fn().mockResolvedValue(true),
      };
      // Override private transporter for test
      service['transporter'] = mockTransporter;

      const result = await service.sendInvoice(
        'user@example.com',
        'INV-2024-001',
        1500.00,
        { customerName: 'Acme Corp' },
        Buffer.from('%PDF-1.4 mock pdf content')
      );

      expect(result.success).toBe(true);

      const mailCall = mockTransporter.sendMail.mock.calls[0][0];
      expect(mailCall.subject).toContain('INV-2024-001');
      expect(mailCall.attachments).toHaveLength(1);
      expect(mailCall.attachments[0].filename).toBe('invoice-INV-2024-001.pdf');
    });
  });

  describe('sendApprovalRequest()', () => {
    it('should send approval request email', async () => {
      const service = new EmailService(config);

      const mockTransporter = {
        sendMail: jest.fn().mockResolvedValue({ messageId: '<appr-101@test.com>' }),
        verify: jest.fn().mockResolvedValue(true),
      };
      // Override private transporter for test
      service['transporter'] = mockTransporter;

      const result = await service.sendApprovalRequest(
        'manager@example.com',
        'APR-2024-005',
        'Sarah Manager',
        { poNumber: 'PO-100' }
      );

      expect(result.success).toBe(true);

      const mailCall = mockTransporter.sendMail.mock.calls[0][0];
      expect(mailCall.subject).toContain('APR-2024-005');
    });
  });

  describe('verifyConnection()', () => {
    it('should return success when SMTP connection works', async () => {
      const service = new EmailService(config);

      const mockTransporter = {
        verify: jest.fn().mockResolvedValue(true),
      };
      // Override private transporter for test
      service['transporter'] = mockTransporter;

      const result = await service.verifyConnection();

      expect(result.success).toBe(true);
    });

    it('should return failure when SMTP connection fails', async () => {
      const service = new EmailService(config);

      const mockTransporter = {
        verify: jest.fn().mockRejectedValue(new Error('Connection refused')),
      };
      // Override private transporter for test
      service['transporter'] = mockTransporter;

      const result = await service.verifyConnection();

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('createEmailServiceFromEnv()', () => {
    const originalEnv = process.env;

    beforeEach(() => {
      process.env = { ...originalEnv };
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_FROM;
    });

    afterAll(() => {
      process.env = originalEnv;
    });

    it('should return null when SMTP not configured', () => {
      const service = EmailService.prototype.constructor;
      // Test via static method - need to import
      const { createEmailServiceFromEnv } = require('../src/services/integrations/email.service');
      expect(createEmailServiceFromEnv()).toBeNull();
    });

    it('should create service when SMTP_HOST and SMTP_FROM are set', () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_FROM = 'test@example.com';
      const { createEmailServiceFromEnv } = require('../src/services/integrations/email.service');
      const service = createEmailServiceFromEnv();
      expect(service).toBeInstanceOf(EmailService);
    });
  });
});
