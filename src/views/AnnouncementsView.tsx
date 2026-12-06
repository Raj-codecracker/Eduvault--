import { useState } from 'react';
import { Megaphone, Plus } from 'lucide-react';
import { useEduVault } from '../context/EduVaultContext';
import { isStaffRole } from '../domain/eduvaultEngine';

export function AnnouncementsView() {
  const { currentUser, announcements, departments, publishAnnouncement } = useEduVault();
  const staff = isStaffRole(currentUser.role);

  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [department, setDepartment] = useState('All Departments');

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    publishAnnouncement({ title, body, department });
    setTitle('');
    setBody('');
    setComposerOpen(false);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-[#0F1E36]">Institutional Notices & Circulars</h2>
          <p className="text-xs text-slate-500">
            Official examination schedules, academic deadlines, and department circulars
          </p>
        </div>
        {staff && (
          <button
            type="button"
            onClick={() => setComposerOpen((prev) => !prev)}
            className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Publish Notice</span>
          </button>
        )}
      </div>

      {staff && composerOpen && (
        <form
          onSubmit={handlePublish}
          className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <h3 className="text-sm font-bold text-[#0F1E36]">New Institutional Circular</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ann-title" className="block text-xs font-medium text-slate-700 mb-1">
                Notice Headline
              </label>
              <input
                id="ann-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="ann-dept" className="block text-xs font-medium text-slate-700 mb-1">
                Target Audience
              </label>
              <select
                id="ann-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              >
                <option value="All Departments">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="ann-body" className="block text-xs font-medium text-slate-700 mb-1">
              Notice Content
            </label>
            <textarea
              id="ann-body"
              rows={3}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E]"
            >
              Publish Circular
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {announcements.map((ann) => (
          <article key={ann.id} className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-[#0F766E] font-medium">
                <Megaphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{ann.department}</span>
              </div>
              <span className="text-xs font-mono text-slate-400 shrink-0">
                {ann.createdAt.slice(0, 10)}
              </span>
            </div>
            <h3 className="text-base font-bold text-[#0F1E36]">{ann.title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{ann.body}</p>
            <p className="text-xs text-slate-400 pt-1">
              Published by {ann.authorName} · {ann.authorRole}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
