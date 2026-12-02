export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  roles: string[];
}

export interface Vendor {
  id: string;
  name: string;
  contact_name?: string;
  email?: string;
  phone?: string;
  address?: string;
  tax_id?: string;
  payment_terms_days: number;
  is_active: boolean;
  created_at: string;
}

export interface PurchaseOrder {
  id: string;
  po_number: string;
  vendor_id: string;
  status: string;
  total_amount: number;
  currency: string;
  expected_date?: string;
  created_by: string;
  approved_by?: string;
  approved_at?: string;
  created_at: string;
  lines?: PurchaseOrderLine[];
}

export interface PurchaseOrderLine {
  id: string;
  po_id: string;
  line_number: number;
  product_sku: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  received_quantity: number;
}

export interface SalesOrder {
  id: string;
  so_number: string;
  customer_name: string;
  customer_email?: string;
  status: string;
  total_amount: number;
  currency: string;
  created_by: string;
  approved_by?: string;
  approved_at?: string;
  created_at: string;
  lines?: SalesOrderLine[];
}

export interface SalesOrderLine {
  id: string;
  so_id: string;
  line_number: number;
  product_sku: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  so_id?: string;
  vendor_id?: string;
  type: string;
  status: string;
  total_amount: number;
  currency: string;
  due_date?: string;
  created_at: string;
}

export interface Payment {
  id: string;
  payment_number: string;
  invoice_id: string;
  amount: number;
  currency: string;
  payment_date: string;
  payment_method: string;
  reference?: string;
}

export interface ChartOfAccount {
  id: string;
  code: string;
  name: string;
  type: string;
  parent_id?: string;
  description?: string;
  is_active: boolean;
}
