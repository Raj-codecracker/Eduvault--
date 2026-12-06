import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, Plus, X, XCircle } from 'lucide-react';
import { CertificateModal } from '../components/CertificateModal';
import { StatusText } from '../components/StatusText';
import { useEduVault } from '../context/EduVaultContext';
import {
  canUserApproveRequests,
  getRequestProgressSummary,
  isStaffRole,
  isTerminalRequestStatus,
} from '../domain/eduvaultEngine';
import type { ServiceRequest } from '../domain/types';

export function ServicesView() {
  const {
    currentUser,
    requests,
    workflows,
    submitServiceRequest,
    processServiceRequest,
  } = useEduVault();

  const staff = isStaffRole(currentUser.role);
  const canApprove = canUserApproveRequests(currentUser.role);

  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [applyOpen, setApplyOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [certificateReq, setCertificateReq] = useState<ServiceRequest | null>(null);

  // New request form
  const [serviceType, setServiceType] = useState(workflows[0]?.serviceType || 'Bonafide Certificate');
  const [purpose, setPurpose] = useState('');
  const [academicYear, setAcademicYear] = useState('2026-2027');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Staff/student action note & safeguard confirmation
  const [actionNote, setActionNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'approve' | 'reject' | 'cancel' | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmAction) setConfirmAction(null);
        else if (applyOpen) setApplyOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmAction, applyOpen]);

  const scopedRequests = staff
    ? requests
    : requests.filter((r) => r.ownerId === currentUser.uid);

  const filteredRequests = scopedRequests.filter((r) => {
    if (statusFilter === 'active') {
      return !isTerminalRequestStatus(r.status);
    }
    if (statusFilter === 'completed') {
      return isTerminalRequestStatus(r.status);
    }
    return true;
  });

  const selectedRequest = requests.find((r) => r.id === selectedRequestId) || null;
  const selectedWorkflow = selectedRequest
    ? workflows.find((w) => w.serviceType === selectedRequest.serviceType)
    : undefined;
  const selectedProgress = selectedRequest
    ? getRequestProgressSummary(selectedRequest, selectedWorkflow)
    : null;

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purpose.trim()) return;
    setSubmitting(true);
    try {
      const created = await submitServiceRequest({
        serviceType,
        purpose,
        academicYear,
        notes,
      });
      setApplyOpen(false);
      setPurpose('');
      setNotes('');
      setSelectedRequestId(created.id);
      setConfirmAction(null);
    } finally {
      setSubmitting(false);
    }
  };

  const executeWorkflowAction = async (
    reqId: string,
    action: 'advance' | 'approve' | 'request_info' | 'reject' | 'cancel'
  ) => {
    setActionError(null);
    try {
      await processServiceRequest(reqId, action, actionNote);
      setActionNote('');
      setConfirmAction(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action could not be completed.');
      setConfirmAction(null);
    }
  };

  const requestSensitiveConfirmation = (action: 'approve' | 'reject' | 'cancel') => {
    setActionError(null);
    if (action === 'reject' && !actionNote.trim()) {
      setActionError('Please enter a rejection reason in the Decision Note field before rejecting.');
      return;
    }
    setConfirmAction(action);
  };

  return (
    <div className="space-y-6">
      {!staff && (
        <section className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0F1E36]">Available Institutional Services</h2>
              <p className="text-xs text-slate-600">
                Requests automatically route through department and registrar approval stages.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setApplyOpen(true)}
              className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New Service Request</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {workflows.slice(0, 3).map((wf) => (
              <div
                key={wf.id}
                className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <h3 className="text-sm font-bold text-[#0F1E36]">{wf.serviceType}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {wf.department} · Expected SLA {wf.slaDays} day{wf.slaDays > 1 ? 's' : ''}
                  </p>
                  <p className="text-xs text-slate-700 mt-2 leading-relaxed">{wf.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setServiceType(wf.serviceType);
                    setApplyOpen(true);
                  }}
                  className="w-full py-1.5 text-xs font-medium border border-slate-300 text-[#0F1E36] rounded-md hover:border-[#0D9488] hover:text-[#0F766E] transition-colors"
                >
                  Apply for {wf.serviceType}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1E36]">
              {staff ? 'Institutional Approval Queue' : 'My Service Applications'}
            </h2>
            <p className="text-xs text-slate-600">
              {filteredRequests.length} tracked applications · Select Track or Review to view step-by-step progress & expected dates
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-[#F4F6FA] p-1 rounded-md border border-slate-200">
              {(['all', 'active', 'completed'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-3 py-1 text-xs font-medium rounded capitalize transition-colors ${
                    statusFilter === tab
                      ? 'bg-white text-[#0F1E36] shadow-sm'
                      : 'text-slate-700 hover:text-[#0F1E36]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            {staff && (
              <button
                type="button"
                onClick={() => setApplyOpen(true)}
                className="px-3 py-1.5 text-xs font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] whitespace-nowrap shrink-0"
              >
                New Request
              </button>
            )}
          </div>
        </div>

        {filteredRequests.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#0F1E36]">
              No service requests match this view.
            </p>
            <p className="text-xs text-slate-600">
              {statusFilter !== 'all'
                ? 'Try switching back to All to inspect closed or completed requests.'
                : 'Click New Service Request above to submit an application.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F6FA] border-b border-slate-200 text-xs text-slate-700">
                <tr>
                  <th className="py-3 px-4 font-medium">Request ID</th>
                  {staff && <th className="py-3 px-4 font-medium">Applicant</th>}
                  <th className="py-3 px-4 font-medium">Service & Purpose</th>
                  <th className="py-3 px-4 font-medium">Workflow Step & Next Approver</th>
                  <th className="py-3 px-4 font-medium">Expected By</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.map((req) => {
                  const wf = workflows.find((w) => w.serviceType === req.serviceType);
                  const progress = getRequestProgressSummary(req, wf);
                  return (
                    <tr key={req.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F1E36] whitespace-nowrap">
                        {req.requestCode}
                      </td>
                      {staff && (
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#0F1E36]">{req.studentName}</div>
                          <div className="text-xs text-slate-600 font-mono">{req.enrollmentId}</div>
                        </td>
                      )}
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-medium text-[#0F1E36]">{req.serviceType}</div>
                        <div className="text-xs text-slate-600 truncate">{req.purpose}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs font-semibold text-[#0F1E36] font-mono tabular-nums">
                          Step {progress.stepNumber} of {progress.totalSteps}
                        </div>
                        <div className="text-xs text-slate-600">{progress.nextApprover}</div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {progress.expectedDate}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={req.status} />
                        <div className="text-[11px] text-slate-600 mt-0.5 max-w-[200px]">
                          {progress.statusExplanation}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {req.certificateIssued && (
                            <button
                              type="button"
                              onClick={() => setCertificateReq(req)}
                              className="px-2.5 py-1 text-xs font-medium bg-[#0F1E36] text-white rounded hover:bg-[#1A2F52] inline-flex items-center gap-1"
                            >
                              <Award className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Certificate</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedRequestId(req.id);
                              setActionError(null);
                              setConfirmAction(null);
                            }}
                            className="px-2.5 py-1 text-xs font-medium border border-slate-300 text-[#0F1E36] rounded hover:bg-slate-50"
                          >
                            {staff ? 'Review' : 'Track'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedRequest && selectedProgress && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-mono text-[#0F766E]">{selectedRequest.requestCode}</p>
              <h3 className="text-lg font-bold text-[#0F1E36]">
                {selectedRequest.serviceType} — {selectedRequest.studentName}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">{selectedRequest.purpose}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusText status={selectedRequest.status} />
              <button
                type="button"
                onClick={() => {
                  setSelectedRequestId(null);
                  setConfirmAction(null);
                }}
                aria-label="Close request details"
                className="p-1.5 text-slate-600 hover:text-[#0F1E36] rounded border border-slate-200"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#F4F6FA] border border-slate-200 rounded-md text-xs">
            <div>
              <p className="text-slate-600 font-medium">Current Overall Status</p>
              <p className="text-[#0F1E36] font-semibold mt-0.5">{selectedRequest.status}</p>
              <p className="text-slate-600 mt-0.5">{selectedProgress.statusExplanation}</p>
            </div>
            <div>
              <p className="text-slate-600 font-medium">Current / Next Approver</p>
              <p className="text-[#0F1E36] font-semibold mt-0.5">
                Step {selectedProgress.stepNumber} of {selectedProgress.totalSteps} · {selectedProgress.nextApprover}
              </p>
            </div>
            <div>
              <p className="text-slate-600 font-medium">
                {isTerminalRequestStatus(selectedRequest.status)
                  ? 'Finalized Date'
                  : 'Expected Completion (SLA)'}
              </p>
              <p className="text-[#0F1E36] font-mono font-semibold tabular-nums mt-0.5">
                {selectedProgress.expectedDate}
              </p>
            </div>
          </div>

          {selectedWorkflow && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700">Approval Progress Timeline</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {selectedWorkflow.stages.map((stage, idx) => {
                  const done =
                    selectedRequest.status === 'Completed' ||
                    selectedRequest.status === 'Approved' ||
                    idx < selectedRequest.currentStageIndex;
                  const rejectedHere =
                    selectedRequest.status === 'Rejected' &&
                    idx === selectedRequest.currentStageIndex;
                  const current =
                    !done &&
                    !rejectedHere &&
                    idx === selectedRequest.currentStageIndex &&
                    !isTerminalRequestStatus(selectedRequest.status);

                  return (
                    <div
                      key={stage}
                      className={`p-3 rounded-md border text-xs flex items-center gap-2 ${
                        done
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : rejectedHere
                          ? 'bg-red-50 border-red-200 text-red-800'
                          : current
                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                          : 'bg-[#F4F6FA] border-slate-200 text-slate-600'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : rejectedHere ? (
                        <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <div>
                        <p className="font-semibold">
                          Stage {idx + 1} · {done ? 'Done' : rejectedHere ? 'Rejected' : current ? 'Current' : 'Upcoming'}
                        </p>
                        <p>{stage}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {actionError && (
            <div role="alert" className="p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded">
              {actionError}
            </div>
          )}

          {canApprove && !isTerminalRequestStatus(selectedRequest.status) && (
            <div className="p-4 bg-[#F4F6FA] border border-slate-200 rounded-md space-y-3">
              <label htmlFor="workflow-action-note" className="block text-xs font-semibold text-[#0F1E36]">
                Reviewer Decision Note (required for rejection)
              </label>
              <input
                id="workflow-action-note"
                type="text"
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                placeholder="Add verification remarks or rejection reason..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => executeWorkflowAction(selectedRequest.id, 'advance')}
                  className="px-3.5 py-1.5 text-xs font-medium bg-[#0F1E36] text-white rounded-md hover:bg-[#1A2F52]"
                >
                  Verify & Advance to Next Stage
                </button>
                <button
                  type="button"
                  onClick={() => requestSensitiveConfirmation('approve')}
                  className="px-3.5 py-1.5 text-xs font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E]"
                >
                  Grant Final Approval
                </button>
                <button
                  type="button"
                  onClick={() => executeWorkflowAction(selectedRequest.id, 'request_info')}
                  className="px-3.5 py-1.5 text-xs font-medium border border-slate-300 bg-white text-slate-700 rounded-md hover:bg-slate-50"
                >
                  Request Student Info
                </button>
                <button
                  type="button"
                  onClick={() => requestSensitiveConfirmation('reject')}
                  className="px-3.5 py-1.5 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700"
                >
                  Reject Request
                </button>
              </div>
              <p className="text-[11px] text-slate-600">
                <strong>Advance</strong> routes to the next configured stage; <strong>Final Approval</strong> completes the request and issues any eligible certificate; <strong>Reject</strong> closes the application permanently.
              </p>

              {confirmAction === 'approve' && (
                <div
                  role="alertdialog"
                  aria-label="Confirm Final Approval"
                  className="p-3 bg-white border border-teal-300 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <p className="text-xs text-[#0F1E36]">
                    <strong>Confirm Final Approval?</strong> This marks the request approved/completed immediately, skips remaining intermediate stages, and issues any eligible certificate.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded text-slate-700 hover:bg-slate-50"
                    >
                      Go Back
                    </button>
                    <button
                      type="button"
                      onClick={() => executeWorkflowAction(selectedRequest.id, 'approve')}
                      className="px-3 py-1.5 text-xs font-medium bg-[#0D9488] text-white rounded hover:bg-[#0F766E]"
                    >
                      Confirm Final Approval
                    </button>
                  </div>
                </div>
              )}

              {confirmAction === 'reject' && (
                <div
                  role="alertdialog"
                  aria-label="Confirm Request Rejection"
                  className="p-3 bg-red-50 border border-red-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <p className="text-xs text-red-900">
                    <strong>Confirm Rejection?</strong> This permanently closes the request as Rejected with note: &ldquo;{actionNote.trim()}&rdquo;.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="px-3 py-1.5 text-xs border border-slate-300 bg-white rounded text-slate-700 hover:bg-slate-50"
                    >
                      Go Back
                    </button>
                    <button
                      type="button"
                      onClick={() => executeWorkflowAction(selectedRequest.id, 'reject')}
                      className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700"
                    >
                      Confirm Rejection
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {!staff &&
            ['Submitted', 'Pending Student Information'].includes(selectedRequest.status) && (
              <div className="space-y-2">
                {confirmAction === 'cancel' ? (
                  <div
                    role="alertdialog"
                    aria-label="Confirm Cancellation"
                    className="p-3 bg-red-50 border border-red-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <p className="text-xs text-red-900">
                      <strong>Withdraw Request?</strong> Cancelling withdraws this application permanently from the approval queue.
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmAction(null)}
                        className="px-3 py-1.5 text-xs border border-slate-300 bg-white rounded text-slate-700 hover:bg-slate-50"
                      >
                        Keep Request
                      </button>
                      <button
                        type="button"
                        onClick={() => executeWorkflowAction(selectedRequest.id, 'cancel')}
                        className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700"
                      >
                        Confirm Cancellation
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => requestSensitiveConfirmation('cancel')}
                      className="px-3.5 py-1.5 text-xs font-medium border border-red-200 text-red-700 rounded-md hover:bg-red-50"
                    >
                      Cancel Request
                    </button>
                  </div>
                )}
              </div>
            )}

          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-slate-700">Audit & Approval Timeline</h4>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
              {selectedRequest.history.map((h) => (
                <div key={h.id} className="px-4 py-3 flex items-start justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-[#0F1E36]">{h.action}</p>
                    <p className="text-slate-700 mt-0.5">{h.note}</p>
                    <p className="text-slate-600 mt-0.5">
                      {h.actorName} · {h.actorRole}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-slate-600 shrink-0">
                    {h.createdAt.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {applyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Submit Service Request"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-[#0F1E36]">Submit Institutional Service Request</h3>
              <button
                type="button"
                onClick={() => setApplyOpen(false)}
                aria-label="Close service application dialog"
                className="p-1 text-slate-600 hover:text-[#0F1E36]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleApplySubmit} className="space-y-4">
              <div>
                <label htmlFor="service-type" className="block text-xs font-medium text-slate-700 mb-1">
                  Service Type
                </label>
                <select
                  id="service-type"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
                >
                  {workflows.map((wf) => (
                    <option key={wf.id} value={wf.serviceType}>
                      {wf.serviceType}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="service-year" className="block text-xs font-medium text-slate-700 mb-1">
                  Academic Year
                </label>
                <input
                  id="service-year"
                  type="text"
                  required
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono focus:outline-none focus:border-[#0D9488]"
                />
              </div>
              <div>
                <label htmlFor="service-purpose" className="block text-xs font-medium text-slate-700 mb-1">
                  Purpose / Justification
                </label>
                <textarea
                  id="service-purpose"
                  required
                  rows={3}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Describe why this certificate or service is required..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
                />
              </div>
              <div>
                <label htmlFor="service-notes" className="block text-xs font-medium text-slate-700 mb-1">
                  Additional Notes (Optional)
                </label>
                <input
                  id="service-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Reference any supporting document in your Vault..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setApplyOpen(false)}
                  className="px-4 py-2 text-sm font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CertificateModal request={certificateReq} onClose={() => setCertificateReq(null)} />
    </div>
  );
}
