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
  const { authMode, activeSection, logout } = useEduVault();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
