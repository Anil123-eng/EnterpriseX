import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import HomePage from './page';

jest.mock('@/lib/auth-context', () => ({
  useAuth: () => ({
    user: null,
    token: null,
    login: jest.fn(),
    logout: jest.fn(),
    isLoading: false,
  }),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => '/',
}));

describe('HomePage', () => {
  it('renders the hero heading and navigation', () => {
    render(<HomePage />);
    expect(screen.getAllByText(/EnterpriseX/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Complete Business Control/i)).toBeInTheDocument();
    expect(screen.getAllByText(/One ERP/)).toHaveLength(2);
  });

  it('renders navigation links and action buttons', () => {
    render(<HomePage />);
    expect(screen.getAllByText('Home')).toHaveLength(2);
    expect(screen.getByText('Modules')).toBeInTheDocument();
    expect(screen.getAllByText('Login')).toHaveLength(2);
    expect(screen.getAllByText('Get Started')).toHaveLength(2);
  });

  it('renders the key modules cards', () => {
    render(<HomePage />);
    expect(screen.getByText(/Key Modules/i)).toBeInTheDocument();
    // Module descriptions are unique (module names also appear in hero illustration).
    expect(screen.getByText('Manage vendors, purchase orders, and goods receipts.')).toBeInTheDocument();
    expect(screen.getByText('Track stock levels, movements, and ledger entries.')).toBeInTheDocument();
    expect(screen.getByText('Process orders, invoices, and customer payments.')).toBeInTheDocument();
    expect(screen.getByText('Chart of accounts, journal entries, and financial reporting.')).toBeInTheDocument();
  });

  it('renders the footer with copyright and links', () => {
    render(<HomePage />);
    expect(screen.getByText(/© 2026 EnterpriseX/i)).toBeInTheDocument();
    expect(screen.getAllByText('Contact')).toHaveLength(2);
    expect(screen.getAllByText('Login')).toHaveLength(2);
    expect(screen.getByText('Register')).toBeInTheDocument();
  });
});
