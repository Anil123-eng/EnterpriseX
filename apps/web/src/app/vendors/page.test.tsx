import { VendorSchema } from '@/lib/validations';

describe('Vendor Form Validation (Zod)', () => {
  it('accepts valid vendor data (main success path)', () => {
    const result = VendorSchema.safeParse({
      name: 'Acme Corp',
      contactName: 'John Doe',
      email: 'john@acme.com',
      phone: '+1-555-0100',
      address: '123 Main St',
      taxId: 'TAX123',
      paymentTermsDays: 30,
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty vendor name (invalid input - required field)', () => {
    const result = VendorSchema.safeParse({
      name: '',
      paymentTermsDays: 30,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.name).toContain('Vendor name is required');
    }
  });

  it('rejects invalid email format (invalid input - boundary case)', () => {
    const result = VendorSchema.safeParse({
      name: 'Acme Corp',
      email: 'not-an-email',
      paymentTermsDays: 30,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.email).toContain('Invalid email address');
    }
  });

  it('rejects non-positive payment terms (boundary case)', () => {
    const result = VendorSchema.safeParse({
      name: 'Acme Corp',
      paymentTermsDays: 0,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.paymentTermsDays).toContain('Must be a positive number');
    }
  });

  it('accepts optional email as empty string', () => {
    const result = VendorSchema.safeParse({
      name: 'Acme Corp',
      email: '',
      paymentTermsDays: 30,
    });
    expect(result.success).toBe(true);
  });

  it('defaults payment terms to 30', () => {
    const result = VendorSchema.safeParse({
      name: 'Acme Corp',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.paymentTermsDays).toBe(30);
    }
  });

  it('rejects negative quantity in line items (boundary case)', () => {
    const { LineSchema } = require('@/lib/validations');
    const result = LineSchema.safeParse({
      lineNumber: 1,
      productSku: 'SKU-001',
      productName: 'Widget',
      quantity: -5,
      unitPrice: 10,
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty line items array (boundary case)', () => {
    const { POFormSchema } = require('@/lib/validations');
    const result = POFormSchema.safeParse({
      vendorId: 'v1',
      lines: [],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.flatten().fieldErrors.lines).toContain('At least one line item is required');
    }
  });
});
