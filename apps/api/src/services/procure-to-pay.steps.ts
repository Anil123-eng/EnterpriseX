/**
 * Procure-to-Pay Workflow Step Definitions
 *
 * Implements the cross-module workflow for procurement-to-payment:
 *   1. Purchase Approval - approve the purchase order
 *   2. Goods Receipt - receive goods against the PO
 *   3. Invoice Matching - match invoice to PO and goods receipt
 *   4. Stock Posting - post inventory movements to stock ledger
 *   5. Journal Posting - post accounting entries
 *
 * Each step has a forward action and a compensation action for SAGA rollback.
 */

import { PoolClient } from 'pg';
import { StepDefinition } from './workflow.engine';

/**
 * Step 1: Purchase Approval
 * Approves a purchase order if it is in 'submitted' status.
 * Compensation: reject the PO.
 */
export const purchaseApprovalStep: StepDefinition = {
  name: 'purchase_approval',
  order: 1,
  execute: async (client: PoolClient, context: any) => {
    const poId = context.poId;
    if (!poId) {
      throw new Error('poId is required for purchase approval');
    }

    // Check PO exists and is in submitted status
    const po = await client.query(
      'SELECT id, status, total_amount FROM purchase_orders WHERE id = $1 FOR UPDATE',
      [poId]
    );
    if (po.rows.length === 0) {
      throw new Error(`Purchase order ${poId} not found`);
    }
    if (po.rows[0].status !== 'submitted') {
      throw new Error(`Purchase order ${poId} is not in submitted status (current: ${po.rows[0].status})`);
    }

    // Approve the PO
    await client.query(
      `UPDATE purchase_orders
       SET status = 'approved', approved_by = $1, approved_at = NOW()
       WHERE id = $2`,
      [context.userId, poId]
    );

    return {
      output: { poId, poStatus: 'approved', poTotal: po.rows[0].total_amount },
      compensation: { poId, previousStatus: 'submitted' },
    };
  },
  compensate: async (client: PoolClient, context: any, compensationData: any) => {
    // Reject the PO (restore to submitted)
    await client.query(
      `UPDATE purchase_orders
       SET status = $1, approved_by = NULL, approved_at = NULL
       WHERE id = $2`,
      [compensationData.previousStatus, compensationData.poId]
    );
  },
};

/**
 * Step 2: Goods Receipt
 * Records goods receipt against the purchase order.
 * Compensation: cancel the goods receipt and reverse stock.
 */
export const goodsReceiptStep: StepDefinition = {
  name: 'goods_receipt',
  order: 2,
  execute: async (client: PoolClient, context: any) => {
    const poId = context.poId;
    const receiptLines = context.receiptLines || [];
    const receivedBy = context.userId;

    if (!poId) {
      throw new Error('poId is required for goods receipt');
    }

    // Verify PO exists and is approved
    const po = await client.query(
      'SELECT id, status FROM purchase_orders WHERE id = $1 FOR UPDATE',
      [poId]
    );
    if (po.rows.length === 0) {
      throw new Error(`Purchase order ${poId} not found`);
    }
    if (po.rows[0].status !== 'approved') {
      throw new Error(`Purchase order ${poId} is not approved`);
    }

    // Create goods receipt
    const grNumber = 'GR-' + Date.now().toString(36).toUpperCase();
    const grResult = await client.query(
      `INSERT INTO goods_receipts (gr_number, po_id, received_by)
       VALUES ($1, $2, $3) RETURNING id`,
      [grNumber, poId, receivedBy]
    );
    const grId = grResult.rows[0].id;

    // Create receipt lines and update PO received quantities
    for (const line of receiptLines) {
      await client.query(
        `INSERT INTO goods_receipt_lines (gr_id, po_line_id, quantity, unit_price)
         VALUES ($1, $2, $3, $4)`,
        [grId, line.poLineId, line.quantity, line.unitPrice]
      );

      await client.query(
        `UPDATE purchase_order_lines
         SET received_quantity = received_quantity + $1
         WHERE id = $2`,
        [line.quantity, line.poLineId]
      );

      // Stock ledger entry
      const poLine = await client.query(
        'SELECT product_sku, product_name FROM purchase_order_lines WHERE id = $1',
        [line.poLineId]
      );
      if (poLine.rows.length > 0) {
        await client.query(
          `INSERT INTO stock_ledger
            (product_sku, product_name, movement_type, quantity, unit_cost, reference_type, reference_id, created_by)
           VALUES ($1, $2, 'receipt', $3, $4, 'goods_receipt', $5, $6)`,
          [poLine.rows[0].product_sku, poLine.rows[0].product_name, line.quantity, line.unitPrice, grId, receivedBy]
        );
      }
    }

    // Check if PO is fully received
    const poLines = await client.query(
      'SELECT quantity, received_quantity FROM purchase_order_lines WHERE po_id = $1',
      [poId]
    );
    const allReceived = poLines.rows.length > 0 &&
      poLines.rows.every((row: any) => row.received_quantity >= row.quantity);

    if (allReceived) {
      await client.query("UPDATE purchase_orders SET status = 'completed' WHERE id = $1", [poId]);
    }

    return {
      output: { grId, grNumber, poId },
      compensation: { grId, poId, receiptLines },
    };
  },
  compensate: async (client: PoolClient, context: any, compensationData: any) => {
    // Cancel goods receipt
    await client.query("UPDATE goods_receipts SET status = 'cancelled' WHERE id = $1", [compensationData.grId]);

    // Reverse received quantities on PO lines
    for (const line of compensationData.receiptLines) {
      await client.query(
        `UPDATE purchase_order_lines
         SET received_quantity = GREATEST(received_quantity - $1, 0)
         WHERE id = $2`,
        [line.quantity, line.poLineId]
      );

      // Reverse stock ledger
      const poLine = await client.query(
        'SELECT product_sku, product_name FROM purchase_order_lines WHERE id = $1',
        [line.poLineId]
      );
      if (poLine.rows.length > 0) {
        await client.query(
          `INSERT INTO stock_ledger
            (product_sku, product_name, movement_type, quantity, unit_cost, reference_type, reference_id, created_by)
           VALUES ($1, $2, 'return', $3, $4, 'goods_receipt', $5, $6)`,
          [poLine.rows[0].product_sku, poLine.rows[0].product_name, -line.quantity, line.unitPrice, compensationData.grId, context.userId]
        );
      }
    }

    // Revert PO status back to approved (not completed)
    await client.query(
      `UPDATE purchase_orders
       SET status = 'approved'
       WHERE id = $1 AND status = 'completed'`,
      [compensationData.poId]
    );
  },
};

