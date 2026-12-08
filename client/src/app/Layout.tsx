import { Outlet, useLocation } from 'react-router-dom';
import { DraftBanner } from '../components/DraftBanner';
import { PrivacyPanel, PrivacySheet } from '../components/PrivacyPanel';
import { TopBar } from '../components/TopBar';
import { TraditionalBanner } from '../components/TraditionalBanner';
import { UpdatePrompt } from '../components/UpdatePrompt';
import { useClassificationSync } from '../lib/useClassificationSync';
import { useStatementAnalysis } from '../lib/useStatementAnalysis';
import { useApplication } from '../stores/application';
import { useLiveValues } from '../stores/liveValues';
import { useDraftPersistence } from '../vault/draft';
import { useDeferredResults } from '../features/precheck/deferred';
import { useOutboxFlusher } from '../outbox/outbox';
import { useReferenceTracker } from '../stores/references';
import { useEffect } from 'react';

export function Layout() {
  const { pathname } = useLocation();
  const lender = pathname.startsWith('/lender');
  const formKey = useApplication((s) => s.formKey);
  useEffect(() => useLiveValues.getState().clear(), [formKey]);
  useClassificationSync();
  useStatementAnalysis();
  useDraftPersistence();
  useOutboxFlusher();
  useDeferredResults();
  useReferenceTracker();
  return (
    <div className="min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <TopBar />
      <UpdatePrompt />
      {lender ? (
        <main id="main" className="mx-auto max-w-7xl px-4 py-6">
          <Outlet />
        </main>
      ) : (
        <div className="mx-auto max-w-7xl px-4 py-6 pb-24 lg:pb-6">
          <TraditionalBanner />
          <DraftBanner />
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
