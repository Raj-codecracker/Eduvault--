import { useState } from 'react';
import { Bell, LogOut, Menu, Search } from 'lucide-react';
import { type NavSection, useEduVault } from '../context/EduVaultContext';
import { ROLE_LABELS, searchEduVaultRecords } from '../domain/eduvaultEngine';
import type { UserRole } from '../domain/types';

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Dashboard Overview',
  profile: 'Student Digital Profile',
  academics: 'Academic Records & Attendance',
  documents: 'Digital Document Vault',
  services: 'Service Requests & Approvals',
  fees: 'Fee & Financial Ledger',
  complaints: 'Complaints & Grievances',
  announcements: 'Institutional Announcements',
  assistant: 'EduVault AI Assistant',
  admin: 'Governance, Workflows & Audit',
};

export function TopBar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const {
    authMode,
    currentUser,
    currentPrivateInfo,
    activeSection,
    setActiveSection,
    switchSandboxRole,
    logout,
    requests,
    documents,
    academics,
    complaints,
    announcements,
    users,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useEduVault();

  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const visibleNotifications = notifications.filter(
    (n) => currentUser.role !== 'student' || n.recipientId === currentUser.uid
  );
  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const searchResults = searchEduVaultRecords(
    searchQuery,
    { requests, documents, academics, complaints, announcements, users },
    currentUser.role,
    currentUser.uid
  );

  const totalSearchHits =
    searchResults.requests.length +
    searchResults.documents.length +
    searchResults.academics.length +
    searchResults.complaints.length +
    searchResults.announcements.length +
    searchResults.users.length;

  const navigateFromSearch = (section: NavSection) => {
    setActiveSection(section);
    setSearchQuery('');
  };

  return (
    <header className="no-print bg-white border-b border-slate-200 px-4 lg:px-8 py-3 flex flex-wrap md:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5 md:gap-6">
      <button
        type="button"
        onClick={onOpenMobileNav}
        aria-label="Open navigation menu"
        className="order-1 lg:hidden p-2 text-slate-700 hover:text-[#0F1E36] rounded-md border border-slate-200 shrink-0"
      >
        <Menu className="w-4 h-4" aria-hidden="true" />
      </button>

      <div className="order-3 md:order-2 w-full md:w-auto md:flex-1 min-w-0">
        <h1 className="text-base lg:text-lg font-bold text-[#0F1E36] leading-snug">
          {SECTION_TITLES[activeSection]}
        </h1>
        <p className="text-xs text-slate-600 truncate">
          {authMode === 'firebase'
            ? `${currentUser.email || currentPrivateInfo.email} · ${ROLE_LABELS[currentUser.role]}`
            : `${currentUser.department} · ${ROLE_LABELS[currentUser.role]} (Demo)`}
        </p>
      </div>

      <div className="order-4 md:order-3 relative hidden md:block flex-1 max-w-md">
        <label htmlFor="global-eduvault-search" className="sr-only">
          Search EduVault records
        </label>
        <Search
          className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          id="global-eduvault-search"
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search requests, documents, subjects, notices..."
          className="w-full pl-9 pr-3 py-2 text-sm bg-[#F4F6FA] border border-slate-200 rounded-md text-[#0F172A] placeholder:text-slate-500 focus:outline-none focus:border-[#0D9488] focus:bg-white transition-colors"
        />
        {searchQuery.trim().length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg z-50 max-h-80 overflow-y-auto divide-y divide-slate-100">
            {totalSearchHits === 0 ? (
              <div className="p-4 text-xs text-slate-600">
                No matching records found within your access scope.
              </div>
            ) : (
              <>
                {searchResults.requests.slice(0, 3).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => navigateFromSearch('services')}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1E36] truncate">
                        {r.serviceType} · {r.requestCode}
                      </p>
                      <p className="text-xs text-slate-600 truncate">{r.purpose}</p>
                    </div>
                    <span className="text-xs text-[#0F766E] font-medium shrink-0">Request</span>
                  </button>
                ))}
                {searchResults.documents.slice(0, 3).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => navigateFromSearch('documents')}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1E36] truncate">{d.title}</p>
                      <p className="text-xs text-slate-600 truncate">
                        {d.category} · {d.status}
                      </p>
                    </div>
                    <span className="text-xs text-[#0F766E] font-medium shrink-0">Document</span>
                  </button>
                ))}
                {searchResults.academics.slice(0, 3).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => navigateFromSearch('academics')}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1E36] truncate">
                        {a.subjectCode} — {a.subjectName}
                      </p>
                      <p className="text-xs text-slate-600 truncate">Grade {a.grade}</p>
                    </div>
                    <span className="text-xs text-[#0F766E] font-medium shrink-0">Subject</span>
                  </button>
                ))}
                {searchResults.complaints.slice(0, 2).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => navigateFromSearch('complaints')}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1E36] truncate">
                        {c.complaintCode} — {c.subject}
                      </p>
                      <p className="text-xs text-slate-600 truncate">{c.status}</p>
                    </div>
                    <span className="text-xs text-[#0F766E] font-medium shrink-0">Complaint</span>
                  </button>
                ))}
                {searchResults.announcements.slice(0, 2).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => navigateFromSearch('announcements')}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1E36] truncate">{a.title}</p>
                      <p className="text-xs text-slate-600 truncate">{a.department}</p>
                    </div>
                    <span className="text-xs text-[#0F766E] font-medium shrink-0">Notice</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      <div className="order-2 md:order-4 ml-auto md:ml-0 flex flex-wrap items-center justify-end gap-2 shrink-0">
        {authMode === 'sandbox' ? (
          <div className="flex items-center gap-1.5">
            <label htmlFor="role-switcher" className="sr-only">
              Active Demo Role
            </label>
            <select
              id="role-switcher"
              value={currentUser.role}
              onChange={(e) => switchSandboxRole(e.target.value as UserRole)}
              className="max-w-[148px] sm:max-w-none truncate text-xs font-medium bg-[#F4F6FA] border border-slate-200 rounded-md px-2 py-2 text-[#0F1E36] focus:outline-none focus:border-[#0D9488]"
            >
              <option value="student">Demo: Student</option>
              <option value="faculty">Demo: Faculty</option>
              <option value="coordinator">Demo: Dept. Coordinator</option>
              <option value="hod">Demo: HOD</option>
              <option value="admin">Demo: Administrator</option>
              <option value="super_admin">Demo: Super Admin</option>
            </select>
          </div>
        ) : (
          <span className="hidden lg:inline-block text-xs font-medium text-[#0F766E] bg-teal-50 border border-teal-200 px-2.5 py-1.5 rounded-md max-w-[220px] truncate">
            {currentUser.email || currentPrivateInfo.email}
          </span>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={notifOpen}
            className="relative p-2 text-slate-600 hover:text-[#0F1E36] border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
          >
            <Bell className="w-4 h-4" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#0D9488] text-white text-[10px] font-mono font-semibold rounded flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-lg shadow-lg z-50">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#0F1E36]">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-xs font-medium text-[#0F766E] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {visibleNotifications.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500">No notifications at this time.</div>
                ) : (
                  visibleNotifications.slice(0, 8).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                        n.read ? 'opacity-70' : 'bg-teal-50/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0F1E36]">{n.title}</span>
                        {!n.read && <span className="text-[11px] font-medium text-[#0F766E]">New</span>}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={logout}
          aria-label="Sign out of EduVault"
          className="px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
