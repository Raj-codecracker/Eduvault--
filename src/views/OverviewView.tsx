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
  Cell,
  ReferenceLine,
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
  isTerminalRequestStatus,
} from '../domain/eduvaultEngine';
import { postAiJson } from '../lib/api';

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
    (r) => !isTerminalRequestStatus(r.status)
  );
  const pendingDocs = scopedDocs.filter((d) => d.status === 'Pending Verification');
  const uniqueDocOwners = new Set(scopedDocs.map((d) => d.ownerId)).size;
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
      const data = await postAiJson<{
        executiveSummary: string;
        bottlenecks: string[];
        recommendations: string[];
      }>('/api/ai/insights', {
        departmentSummary: departments.map((d) => ({
          department: d.name,
          pendingRequests: requests.filter(
            (r) => r.department === d.name && !isTerminalRequestStatus(r.status)
          ).length,
          avgResolutionDays: 2.1,
          pendingVerifications: pendingDocs.length,
          openComplaints: complaints.filter(
            (c) => c.department === d.name && c.status !== 'Closed'
          ).length,
        })),
        topComplaintCategories: [
          {
            category: 'Infrastructure Issues',
            count: complaints.filter((c) => c.category === 'Infrastructure Issues').length,
          },
          {
            category: 'Examination Issues',
            count: complaints.filter((c) => c.category === 'Examination Issues').length,
          },
        ],
      });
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
            <p className="text-xs font-medium text-slate-600">Overall Attendance</p>
            <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
              {summary.overallAttendance}%
            </p>
            <p
              className={`text-xs mt-1 ${
                summary.lowAttendanceSubjects.length > 0
                  ? 'text-amber-800 font-medium'
                  : 'text-slate-600'
              }`}
            >
              {myAcademics.length === 0
                ? 'No semester subjects recorded yet'
                : summary.lowAttendanceSubjects.length > 0
                ? `Below 75%: ${summary.lowAttendanceSubjects
                    .map(
                      (s) =>
                        `${s.subjectCode} (${calculateAttendancePercentage(
                          s.attendedClasses,
                          s.totalClasses
                        )}%)`
                    )
                    .join(', ')}`
                : 'All subjects meet 75% minimum'}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-600">Semester {currentUser.semester} GPA</p>
            <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
              {summary.gpa.toFixed(2)}
            </p>
            <p className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
              {summary.totalCredits} Credits Enrolled
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-600">Active Service Requests</p>
            <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
              {pendingRequests.length}
            </p>
            <p className="text-xs text-slate-600 mt-1">
              {(() => {
                const count = scopedRequests.filter((r) => r.certificateIssued).length;
                return `${count} certificate${count === 1 ? '' : 's'} ready`;
              })()}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-600">Pending Fee Balance</p>
            <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
              ₹{pendingFeesTotal.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-slate-600 mt-1">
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
                <p className="text-xs text-slate-600">
                  Semester {currentUser.semester} · {currentUser.course} · Minimum required: 75%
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
            {studentChartData.length === 0 ? (
              <div className="h-64 flex items-center justify-center bg-[#F4F6FA] border border-slate-200 rounded-md p-6 text-center text-xs text-slate-600">
                No semester subject records are linked to this account yet.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={studentChartData} barGap={6} margin={{ top: 10, right: 56, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <ReferenceLine
                      y={75}
                      stroke="#B45309"
                      strokeDasharray="4 4"
                      label={{
                        value: '75% min',
                        position: 'right',
                        fill: '#B45309',
                        fontSize: 11,
                      }}
                    />
                    <Bar dataKey="attendance" name="Attendance %" radius={[4, 4, 0, 0]}>
                      {studentChartData.map((entry) => (
                        <Cell
                          key={entry.subject}
                          fill={entry.attendance < 75 ? '#B45309' : '#0F1E36'}
                        />
                      ))}
                    </Bar>
                    <Bar dataKey="score" name="Avg Marks" fill="#0D9488" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">Quick Student Actions</h2>
              <p className="text-xs text-slate-600 mt-0.5">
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
                    <p className="text-xs text-slate-600">Bonafide, Transcript, Leave, ID Replacement</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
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
                    <p className="text-xs text-slate-600">
                      {scopedDocs.length} personal {scopedDocs.length === 1 ? 'document' : 'documents'} · {pendingDocs.length} pending verification
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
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
                    <p className="text-xs text-slate-600">Track statuses, find documents, or plan requests</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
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
            {scopedRequests.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-600">
                No service requests submitted yet. Use Certificate & Service Requests to apply.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {scopedRequests.slice(0, 4).map((req) => (
                  <div key={req.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F1E36] truncate">
                        {req.serviceType}
                      </p>
                      <p className="text-xs text-slate-600 font-mono truncate">
                        {req.requestCode} · Assigned: {req.assignedRole}
                      </p>
                    </div>
                    <StatusText status={req.status} />
                  </div>
                ))}
              </div>
            )}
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
          <p className="text-xs font-medium text-slate-600">Pending Service Approvals</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {pendingRequests.length}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            {scopedRequests.filter((r) => isTerminalRequestStatus(r.status)).length} closed or completed
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-600">Document Verification Queue</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {pendingDocs.length}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            {scopedDocs.length} total across {uniqueDocOwners} {uniqueDocOwners === 1 ? 'student' : 'students'} · {scopedDocs.filter((d) => d.status === 'Verified').length} verified
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-600">Open Grievances</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {scopedComplaints.filter((c) => !['Resolved', 'Closed'].includes(c.status)).length}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            {scopedComplaints.filter((c) => c.escalated).length} escalated priority
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-600">Institutional Accounts</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {users.length}
          </p>
          <p className="text-xs text-slate-600 mt-1">{departments.length} active departments</p>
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
