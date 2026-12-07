import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { requestIdMiddleware, authMiddleware, errorHandler, notFoundHandler, requireAuth, requireRole } from './middleware';
import authRoutes from './routes/auth';
import organizationRoutes from './routes/organizations';
import branchRoutes from './routes/branches';
import departmentRoutes from './routes/departments';
import warehouseRoutes from './routes/warehouses';
import moduleAccessRoutes from './routes/module-access';
import approvalLimitRoutes from './routes/approval-limits';
import vendorRoutes from './routes/vendors';
import purchaseOrderRoutes from './routes/purchase-orders';
import goodsReceiptRoutes from './routes/goods-receipts';
import stockLedgerRoutes from './routes/stock-ledger';
import salesOrderRoutes from './routes/sales-orders';
import invoiceRoutes from './routes/invoices';
import invoicingRoutes from './routes/invoicing';
import paymentRoutes from './routes/payments';
import financeRoutes from './routes/finance';
import approvalRoutes from './routes/approvals';
import accountRoutes from './routes/chart-of-accounts';
import journalEntryRoutes from './routes/journal-entries';
import financialPeriodRoutes from './routes/financial-periods';
import auditRoutes from './routes/audit-trail';
import workflowRoutes from './routes/workflows';
import integrationRoutes from './routes/integrations';
import incidentRoutes from './routes/incidents';

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3003', credentials: true }));
app.use(express.json());

app.use(requestIdMiddleware);
app.use(authMiddleware);

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/organizations', organizationRoutes);
app.use('/api/v1/branches', branchRoutes);
app.use('/api/v1/departments', departmentRoutes);
app.use('/api/v1/warehouses', warehouseRoutes);
app.use('/api/v1/module-access', moduleAccessRoutes);
app.use('/api/v1/approval-limits', approvalLimitRoutes);
app.use('/api/v1/accounts', accountRoutes);
app.use('/api/v1/vendors', vendorRoutes);
app.use('/api/v1/purchase-orders', purchaseOrderRoutes);
app.use('/api/v1/goods-receipts', goodsReceiptRoutes);
app.use('/api/v1/stock-ledger', stockLedgerRoutes);
app.use('/api/v1/sales-orders', salesOrderRoutes);
app.use('/api/v1/invoices', invoiceRoutes);
app.use('/api/v1/invoicing', invoicingRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/finance', financeRoutes);
app.use('/api/v1/approvals', approvalRoutes);
app.use('/api/v1/journal-entries', journalEntryRoutes);
app.use('/api/v1/financial-periods', financialPeriodRoutes);
app.use('/api/v1/audit-trail', auditRoutes);
app.use('/api/v1/workflows', workflowRoutes);
app.use('/api/v1/integrations', integrationRoutes);
app.use('/api/v1/incidents', incidentRoutes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'api', version: process.env.API_VERSION || 'v1' });
});

let requestCount = 0;
app.use((_req, _res, next) => {
  requestCount++;
  next();
});

app.get('/metrics', (_req, res) => {
  res.set('Content-Type', 'text/plain');
  res.send(`# HELP enterprisex_api_requests_total Total number of HTTP requests.\n# TYPE enterprisex_api_requests_total counter\nenterprisex_api_requests_total ${requestCount}\n`);
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
