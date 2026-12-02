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
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Modules')).toBeInTheDocument();
    expect(screen.getByText('Login')).toBeInTheDocument();
    expect(screen.getAllByText('Get Started')).toHaveLength(2);
  });

  it('renders the key modules cards', () => {
    render(<HomePage />);
    expect(screen.getByText(/Key Modules/i)).toBeInTheDocument();
    // Module descriptions are unique (module names also appear in hero illustration).
    expect(screen.getByText('Manage purchases and vendors efficiently.')).toBeInTheDocument();
    expect(screen.getByText('Track stock and manage inventory.')).toBeInTheDocument();
    expect(screen.getByText('Process orders and grow your business.')).toBeInTheDocument();
    expect(screen.getByText('Handle accounts and financial transactions.')).toBeInTheDocument();
  });

  it('renders the footer with copyright and links', () => {
    render(<HomePage />);
    expect(screen.getByText(/© 2026 EnterpriseX/i)).toBeInTheDocument();
    expect(screen.getByText('Contact')).toBeInTheDocument();
    expect(screen.getByText('Support')).toBeInTheDocument();
  });
});
