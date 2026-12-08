import { Outlet, useLocation } from 'react-router-dom';
import { PrivacyPanel, PrivacySheet } from '../components/PrivacyPanel';
import { TopBar } from '../components/TopBar';
import { TraditionalBanner } from '../components/TraditionalBanner';

export function Layout() {
  const { pathname } = useLocation();
  const lender = pathname.startsWith('/lender');
  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <TopBar />
      {lender ? (
        <main id="main" className="mx-auto max-w-7xl px-4 py-6">
          <Outlet />
        </main>
      ) : (
        <div className="mx-auto max-w-7xl px-4 py-6 pb-24 lg:pb-6">
          <TraditionalBanner />
          <div className="grid gap-6 lg:grid-cols-12">
            <main id="main" className="min-w-0 lg:col-span-7">
              <Outlet />
            </main>
            <div className="lg:col-span-5">
              <PrivacyPanel />
            </div>
          </div>
          <PrivacySheet />
        </div>
      )}
    </div>
  );
}