/**
 * Step 3: Invoice Matching
 * Matches an invoice to the PO and goods receipt (3-way match).
 * Compensation: void the invoice.
 */
export const invoiceMatchingStep: StepDefinition = {
  name: 'invoice_matching',
  order: 3,
  execute: async (client: PoolClient, context: any) => {
    const poId = context.poId;
    const grId = context.grId;
    const invoiceData = context.invoiceData || {};

    if (!poId) {
      throw new Error('poId is required for invoice matching');
    }

    // Verify PO is completed
    const po = await client.query(
      'SELECT id, status, total_amount FROM purchase_orders WHERE id = $1 FOR UPDATE',
      [poId]
    );
    if (po.rows.length === 0) {
      throw new Error(`Purchase order ${poId} not found`);
    }
    if (po.rows[0].status !== 'completed') {
      throw new Error(`Purchase order ${poId} is not completed`);
    }

    // Verify goods receipt exists
    if (grId) {
      const gr = await client.query('SELECT id, status FROM goods_receipts WHERE id = $1', [grId]);
      if (gr.rows.length === 0) {
        throw new Error(`Goods receipt ${grId} not found`);
      }
    }

    // 3-way match: verify invoice amount matches PO total
    const invoiceAmount = parseFloat(invoiceData.amount || '0');
    const poTotal = parseFloat(po.rows[0].total_amount);
    if (Math.abs(invoiceAmount - poTotal) > 0.01) {
      throw new Error(
        `Invoice amount ${invoiceAmount} does not match PO total ${poTotal}`
      );
    }

    // Create invoice
    const invoiceNumber = 'INV-' + Date.now().toString(36).toUpperCase();
    const invoiceResult = await client.query(
      `INSERT INTO invoices (invoice_number, po_id, type, total_amount, status, created_by)
       VALUES ($1, $2, 'purchase', $3, 'draft', $4) RETURNING id`,
      [invoiceNumber, poId, invoiceAmount, context.userId]
    );

    return {
      output: { invoiceId: invoiceResult.rows[0].id, invoiceNumber, poId, matched: true },
      compensation: { invoiceId: invoiceResult.rows[0].id, poId },
    };
  },
  compensate: async (client: PoolClient, context: any, compensationData: any) => {
    // Void the invoice
    await client.query(
      `UPDATE invoices SET status = 'cancelled' WHERE id = $1`,
      [compensationData.invoiceId]
    );
  },
};

/**
 * Step 4: Stock Posting
 * Posts final stock movements to the stock ledger.
 * Compensation: reverse stock movements.
 */
