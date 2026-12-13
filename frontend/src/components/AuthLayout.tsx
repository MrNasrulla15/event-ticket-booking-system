import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Ticket } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  notice?: string;
  errorMessage: string | null;
  footerText: string;
  footerLinkText: string;
  footerLinkTo: string;
  children: ReactNode;
}

/**
 * Shared centered card layout for Login and Register screens.
 */
export function AuthLayout({
  title,
  subtitle,
  notice,
  errorMessage,
  footerText,
  footerLinkText,
  footerLinkTo,
  children,
}: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-card">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white">
            <Ticket className="h-5 w-5 text-coral-500" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-navy-900">{title}</h1>
            <p className="text-sm text-navy-600">{subtitle}</p>
          </div>
        </div>

        {notice && (
          <div
            role="status"
            className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
          >
            {notice}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-coral-100 bg-coral-50 px-3.5 py-2.5 text-sm font-medium text-coral-700"
          >
            {errorMessage}
          </div>
        )}

        {children}

        <p className="mt-6 text-center text-sm text-navy-600">
          {footerText}{' '}
          <Link
            to={footerLinkTo}
            className="font-semibold text-coral-600 hover:text-coral-700"
          >
            {footerLinkText}
          </Link>
        </p>
      </div>
    </main>
  );
}
