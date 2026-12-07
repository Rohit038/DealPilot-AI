import { useState } from 'react';
import { CRMProvider, useCRM } from './context/CRMContext.tsx';
import { Sidebar } from './components/layout/Sidebar.tsx';
import { Topbar } from './components/layout/Topbar.tsx';
import { DashboardView } from './components/dashboard/DashboardView.tsx';
import { LeadsView } from './components/leads/LeadsView.tsx';
import { AccountsView } from './components/accounts/AccountsView.tsx';
import { PipelineView } from './components/pipeline/PipelineView.tsx';
import { AIAssistantView } from './components/ai/AIAssistantView.tsx';
import { ForecastView } from './components/forecast/ForecastView.tsx';
import { ActivitiesView } from './components/activities/ActivitiesView.tsx';
import { ReportsView } from './components/reports/ReportsView.tsx';
import { SettingsView } from './components/settings/SettingsView.tsx';
import { ToastContainer } from './components/ui/ToastContainer.tsx';

function WorkspaceShell() {
  const { activeNav } = useCRM();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-slate-900 dark:bg-[#0B1220] dark:text-slate-100">
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />

      <div className="flex min-h-screen flex-col lg:pl-[252px]">
        <Topbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
          {activeNav === 'dashboard' && <DashboardView />}
          {activeNav === 'leads' && <LeadsView />}
          {activeNav === 'accounts' && <AccountsView />}
          {activeNav === 'pipeline' && <PipelineView />}
          {activeNav === 'ai-assistant' && <AIAssistantView />}
          {activeNav === 'forecast' && <ForecastView />}
          {activeNav === 'activities' && <ActivitiesView />}
          {activeNav === 'reports' && <ReportsView />}
          {activeNav === 'settings' && <SettingsView />}
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <CRMProvider>
      <WorkspaceShell />
    </CRMProvider>
  );
}
