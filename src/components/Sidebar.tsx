import { useEffect } from 'react';
import {
  BookOpen,
  Bot,
  CreditCard,
  FileText,
  FolderLock,
  LayoutDashboard,
  Megaphone,
  MessageSquareWarning,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import { type NavSection, useEduVault } from '../context/EduVaultContext';
import { ROLE_LABELS, isStaffRole } from '../domain/eduvaultEngine';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { authMode, currentUser, currentPrivateInfo, activeSection, setActiveSection } =
    useEduVault();
  const staff = isStaffRole(currentUser.role);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const navItems: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'Digital Profile', icon: UserCheck },
    { id: 'academics', label: 'Academics', icon: BookOpen },
    { id: 'documents', label: 'Document Vault', icon: FolderLock },
    { id: 'services', label: 'Service Requests', icon: FileText },
    { id: 'fees', label: 'Fees & Receipts', icon: CreditCard },
    { id: 'complaints', label: 'Complaints', icon: MessageSquareWarning },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'assistant', label: 'EduVault AI', icon: Bot },
  ];

  if (staff) {
    navItems.push({ id: 'admin', label: 'Governance & Workflows', icon: Shield });
  }

  const handleSelect = (id: NavSection) => {
    setActiveSection(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Primary Navigation"
        className={`no-print ${
          mobileOpen ? 'fixed inset-y-0 left-0 flex' : 'hidden'
        } lg:sticky lg:top-0 lg:flex z-40 w-[256px] h-screen shrink-0 bg-[#0F1E36] text-white flex-col justify-between`}
      >
        <div className="flex flex-col h-full">
          <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
            <div>
              <div className="text-lg font-bold tracking-tight text-white">EduVault</div>
              <div className="text-xs text-slate-300 mt-0.5">
                {ROLE_LABELS[currentUser.role]} ·{' '}
                {authMode === 'sandbox' ? 'Demo Mode' : 'Live Account'}
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md whitespace-nowrap ${
                    isActive
                      ? 'bg-[#0D9488] text-white'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-white/10">
            <div className="flex items-center gap-3">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt={currentUser.displayName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-md object-cover shrink-0 border border-white/20"
                />
              ) : (
                <div className="w-9 h-9 rounded-md bg-white/15 flex items-center justify-center text-xs font-semibold text-white shrink-0">
                  {currentUser.displayName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">{currentUser.displayName}</p>
                <p className="text-xs text-slate-300 truncate">
                  {currentUser.email || currentPrivateInfo.email}
                </p>
                <p className="text-[11px] text-slate-300 font-mono truncate">
                  {currentUser.enrollmentId}
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