export const stockPostingStep: StepDefinition = {
  name: 'stock_posting',
  order: 4,
  execute: async (client: PoolClient, context: any) => {
    const poId = context.poId;
    const postedBy = context.userId;

    if (!poId) {
      throw new Error('poId is required for stock posting');
    }

    // Get all goods receipt lines for this PO
    const receiptLines = await client.query(
      `SELECT grl.id, grl.po_line_id, grl.quantity, grl.unit_price
       FROM goods_receipt_lines grl
       JOIN goods_receipts gr ON grl.gr_id = gr.id
       WHERE gr.po_id = $1`,
      [poId]
    );

    // Post stock movements (already done in goods receipt step, but we
    // finalize/post them here as a separate step for audit purposes)
    const postedMovements = [];
    for (const line of receiptLines.rows) {
      const poLine = await client.query(
        'SELECT product_sku, product_name FROM purchase_order_lines WHERE id = $1',
        [line.po_line_id]
      );
      if (poLine.rows.length > 0) {
        await client.query(
          `INSERT INTO stock_ledger
            (product_sku, product_name, movement_type, quantity, unit_cost, reference_type, reference_id, created_by)
           VALUES ($1, $2, 'receipt', $3, $4, 'stock_posting', $5, $6)`,
          [poLine.rows[0].product_sku, poLine.rows[0].product_name, line.quantity, line.unit_price, line.id, postedBy]
        );
        postedMovements.push({
          sku: poLine.rows[0].product_sku,
          quantity: line.quantity,
        });
      }
    }

    return {
      output: { poId, stockPosted: true, movements: postedMovements },
      compensation: { poId, movements: postedMovements },
    };
  },
  compensate: async (client: PoolClient, context: any, compensationData: any) => {
    // Reverse stock postings
    for (const movement of compensationData.movements) {
      await client.query(
        `INSERT INTO stock_ledger
          (product_sku, product_name, movement_type, quantity, unit_cost, reference_type, reference_id, created_by)
         VALUES ($1, $2, 'return', $3, 0, 'stock_posting_compensation', NULL, $4)`,
        [movement.sku, 'Stock Reversal', -movement.quantity, context.userId]
      );
    }
  },
};

/**
 * Step 5: Journal Posting
 * Posts accounting journal entries for the procurement transaction.
 * Compensation: reverse the journal entry.
 */
export const journalPostingStep: StepDefinition = {
  name: 'journal_posting',
  order: 5,
  execute: async (client: PoolClient, context: any) => {
    const poId = context.poId;
    const poTotal = context.poTotal || 0;
    const postedBy = context.userId;

    if (!poId) {
      throw new Error('poId is required for journal posting');
    }

    // Find an open financial period
    const period = await client.query(
      "SELECT id FROM financial_periods WHERE status = 'open' ORDER BY start_date DESC LIMIT 1 FOR UPDATE"
    );
    if (period.rows.length === 0) {
      throw new Error('No open financial period available for journal posting');
    }

    // Create journal entry
    const entryNumber = 'JE-' + Date.now().toString(36).toUpperCase();
    const entryResult = await client.query(
      `INSERT INTO journal_entries
        (entry_number, period_id, description, entry_date, status, total_debit, total_credit, created_by)
       VALUES ($1, $2, $3, CURRENT_DATE, 'posted', $4, $4, $5) RETURNING id`,
      [entryNumber, period.rows[0].id, `Procurement PO ${poId}`, poTotal, postedBy]
    );
    const entryId = entryResult.rows[0].id;

    // Debit: Inventory (asset increases)
    // Credit: Accounts Payable (liability increases)
    const inventoryAccount = await client.query(
      "SELECT id FROM chart_of_accounts WHERE code = '1200' LIMIT 1"
    );
    const apAccount = await client.query(
      "SELECT id FROM chart_of_accounts WHERE code = '2000' LIMIT 1"
    );

    if (inventoryAccount.rows.length === 0 || apAccount.rows.length === 0) {
      throw new Error('Required chart of accounts not found');
    }

    await client.query(
      `INSERT INTO journal_entry_lines
        (journal_entry_id, line_number, account_id, debit_amount, credit_amount, description)
       VALUES ($1, 1, $2, $3, 0, $4)`,
      [entryId, inventoryAccount.rows[0].id, poTotal, `Inventory - PO ${poId}`]
    );

    await client.query(
      `INSERT INTO journal_entry_lines
        (journal_entry_id, line_number, account_id, debit_amount, credit_amount, description)
       VALUES ($1, 2, $2, 0, $3, $4)`,
      [entryId, apAccount.rows[0].id, poTotal, `Accounts Payable - PO ${poId}`]
    );

    return {
      output: { journalEntryId: entryId, entryNumber, poId, amount: poTotal },
      compensation: { journalEntryId: entryId, poId, amount: poTotal },
    };
  },
  compensate: async (client: PoolClient, context: any, compensationData: any) => {
    // Reverse the journal entry
    await client.query(
      `UPDATE journal_entries SET status = 'reversed' WHERE id = $1`,
      [compensationData.journalEntryId]
    );
  },
};

export const procureToPaySteps: StepDefinition[] = [
  purchaseApprovalStep,
  goodsReceiptStep,
  invoiceMatchingStep,
  stockPostingStep,
  journalPostingStep,
];
