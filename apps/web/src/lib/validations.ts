import { z } from 'zod';

export const VendorSchema = z.object({
  name: z.string().min(1, 'Vendor name is required'),
  contactName: z.string().optional(),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  taxId: z.string().optional(),
  paymentTermsDays: z.number().int().positive('Must be a positive number').default(30),
});

export type VendorFormValues = z.infer<typeof VendorSchema>;

export const LineSchema = z.object({
  lineNumber: z.number().int().positive('Line number must be positive'),
  productSku: z.string().min(1, 'Product SKU is required'),
  productName: z.string().min(1, 'Product name is required'),
  quantity: z.number().int().positive('Quantity must be positive'),
  unitPrice: z.number().nonnegative('Unit price must not be negative'),
});

export const POFormSchema = z.object({
  vendorId: z.string().min(1, 'Vendor is required'),
  expectedDate: z.string().optional(),
  lines: z.array(LineSchema).min(1, 'At least one line item is required'),
});

export type POFormValues = z.infer<typeof POFormSchema>;

export const SOFormSchema = z.object({
  customerName: z.string().min(1, 'Customer name is required'),
  customerEmail: z.string().email('Invalid email address').optional().or(z.literal('')),
  lines: z.array(LineSchema).min(1, 'At least one line item is required'),
});

export type SOFormValues = z.infer<typeof SOFormSchema>;
