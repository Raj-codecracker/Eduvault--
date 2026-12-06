import { useEffect, useState } from 'react';
import { ArrowUpCircle, MessageSquarePlus, Plus, X } from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useEduVault } from '../context/EduVaultContext';
import { isStaffRole } from '../domain/eduvaultEngine';
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from '../domain/types';

const CATEGORIES: ComplaintCategory[] = [
  'Academic Issues',
  'Faculty-related Issues',
  'Infrastructure Issues',
  'Examination Issues',
  'Fee-related Issues',
  'Technical Issues',
  'Other Issues',
];

export function ComplaintsView() {
  const {
    currentUser,
    departments,
    complaints,
    submitComplaint,
    updateComplaintStatus,
    addComplaintComment,
  } = useEduVault();

  const staff = isStaffRole(currentUser.role);
  const scopedComplaints = staff
    ? complaints
    : complaints.filter((c) => c.ownerId === currentUser.uid);

  const [formOpen, setFormOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Form fields
  const [category, setCategory] = useState<ComplaintCategory>('Academic Issues');
  const [priority, setPriority] = useState<ComplaintPriority>('Medium');
  const [department, setDepartment] = useState(currentUser.department);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Thread / resolution
  const [commentText, setCommentText] = useState('');
  const [resolutionText, setResolutionText] = useState('');

  useEffect(() => {
    if (!formOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFormOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [formOpen]);

  const selected = complaints.find((c) => c.id === selectedId) || null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    setSubmitting(true);
    try {
      const created = await submitComplaint({
        category,
        priority,
        department,
        subject,
        description,
      });
      setFormOpen(false);
      setSubject('');
      setDescription('');
      setSelectedId(created.id);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !commentText.trim()) return;
    addComplaintComment(selected.id, commentText);
    setCommentText('');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[#0F1E36]">
            {staff ? 'Institutional Grievance Queue' : 'My Complaints & Grievances'}
          </h2>
          <p className="text-xs text-slate-500">
            Track department investigations, escalations, and resolution responses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>File Grievance</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F4F6FA] border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-medium">Ticket ID</th>
                <th className="py-3 px-4 font-medium">Subject & Category</th>
                <th className="py-3 px-4 font-medium">Priority</th>
                <th className="py-3 px-4 font-medium">Department</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedComplaints.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F1E36]">
                    {c.complaintCode}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#0F1E36]">{c.subject}</div>
                    <div className="text-xs text-slate-500">
                      {c.category} {c.escalated ? '· Escalated' : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium text-slate-700">{c.priority}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">{c.department}</td>
                  <td className="py-3 px-4">
                    <StatusText status={c.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(c.id);
                        setResolutionText(c.resolutionNote || '');
                      }}
                      className="px-2.5 py-1 text-xs font-medium border border-slate-300 text-[#0F1E36] rounded hover:bg-slate-50"
                    >
                      Open Thread
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-mono text-[#0F766E]">
                {selected.complaintCode} · {selected.category} · {selected.priority} Priority
              </p>
              <h3 className="text-lg font-bold text-[#0F1E36] mt-0.5">{selected.subject}</h3>
              <p className="text-sm text-slate-600 mt-1">{selected.description}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <StatusText status={selected.status} />
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close complaint thread"
                className="p-1.5 text-slate-500 hover:text-[#0F1E36] border border-slate-200 rounded"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {!staff && !selected.escalated && selected.status !== 'Closed' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => updateComplaintStatus(selected.id, 'Escalated', undefined, true)}
                className="px-3 py-1.5 text-xs font-medium border border-amber-300 bg-amber-50 text-amber-900 rounded-md hover:bg-amber-100 inline-flex items-center gap-1.5"
              >
                <ArrowUpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Escalate to HOD / Administration</span>
              </button>
            </div>
          )}

          {staff && (
            <div className="p-4 bg-[#F4F6FA] border border-slate-200 rounded-md space-y-3">
              <label htmlFor="cmp-resolution" className="block text-xs font-semibold text-[#0F1E36]">
                Department Resolution Summary
              </label>
              <input
                id="cmp-resolution"
                type="text"
                value={resolutionText}
                onChange={(e) => setResolutionText(e.target.value)}
                placeholder="Enter action taken or resolution summary..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
              />
              <div className="flex flex-wrap gap-2">
                {(['Investigating', 'Resolved', 'Closed'] as ComplaintStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateComplaintStatus(selected.id, st, resolutionText)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                      st === 'Resolved'
                        ? 'bg-[#0D9488] text-white hover:bg-[#0F766E]'
                        : 'bg-white border border-slate-300 text-[#0F1E36] hover:bg-slate-50'
                    }`}
                  >
                    Mark {st}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <h4 className="text-xs font-semibold text-slate-600">Discussion & Updates</h4>
            <div className="space-y-2">
              {selected.comments.length === 0 ? (
                <p className="text-xs text-slate-500">No responses recorded yet.</p>
              ) : (
                selected.comments.map((cm) => (
                  <div
                    key={cm.id}
                    className="p-3 bg-[#F4F6FA] border border-slate-200 rounded-md text-xs space-y-1"
                  >
                    <div className="flex justify-between font-medium text-[#0F1E36]">
                      <span>
                        {cm.authorName} · {cm.authorRole}
                      </span>
                      <span className="font-mono text-slate-600">
                        {cm.createdAt.slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                    <p className="text-slate-700">{cm.message}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a follow-up note or response..."
                aria-label="Add complaint comment"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#0F1E36] text-white rounded-md hover:bg-[#1A2F52] inline-flex items-center gap-1.5"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Post</span>
              </button>
            </form>
          </div>
        </section>
      )}

      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="File Grievance"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-[#0F1E36]">Submit Grievance or Support Ticket</h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close complaint dialog"
                className="p-1 text-slate-500 hover:text-[#0F1E36]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cmp-cat" className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    id="cmp-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="cmp-priority" className="block text-xs font-medium text-slate-700 mb-1">
                    Priority
                  </label>
                  <select
                    id="cmp-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="cmp-dept" className="block text-xs font-medium text-slate-700 mb-1">
                  Responsible Department
                </label>
                <select
                  id="cmp-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                  <option value="Central Administration">Central Administration</option>
                </select>
              </div>

              <div>
                <label htmlFor="cmp-subject" className="block text-xs font-medium text-slate-700 mb-1">
                  Subject
                </label>
                <input
                  id="cmp-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Concise summary of the issue"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label htmlFor="cmp-desc" className="block text-xs font-medium text-slate-700 mb-1">
                  Details
                </label>
                <textarea
                  id="cmp-desc"
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue, dates, or affected course/facility..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-sm font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
