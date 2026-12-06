import { useState } from 'react';
import {
  ArrowRight,
  Bot,
  FileText,
  FolderLock,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusText } from '../components/StatusText';
import { useEduVault } from '../context/EduVaultContext';
import {
  calculateAcademicSummary,
  calculateAttendancePercentage,
  isStaffRole,
} from '../domain/eduvaultEngine';

export function OverviewView() {
  const {
    currentUser,
    setActiveSection,
    academics,
    documents,
    requests,
    fees,
    complaints,
    announcements,
    departments,
    users,
  } = useEduVault();

  const staff = isStaffRole(currentUser.role);
  const [insights, setInsights] = useState<{
    executiveSummary: string;
    bottlenecks: string[];
    recommendations: string[];
  } | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);

  const myAcademics = academics.filter((a) => a.ownerId === currentUser.uid);
  const summary = calculateAcademicSummary(myAcademics);

  const scopedRequests = staff
    ? requests
    : requests.filter((r) => r.ownerId === currentUser.uid);
  const scopedDocs = staff
    ? documents
    : documents.filter((d) => d.ownerId === currentUser.uid);
  const scopedFees = staff
    ? fees
    : fees.filter((f) => f.ownerId === currentUser.uid);
  const scopedComplaints = staff
    ? complaints
    : complaints.filter((c) => c.ownerId === currentUser.uid);

  const pendingRequests = scopedRequests.filter(
    (r) => !['Completed', 'Cancelled', 'Rejected'].includes(r.status)
  );
  const pendingDocs = scopedDocs.filter((d) => d.status === 'Pending Verification');
  const pendingFeesTotal = scopedFees
    .filter((f) => f.status !== 'Paid')
    .reduce((acc, f) => acc + f.amount, 0);

  const studentChartData = myAcademics.map((a) => ({
    subject: a.subjectCode,
    attendance: calculateAttendancePercentage(a.attendedClasses, a.totalClasses),
    score: Math.round((a.internalMarks + a.externalMarks) / 2),
  }));

  const deptChartData = departments.map((d) => ({
    department: d.code,
    attendance: d.avgAttendance,
    students: Math.round(d.studentCount / 5),
  }));

  const handleGenerateAiInsights = async () => {
    setInsightsLoading(true);
    setInsightsError(null);
    try {
      const resp = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          departmentSummary: departments.map((d) => ({
            department: d.name,
            pendingRequests: requests.filter(
              (r) => r.department === d.name && r.status !== 'Completed'
            ).length,
            avgResolutionDays: 2.1,
            pendingVerifications: pendingDocs.length,
            openComplaints: complaints.filter(
              (c) => c.department === d.name && c.status !== 'Closed'
            ).length,
          })),
          topComplaintCategories: [
            { category: 'Infrastructure Issues', count: complaints.filter((c) => c.category === 'Infrastructure Issues').length },
            { category: 'Examination Issues', count: complaints.filter((c) => c.category === 'Examination Issues').length },
          ],
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not generate AI insights.');
      }
      setInsights(data);
    } catch (err) {
      setInsightsError(err instanceof Error ? err.message : 'Insights request failed.');
    } finally {
      setInsightsLoading(false);
    }
  };

  if (!staff) {
    return (
      <div className="space-y-6">
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Overall Attendance</p>
            <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
              {summary.overallAttendance}%
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {summary.lowAttendanceSubjects.length > 0
                ? `${summary.lowAttendanceSubjects.length} subject below 75%`
                : 'All subjects above 75%'}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Semester {currentUser.semester} GPA</p>
            <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
              {summary.gpa.toFixed(2)}
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              {summary.totalCredits} Credits Enrolled
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Active Service Requests</p>
            <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
              {pendingRequests.length}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {(() => {
                const count = scopedRequests.filter((r) => r.certificateIssued).length;
                return `${count} certificate${count === 1 ? '' : 's'} ready`;
              })()}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Pending Fee Balance</p>
            <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
              ₹{pendingFeesTotal.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {scopedFees.filter((f) => f.status === 'Paid').length} paid receipts stored
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#0F1E36]">
                  Subject Attendance & Marks Overview
                </h2>
                <p className="text-xs text-slate-500">
                  Semester {currentUser.semester} · {currentUser.course}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('academics')}
                className="text-xs font-medium text-[#0F766E] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>Full Academics</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={studentChartData} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="attendance" name="Attendance %" fill="#0F1E36" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="score" name="Avg Marks" fill="#0D9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">Quick Student Actions</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Start common institutional workflows directly from your dashboard.
              </p>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setActiveSection('services')}
                className="w-full text-left p-3.5 border border-slate-200 rounded-md hover:border-[#0D9488] transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <FileText className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-[#0F1E36]">Apply for Certificate or Leave</p>
                    <p className="text-xs text-slate-500">Bonafide, Transcript, Leave, ID Replacement</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('documents')}
                className="w-full text-left p-3.5 border border-slate-200 rounded-md hover:border-[#0D9488] transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <FolderLock className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-[#0F1E36]">Upload to Digital Document Vault</p>
                    <p className="text-xs text-slate-500">
                      {scopedDocs.length} documents · {pendingDocs.length} pending review
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('assistant')}
                className="w-full text-left p-3.5 border border-slate-200 rounded-md hover:border-[#0D9488] transition-colors flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <Bot className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-[#0F1E36]">Ask EduVault AI Assistant</p>
                    <p className="text-xs text-slate-500">Track statuses, find documents, or plan requests</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#0F1E36]">Recent Service Requests</h2>
              <button
                type="button"
                onClick={() => setActiveSection('services')}
                className="text-xs font-medium text-[#0F766E] hover:underline"
              >
                View All Requests
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {scopedRequests.slice(0, 4).map((req) => (
                <div key={req.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F1E36] truncate">
                      {req.serviceType}
                    </p>
                    <p className="text-xs text-slate-500 font-mono truncate">
                      {req.requestCode} · Assigned: {req.assignedRole}
                    </p>
                  </div>
                  <StatusText status={req.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#0F1E36]">Institutional Notices</h2>
              <button
                type="button"
                onClick={() => setActiveSection('announcements')}
                className="text-xs font-medium text-[#0F766E] hover:underline"
              >
                All Notices
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {announcements.slice(0, 3).map((ann) => (
                <div key={ann.id} className="py-3 space-y-1">
                  <p className="text-sm font-semibold text-[#0F1E36]">{ann.title}</p>
                  <p className="text-xs text-slate-500">
                    {ann.department} · {ann.authorName}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // Staff / Coordinator / HOD / Admin / Super Admin Dashboard
  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Pending Service Approvals</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {pendingRequests.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {scopedRequests.filter((r) => r.status === 'Completed').length} completed total
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Document Verification Queue</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {pendingDocs.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {scopedDocs.filter((d) => d.status === 'Verified').length} verified records
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Open Grievances</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {scopedComplaints.filter((c) => !['Resolved', 'Closed'].includes(c.status)).length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {scopedComplaints.filter((c) => c.escalated).length} escalated priority
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Institutional Accounts</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {users.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">{departments.length} active departments</p>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">
                Department Attendance Benchmarks
              </h2>
              <p className="text-xs text-slate-500">
                Average student attendance across academic departments
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSection('services')}
              className="px-3 py-1.5 text-xs font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] whitespace-nowrap shrink-0"
            >
              Open Approval Queue
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="department" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="attendance" name="Avg Attendance %" fill="#0F1E36" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">AI Administrative Insights</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Analyze department bottlenecks and verification workload via Gemini.
              </p>
            </div>
            <button
              type="button"
              onClick={handleGenerateAiInsights}
              disabled={insightsLoading}
              className="px-3 py-1.5 text-xs font-medium bg-[#0F1E36] text-white rounded-md hover:bg-[#1A2F52] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{insightsLoading ? 'Analyzing...' : 'Generate Insights'}</span>
            </button>
          </div>

          {insightsError && (
            <div
              role="alert"
              className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md"
            >
              {insightsError}
            </div>
          )}

          {insights ? (
            <div className="space-y-3 text-xs text-slate-700">
              <p className="leading-relaxed">{insights.executiveSummary}</p>
              <div>
                <p className="font-semibold text-[#0F1E36]">Key Bottlenecks</p>
                <ul className="list-disc pl-4 mt-1 space-y-0.5">
                  {insights.bottlenecks.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-[#0F1E36]">Recommendations</p>
                <ul className="list-disc pl-4 mt-1 space-y-0.5">
                  {insights.recommendations.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-[#F4F6FA] border border-slate-200 rounded-md text-xs text-slate-600 leading-relaxed">
              Click <strong>Generate Insights</strong> to synthesize active service queues, document verification counts, and complaint categories across departments.
            </div>
          )}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[#0F1E36]">Active Service Request Queue</h2>
          <button
            type="button"
            onClick={() => setActiveSection('services')}
            className="text-xs font-medium text-[#0F766E] hover:underline"
          >
            Process Requests
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-2.5 pr-4 font-medium">Request ID</th>
                <th className="py-2.5 pr-4 font-medium">Student</th>
                <th className="py-2.5 pr-4 font-medium">Service</th>
                <th className="py-2.5 pr-4 font-medium">Stage Owner</th>
                <th className="py-2.5 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedRequests.slice(0, 5).map((req) => (
                <tr key={req.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-mono text-xs font-medium text-[#0F1E36]">
                    {req.requestCode}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-[#0F1E36]">{req.studentName}</div>
                    <div className="text-xs text-slate-500 font-mono">{req.enrollmentId}</div>
                  </td>
                  <td className="py-3 pr-4 text-slate-700">{req.serviceType}</td>
                  <td className="py-3 pr-4 text-xs text-slate-600">{req.assignedRole}</td>
                  <td className="py-3 text-right">
                    <StatusText status={req.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
