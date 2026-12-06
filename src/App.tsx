/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AuthGate } from './components/AuthGate';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { EduVaultProvider, useEduVault } from './context/EduVaultContext';
import { AcademicsView } from './views/AcademicsView';
import { AdminView } from './views/AdminView';
import { AiAssistantView } from './views/AiAssistantView';
import { AnnouncementsView } from './views/AnnouncementsView';
import { ComplaintsView } from './views/ComplaintsView';
import { DocumentsView } from './views/DocumentsView';
import { FeesView } from './views/FeesView';
import { OverviewView } from './views/OverviewView';
import { ProfileView } from './views/ProfileView';
import { ServicesView } from './views/ServicesView';

function EduVaultShell() {
  const {
    authMode,
    activeSection,
    logout,
    needsEmailVerification,
    resendVerificationEmail,
    refreshFirebaseAuthUser,
  } = useEduVault();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [authMode, activeSection]);

  if (authMode === 'unauthenticated') {
    return <AuthGate />;
  }

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex">
      <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />

        {authMode === 'sandbox' && (
          <div
            role="status"
            aria-label="Demo mode notice"
            className="no-print bg-amber-50 border-b border-amber-200 px-4 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-950"
          >
            <p className="leading-relaxed">
              <strong className="font-semibold">Demo data:</strong> Viewing preloaded sample records. Actions like upload, submit, verify, reject, and payment update this browser session only and do not save to the database.
            </p>
            <button
              type="button"
              onClick={logout}
              className="self-start sm:self-auto px-3 py-1 text-xs font-semibold bg-white border border-amber-300 text-amber-950 rounded hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              Exit Demo &amp; Sign In
            </button>
          </div>
        )}

        {authMode === 'firebase' && needsEmailVerification && (
          <div
            role="status"
            aria-label="Email verification required"
            className="no-print bg-amber-50 border-b border-amber-200 px-4 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-950"
          >
            <div className="space-y-0.5">
              <p className="leading-relaxed">
                <strong className="font-semibold">Email verification required for cloud writes:</strong> Verify your email address to save changes to Firestore, or sign in with Google for instant verification.
              </p>
              {verifyNotice && <p className="text-[#0F766E] font-medium">{verifyNotice}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const res = await resendVerificationEmail();
                  setVerifyNotice(res.message);
                }}
                className="px-3 py-1 text-xs font-semibold bg-white border border-amber-300 text-amber-950 rounded hover:bg-amber-100 whitespace-nowrap"
              >
                Send Verification Email
              </button>
              <button
                type="button"
                onClick={async () => {
                  await refreshFirebaseAuthUser();
                }}
                className="px-3 py-1 text-xs font-semibold bg-[#0D9488] text-white rounded hover:bg-[#0F766E] whitespace-nowrap"
              >
                Refresh Status
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-8 max-w-[1400px] w-full mx-auto">
          {activeSection === 'overview' && <OverviewView />}
          {activeSection === 'profile' && <ProfileView />}
          {activeSection === 'academics' && <AcademicsView />}
          {activeSection === 'documents' && <DocumentsView />}
          {activeSection === 'services' && <ServicesView />}
          {activeSection === 'fees' && <FeesView />}
          {activeSection === 'complaints' && <ComplaintsView />}
          {activeSection === 'announcements' && <AnnouncementsView />}
          {activeSection === 'assistant' && <AiAssistantView />}
          {activeSection === 'admin' && <AdminView />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EduVaultProvider>
        <EduVaultShell />
      </EduVaultProvider>
    </ErrorBoundary>
  );
}
