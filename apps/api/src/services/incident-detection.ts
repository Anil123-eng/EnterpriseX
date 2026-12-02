/**
 * Incident Detection Service
 *
 * Detects ERP data integrity incidents:
 *   1. Ledger imbalance - journal entries where debits != credits
 *   2. Duplicate invoice posting - same vendor + amount + date range
 *   3. Incorrect stock valuation - stock ledger doesn't match expected
 *   4. Partial workflow completion - workflows in failed/partially_compensated state
 *   5. Inconsistent module data - cross-module reference mismatches
 *
 * All detection is read-only. Incidents are returned with severity and
 * recommended remediation. No stack traces or credentials are exposed.
 */

import { Pool } from 'pg';
import { pool } from '../lib/db';

export interface Incident {
  type: 'ledger_imbalance' | 'duplicate_invoice' | 'stock_valuation' | 'partial_workflow' | 'inconsistent_data';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  entityType: string;
  entityId: string;
  detectedAt: string;
  details: Record<string, unknown>;
  recommendedAction: string;
}

export interface DetectionResult {
  incidents: Incident[];
  totalScanned: number;
  scanDurationMs: number;
}

export class IncidentDetectionService {
  constructor(protected readonly db: Pool = pool) {}

  // ------------------------------------------------------------------
  // 1. Ledger Imbalance Detection
  // ------------------------------------------------------------------

  async detectLedgerImbalances(): Promise<Incident[]> {
    const incidents: Incident[] = [];

    // Find journal entries where total_debit != total_credit
    const imbalanced = await this.db.query(
      `SELECT je.id, je.entry_number, je.total_debit, je.total_credit, je.status, je.period_id
       FROM journal_entries je
       WHERE ABS(je.total_debit - je.total_credit) > 0.01
         AND je.status = 'posted'`
    );

    for (const row of imbalanced.rows) {
      const diff = Math.abs(parseFloat(row.total_debit) - parseFloat(row.total_credit));
      incidents.push({
        type: 'ledger_imbalance',
        severity: 'critical',
        description: `Posted journal entry ${row.entry_number} is out of balance by ${diff.toFixed(2)}`,
        entityType: 'journal_entry',
        entityId: row.id,
        detectedAt: new Date().toISOString(),
        details: {
          entryNumber: row.entry_number,
          totalDebit: row.total_debit,
          totalCredit: row.total_credit,
          difference: diff.toFixed(2),
          periodId: row.period_id,
        },
        recommendedAction: 'Reverse the journal entry and re-post with balanced debits and credits',
      });
    }

    // Find journal entry lines where individual line has both debit and credit
    const badLines = await this.db.query(
      `SELECT jel.id, jel.journal_entry_id, jel.debit_amount, jel.credit_amount, je.entry_number
       FROM journal_entry_lines jel
       JOIN journal_entries je ON jel.journal_entry_id = je.id
       WHERE (jel.debit_amount > 0 AND jel.credit_amount > 0)
          OR (jel.debit_amount = 0 AND jel.credit_amount = 0)`
    );

    for (const row of badLines.rows) {
      incidents.push({
        type: 'ledger_imbalance',
        severity: 'high',
        description: `Journal entry line ${row.id} in ${row.entry_number} has invalid debit/credit amounts`,
        entityType: 'journal_entry_line',
        entityId: row.id,
        detectedAt: new Date().toISOString(),
        details: {
          entryNumber: row.entry_number,
          lineId: row.id,
          debitAmount: row.debit_amount,
          creditAmount: row.credit_amount,
        },
        recommendedAction: 'Correct the journal entry line to have either a debit or a credit, not both or neither',
      });
    }

    return incidents;
  }

  // ------------------------------------------------------------------
  // 2. Duplicate Invoice Posting Detection
  // ------------------------------------------------------------------

  async detectDuplicateInvoices(): Promise<Incident[]> {
    const incidents: Incident[] = [];

    // Find invoices with same vendor, same amount, within 30 days
    const duplicates = await this.db.query(
      `SELECT i1.id AS id1, i1.invoice_number AS number1, i1.total_amount AS amount1,
              i2.id AS id2, i2.invoice_number AS number2, i2.total_amount AS amount2,
              i1.vendor_id, i1.created_at
       FROM invoices i1
       JOIN invoices i2 ON i1.vendor_id = i2.vendor_id
          AND i1.id <> i2.id
          AND ABS(i1.total_amount - i2.total_amount) < 0.01
          AND i1.created_at >= i2.created_at - INTERVAL '30 days'
          AND i1.created_at <= i2.created_at + INTERVAL '30 days'
       WHERE i1.type = 'purchase' AND i2.type = 'purchase'
       ORDER BY i1.created_at DESC`
    );

    const seen = new Set<string>();
    for (const row of duplicates.rows) {
      const pairKey = [row.id1, row.id2].sort().join(',');
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);

      incidents.push({
        type: 'duplicate_invoice',
        severity: 'high',
        description: `Potential duplicate invoice: ${row.number1} and ${row.number2} for same vendor, amount ${row.amount1}`,
        entityType: 'invoice',
        entityId: row.id1,
        detectedAt: new Date().toISOString(),
        details: {
          invoice1: { id: row.id1, number: row.number1, amount: row.amount1 },
          invoice2: { id: row.id2, number: row.number2, amount: row.amount2 },
          vendorId: row.vendor_id,
          amount: row.amount1,
        },
        recommendedAction: 'Review and void one of the duplicate invoices; verify with vendor before payment',
      });
    }

