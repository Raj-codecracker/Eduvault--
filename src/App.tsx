/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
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
  const { authMode, activeSection } = useEduVault();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  if (authMode === 'unauthenticated') {
    return <AuthGate />;
  }

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex">
      <Sidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar onOpenMobileNav={() => setMobileNavOpen(true)} />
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
