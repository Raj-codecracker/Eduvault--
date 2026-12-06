import { useState } from 'react';
import { ArrowRight, Building2, FileCheck2, KeyRound, ShieldCheck, Workflow } from 'lucide-react';
import campusArchBanner from '../assets/images/campus_arch_banner_1796486664932.jpg';
import { useEduVault } from '../context/EduVaultContext';
import { ROLE_LABELS } from '../domain/eduvaultEngine';
import type { UserRole } from '../domain/types';

const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  student: 'Academic records, document vault, service requests, fees, and AI assistant.',
  faculty: 'Assigned students, attendance & marks entry, leave approvals, and notices.',
  coordinator: 'Department request triage, document verification, and escalation tracking.',
  hod: 'Department analytics, final request approvals, and faculty oversight.',
  admin: 'Institutional records, workflow builder, fee management, and audit logs.',
  super_admin: 'Multi-department governance, member access grants, and system-wide insights.',
};

export function AuthGate() {
  const { enterSandboxAsRole, signInWithGoogle, signInWithEmail, sendPasswordReset, authError } =
    useEduVault();

  const [loginMethod, setLoginMethod] = useState<'google' | 'password'>('google');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const roles: UserRole[] = ['student', 'faculty', 'coordinator', 'hod', 'admin', 'super_admin'];

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMessage(null);
    if (!emailInput.trim() || !passwordInput) return;
    setIsSubmitting(true);
    await signInWithEmail(emailInput, passwordInput);
    setIsSubmitting(false);
  };

  const handlePasswordReset = async () => {
    setResetMessage(null);
    const res = await sendPasswordReset(emailInput);
    setResetMessage(res.message);
  };

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 lg:px-10 py-4 flex items-center justify-between gap-8">
        <div className="text-lg font-bold tracking-tight text-[#0F1E36] whitespace-nowrap shrink-0">
          EduVault
        </div>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a href="#capabilities" className="hover:text-[#0F1E36] whitespace-nowrap shrink-0">
            Capabilities
          </a>
          <a href="#roles" className="hover:text-[#0F1E36] whitespace-nowrap shrink-0">
            Role Access
          </a>
          <a href="#architecture" className="hover:text-[#0F1E36] whitespace-nowrap shrink-0">
            Workflows
          </a>
        </nav>
        <div className="shrink-0">
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] transition-colors whitespace-nowrap shrink-0"
          >
            Sign in with Google
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-10 lg:py-14 space-y-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="lg:col-span-6 p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-xs font-medium tracking-wide text-[#0F766E]">
                Centralised Student Digital Platform · Academic Year 2026–2027
              </p>
              <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-[#0F1E36] leading-tight [text-wrap:balance]">
                One Student Identity. Unified Records, Vault, and Workflows.
              </h1>
              <p className="text-sm lg:text-base text-slate-600 leading-relaxed max-w-xl">
                EduVault brings academic transcripts, attendance tracking, verified documents, automated certificate approvals, fee ledgers, and grievance resolution into a single role-governed institutional platform.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md"
              >
                {authError}
              </div>
            )}

            {resetMessage && (
              <div
                role="status"
                className="p-3 text-xs text-[#0F766E] bg-teal-50 border border-teal-200 rounded-md"
              >
                {resetMessage}
              </div>
            )}

            <div className="space-y-4 pt-2">
              <div className="p-4 bg-[#F4F6FA] border border-slate-200 rounded-lg space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-[#0F1E36]">
                      Live Institutional Account
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Sign in with Google or your institutional email &amp; password to sync with Firestore.
                    </p>
                  </div>
                  <div
                    role="tablist"
                    aria-label="Sign-in method"
                    className="inline-flex bg-white border border-slate-200 rounded-md p-0.5 shrink-0"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={loginMethod === 'google'}
                      onClick={() => setLoginMethod('google')}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                        loginMethod === 'google'
                          ? 'bg-[#0F1E36] text-white'
                          : 'text-slate-600 hover:text-[#0F1E36]'
                      }`}
                    >
                      Google
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={loginMethod === 'password'}
                      onClick={() => setLoginMethod('password')}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                        loginMethod === 'password'
                          ? 'bg-[#0F1E36] text-white'
                          : 'text-slate-600 hover:text-[#0F1E36]'
                      }`}
                    >
                      Email &amp; Password
                    </button>
                  </div>
                </div>

                {loginMethod === 'google' ? (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={signInWithGoogle}
                      className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                    >
                      <span>Sign in with Google</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handlePasswordSignIn} className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="auth-email"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Institutional Email
                        </label>
                        <input
                          id="auth-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="name@university.edu"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="auth-password"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Password
                        </label>
                        <input
                          id="auth-password"
                          type="password"
                          required
                          autoComplete="current-password"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="Enter password"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handlePasswordReset}
                        className="text-xs font-medium text-[#0F766E] hover:underline"
                      >
                        Forgot password?
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] disabled:opacity-60 inline-flex items-center gap-1.5"
                      >
                        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isSubmitting ? 'Signing in...' : 'Sign in with Email'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                <p className="text-xs text-slate-600">
                  Prefer to explore first? Try the interactive demo below (sample data only, not saved).
                </p>
                <a
                  href="#roles"
                  className="text-xs font-semibold text-[#0F1E36] hover:text-[#0F766E] whitespace-nowrap"
                >
                  Browse Demo Roles ↓
                </a>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] bg-[#0F1E36]">
            <img
              src={campusArchBanner}
              alt="Modern university academic building exterior"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F1E36]/80 via-[#0F1E36]/20 to-transparent flex items-end p-6">
              <div className="text-white">
                <p className="text-xs font-medium text-teal-200">
                  Evelyn Reid Institute · Connected Ecosystem
                </p>
                <p className="text-sm font-medium text-white/95 mt-0.5">
                  4 Academic Departments · 1,255 Enrolled Students · Automated SLA Routing
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="roles" className="space-y-4 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-[#0F1E36]">
                Demo Sandbox Preview (Sample Data Only)
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Explore preloaded demo accounts by role. Changes in demo mode stay in this browser session and do not save to Firebase.
              </p>
            </div>
            <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-md whitespace-nowrap self-start sm:self-auto">
              Demo Mode · Not Saved
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {roles.map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => enterSandboxAsRole(role)}
                className="text-left bg-[#F4F6FA] border border-slate-200 rounded-lg p-5 hover:border-[#0D9488] hover:bg-white transition-colors group flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold text-[#0F1E36] group-hover:text-[#0F766E] transition-colors">
                      {ROLE_LABELS[role]} (Demo)
                    </span>
                    <ArrowRight
                      className="w-4 h-4 text-slate-500 group-hover:text-[#0D9488] transition-colors shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {ROLE_DESCRIPTIONS[role]}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#0F766E]">
                  Launch {ROLE_LABELS[role]} Demo
                </span>
              </button>
            ))}
          </div>
        </section>

        <section id="capabilities" className="grid grid-cols-1 md:grid-cols-4 gap-4 border-t border-slate-200 pt-8">
          <div className="space-y-1.5">
            <FileCheck2 className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#0F1E36]">Digital Document Vault</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Structured storage for marksheets, identity proofs, and fee receipts with coordinator verification.
            </p>
          </div>
          <div className="space-y-1.5">
            <Workflow className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#0F1E36]">Configurable Workflows</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Multi-stage approval routing for Bonafide, Transcripts, and Leave with full audit trails.
            </p>
          </div>
          <div className="space-y-1.5">
            <Building2 className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#0F1E36]">Cross-Department Sync</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Faculty attendance, examination marks, finance receipts, and grievances connected in one ledger.
            </p>
          </div>
          <div id="architecture" className="space-y-1.5">
            <ShieldCheck className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#0F1E36]">AI Advisory Assistant</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Server-side Gemini guidance for request tracking, document categorization, and admin workload insights.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