    return incidents;
  }

  // ------------------------------------------------------------------
  // 3. Incorrect Stock Valuation Detection
  // ------------------------------------------------------------------

  async detectStockValuationIssues(): Promise<Incident[]> {
    const incidents: Incident[] = [];

    // Find stock ledger entries with negative running balance per SKU
    // (simplified: check for SKUs where total quantity is negative)
    const negativeStock = await this.db.query(
      `SELECT product_sku, product_name, SUM(quantity) as total_quantity
       FROM stock_ledger
       GROUP BY product_sku, product_name
       HAVING SUM(quantity) < 0`
    );

    for (const row of negativeStock.rows) {
      incidents.push({
        type: 'stock_valuation',
        severity: 'high',
        description: `Stock SKU ${row.product_sku} (${row.product_name}) has negative on-hand quantity: ${row.total_quantity}`,
        entityType: 'stock_ledger',
        entityId: row.product_sku,
        detectedAt: new Date().toISOString(),
        details: {
          sku: row.product_sku,
          productName: row.product_name,
          totalQuantity: row.total_quantity,
        },
        recommendedAction: 'Investigate unrecorded receipts or erroneous stock adjustments; correct with an adjustment entry',
      });
    }

    // Find stock ledger entries with missing unit_cost for receipt movements
    const missingCost = await this.db.query(
      `SELECT id, product_sku, quantity, movement_type, reference_type, reference_id
       FROM stock_ledger
       WHERE movement_type = 'receipt' AND unit_cost IS NULL`
    );

    for (const row of missingCost.rows) {
      incidents.push({
        type: 'stock_valuation',
        severity: 'medium',
        description: `Stock receipt ${row.id} for SKU ${row.product_sku} has no unit cost recorded`,
        entityType: 'stock_ledger_entry',
        entityId: row.id,
        detectedAt: new Date().toISOString(),
        details: {
          entryId: row.id,
          sku: row.product_sku,
          quantity: row.quantity,
          movementType: row.movement_type,
          referenceType: row.reference_type,
          referenceId: row.reference_id,
        },
        recommendedAction: 'Update the stock ledger entry with the correct unit cost from the purchase order',
      });
    }

    return incidents;
  }

  // ------------------------------------------------------------------
  // 4. Partial Workflow Completion Detection
  // ------------------------------------------------------------------

  async detectPartialWorkflows(): Promise<Incident[]> {
    const incidents: Incident[] = [];

    // Find workflows in failed or partially_compensated state
    const problematic = await this.db.query(
      `SELECT id, workflow_type, reference_type, reference_id, status, current_step,
              total_steps, error_message, created_at
       FROM workflow_instances
       WHERE status IN ('failed', 'partially_compensated')`
    );

    for (const row of problematic.rows) {
      const severity = row.status === 'failed' ? 'critical' : 'medium';
      incidents.push({
        type: 'partial_workflow',
        severity,
        description: `Workflow ${row.workflow_type} for ${row.reference_type} ${row.reference_id} is in ${row.status} state`,
        entityType: 'workflow_instance',
        entityId: row.id,
        detectedAt: new Date().toISOString(),
        details: {
          workflowType: row.workflow_type,
          referenceType: row.reference_type,
          referenceId: row.reference_id,
          status: row.status,
          currentStep: row.current_step,
          totalSteps: row.total_steps,
          errorMessage: row.error_message,
        },
        recommendedAction:
          row.status === 'failed'
            ? 'Review error, fix root cause, and either re-run or manually compensate completed steps'
            : 'Review uncompensated steps and manually complete compensation',
      });
    }

    return incidents;
  }

  // ------------------------------------------------------------------
  // 5. Inconsistent Module Data Detection
  // ------------------------------------------------------------------

  async detectInconsistentData(): Promise<Incident[]> {
    const incidents: Incident[] = [];

    // 5a: Purchase orders in 'completed' status but no goods receipt
    const poNoGr = await this.db.query(
      `SELECT po.id, po.po_number, po.vendor_id, po.total_amount
       FROM purchase_orders po
       LEFT JOIN goods_receipts gr ON gr.po_id = po.id
       WHERE po.status = 'completed' AND gr.id IS NULL`
    );

    for (const row of poNoGr.rows) {
      incidents.push({
        type: 'inconsistent_data',
        severity: 'high',
        description: `Purchase order ${row.po_number} is completed but has no goods receipt`,
        entityType: 'purchase_order',
        entityId: row.id,
        detectedAt: new Date().toISOString(),
        details: {
          poNumber: row.po_number,
          vendorId: row.vendor_id,
          totalAmount: row.total_amount,
        },
        recommendedAction: 'Create a goods receipt for this PO or revert PO status to approved',
      });
    }

    // 5b: Invoices marked as 'paid' but total payments don't cover invoice amount
    const underpaid = await this.db.query(
      `SELECT i.id, i.invoice_number, i.total_amount,
              COALESCE(SUM(p.amount), 0) as total_paid
       FROM invoices i
       LEFT JOIN payments p ON p.invoice_id = i.id
       WHERE i.status = 'paid'
       GROUP BY i.id, i.invoice_number, i.total_amount
       HAVING COALESCE(SUM(p.amount), 0) < i.total_amount - 0.01`
    );

    for (const row of underpaid.rows) {
      incidents.push({
        type: 'inconsistent_data',
        severity: 'critical',
        description: `Invoice ${row.invoice_number} marked as paid but only ${row.total_paid} of ${row.total_amount} received`,
        entityType: 'invoice',
        entityId: row.id,
        detectedAt: new Date().toISOString(),
        details: {
          invoiceNumber: row.invoice_number,
          totalAmount: row.total_amount,
          totalPaid: row.total_paid,
          shortfall: (parseFloat(row.total_amount) - parseFloat(row.total_paid)).toFixed(2),
        },
        recommendedAction: 'Verify payment records and correct invoice status or add missing payment',
      });
    }

    // 5c: Purchase orders in 'submitted' status for more than 30 days (stale)
    const stalePOs = await this.db.query(
      `SELECT id, po_number, vendor_id, total_amount, created_at
       FROM purchase_orders
       WHERE status = 'submitted' AND created_at < NOW() - INTERVAL '30 days'`
    );

    for (const row of stalePOs.rows) {
      incidents.push({
        type: 'inconsistent_data',
        severity: 'medium',
        description: `Purchase order ${row.po_number} has been submitted for over 30 days without approval`,
        entityType: 'purchase_order',
        entityId: row.id,
        detectedAt: new Date().toISOString(),
        details: {
          poNumber: row.po_number,
          vendorId: row.vendor_id,
          totalAmount: row.total_amount,
          createdAt: row.created_at,
        },
        recommendedAction: 'Escalate to department manager for approval or reject the stale PO',
      });
    }

    // 5d: Sales orders in 'approved' status but no linked invoice
    const soNoInvoice = await this.db.query(
      `SELECT so.id, so.so_number, so.customer_name, so.total_amount
       FROM sales_orders so
       LEFT JOIN invoices i ON i.so_id = so.id AND i.type = 'sales'
       WHERE so.status = 'approved' AND i.id IS NULL`
    );

    for (const row of soNoInvoice.rows) {
      incidents.push({
        type: 'inconsistent_data',
        severity: 'medium',
        description: `Sales order ${row.so_number} is approved but has no sales invoice`,
        entityType: 'sales_order',
        entityId: row.id,
        detectedAt: new Date().toISOString(),
        details: {
          soNumber: row.so_number,
          customerName: row.customer_name,
          totalAmount: row.total_amount,
        },
        recommendedAction: 'Create a sales invoice for this approved sales order',
      });
    }

    return incidents;
  }

  // ------------------------------------------------------------------
  // Full scan - all detection types
  // ------------------------------------------------------------------

  async fullScan(): Promise<DetectionResult> {
    const start = Date.now();

    const [
      ledgerIssues,
      duplicateIssues,
      stockIssues,
      workflowIssues,
      consistencyIssues,
    ] = await Promise.all([
      this.detectLedgerImbalances(),
      this.detectDuplicateInvoices(),
      this.detectStockValuationIssues(),
      this.detectPartialWorkflows(),
      this.detectInconsistentData(),
    ]);

    const allIncidents = [
      ...ledgerIssues,
      ...duplicateIssues,
      ...stockIssues,
      ...workflowIssues,
      ...consistencyIssues,
    ];

    // Count total records scanned (approximate)
    const totalScanned =
      (await this.db.query('SELECT COUNT(*) FROM journal_entries')).rows[0].count +
      (await this.db.query('SELECT COUNT(*) FROM invoices')).rows[0].count +
      (await this.db.query('SELECT COUNT(*) FROM stock_ledger')).rows[0].count +
      (await this.db.query('SELECT COUNT(*) FROM workflow_instances')).rows[0].count +
      (await this.db.query('SELECT COUNT(*) FROM purchase_orders')).rows[0].count +
      (await this.db.query('SELECT COUNT(*) FROM sales_orders')).rows[0].count;

    return {
      incidents: allIncidents,
      totalScanned: parseInt(totalScanned, 10),
      scanDurationMs: Date.now() - start,
    };
  }
}

export const incidentDetectionService = new IncidentDetectionService();
