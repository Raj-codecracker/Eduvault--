import { useEffect, useState } from 'react';
import { Download, Eye, FileUp, RotateCcw, Sparkles, X } from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useEduVault } from '../context/EduVaultContext';
import { isStaffRole, validateDocumentUploadFile } from '../domain/eduvaultEngine';
import type { DocumentCategory, VaultDocument } from '../domain/types';
import { postAiJson } from '../lib/api';

const CATEGORIES: ('All' | DocumentCategory)[] = [
  'All',
  'Identity',
  'Marksheet',
  'Certificate',
  'Fee Receipt',
  'Admission',
  'Internship',
  'Other',
];

export function DocumentsView() {
  const { currentUser, documents, uploadDocument, verifyDocument } = useEduVault();
  const staff = isStaffRole(currentUser.role);

  const [categoryFilter, setCategoryFilter] = useState<'All' | DocumentCategory>('All');
  const [studentFilter, setStudentFilter] = useState<string>('all');
  const [searchText, setSearchText] = useState('');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<VaultDocument | null>(null);

  // Safeguard dialogs for sensitive actions
  const [rejectTarget, setRejectTarget] = useState<VaultDocument | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [revertTarget, setRevertTarget] = useState<VaultDocument | null>(null);

  // Upload form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('Certificate');
  const [fileName, setFileName] = useState('');
  const [fileSizeBytes, setFileSizeBytes] = useState<number>(327680);
  const [fileSizeLabel, setFileSizeLabel] = useState('320 KB');
  const [mimeType, setMimeType] = useState('application/pdf');
  const [textExcerpt, setTextExcerpt] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [aiClassifying, setAiClassifying] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (rejectTarget) setRejectTarget(null);
        else if (revertTarget) setRevertTarget(null);
        else if (previewDoc) setPreviewDoc(null);
        else if (uploadOpen) setUploadOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [rejectTarget, revertTarget, previewDoc, uploadOpen]);

  const scopedDocs = staff
    ? documents
    : documents.filter((d) => d.ownerId === currentUser.uid);

  const studentOptions = Array.from(
    new Map(scopedDocs.map((d) => [d.ownerId, d.studentName])).entries()
  );

  const filteredDocs = scopedDocs.filter((d) => {
    const matchCat = categoryFilter === 'All' || d.category === categoryFilter;
    const matchStudent = !staff || studentFilter === 'all' || d.ownerId === studentFilter;
    const matchSearch =
      !searchText.trim() ||
      d.title.toLowerCase().includes(searchText.toLowerCase()) ||
      d.fileName.toLowerCase().includes(searchText.toLowerCase()) ||
      d.studentName.toLowerCase().includes(searchText.toLowerCase());
    return matchCat && matchStudent && matchSearch;
  });

  const uniqueDocOwners = new Set(scopedDocs.map((d) => d.ownerId)).size;

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const f = e.target.files?.[0];
    if (!f) return;

    const validation = validateDocumentUploadFile(f.name, f.size);
    if (!validation.valid) {
      setUploadError(validation.error || 'Invalid file selected.');
      e.target.value = '';
      return;
    }

    setFileName(f.name);
    setFileSizeBytes(f.size);
    setMimeType(f.type || 'application/pdf');
    const kb = Math.max(1, Math.round(f.size / 1024));
    setFileSizeLabel(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
    if (!title.trim()) {
      setTitle(f.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '));
    }
  };

  const handleAiClassify = async () => {
    if (!fileName.trim() && !title.trim()) {
      setAiError('Provide a document title or filename first.');
      return;
    }
    setAiClassifying(true);
    setAiError(null);
    try {
      const data = await postAiJson<{
        suggestedCategory?: DocumentCategory;
        extractedSummary?: string;
      }>('/api/ai/classify-document', {
        fileName: fileName || 'document.pdf',
        title,
        textExcerpt,
      });
      if (data.suggestedCategory) setCategory(data.suggestedCategory);
      if (data.extractedSummary) setAiSummary(data.extractedSummary);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI classification unavailable.');
    } finally {
      setAiClassifying(false);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    if (!title.trim()) return;

    const resolvedFileName =
      fileName.trim() || `${title.trim().toLowerCase().replace(/\s+/g, '_')}.pdf`;

    const validation = validateDocumentUploadFile(resolvedFileName, fileSizeBytes);
    if (!validation.valid) {
      setUploadError(validation.error || 'Please verify the filename extension and size.');
      return;
    }

    setUploading(true);
    try {
      await uploadDocument({
        title: title.trim(),
        category,
        fileName: resolvedFileName,
        fileSizeLabel,
        mimeType,
        aiSummary: aiSummary.trim() || undefined,
      });
      setUploadOpen(false);
      setTitle('');
      setFileName('');
      setFileSizeBytes(327680);
      setFileSizeLabel('320 KB');
      setMimeType('application/pdf');
      setTextExcerpt('');
      setAiSummary('');
      setAiError(null);
      setUploadError(null);
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setRejectError('A clear rejection reason is required before rejecting a document.');
      return;
    }
    await verifyDocument(rejectTarget.id, 'Rejected', rejectReason.trim());
    setRejectTarget(null);
    setRejectReason('');
    setRejectError(null);
  };

  const handleConfirmRevert = async () => {
    if (!revertTarget) return;
    await verifyDocument(revertTarget.id, 'Pending Verification');
    setRevertTarget(null);
  };

  const handleDownloadRecord = (docItem: VaultDocument) => {
    const content = [
      'EDUVAULT DIGITAL DOCUMENT VAULT — RECORD MANIFEST',
      `Document Title: ${docItem.title}`,
      `Category: ${docItem.category}`,
      `Student: ${docItem.studentName} (${docItem.enrollmentId})`,
      `File Reference: ${docItem.fileName} (${docItem.fileSizeLabel})`,
      `Verification Status: ${docItem.status}`,
      docItem.verifiedBy ? `Verified By: ${docItem.verifiedBy}` : '',
      docItem.aiSummary ? `Summary: ${docItem.aiSummary}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${docItem.fileName}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-[#0F1E36] text-white'
                  : 'text-slate-700 hover:text-[#0F1E36]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setUploadError(null);
            setUploadOpen(true);
          }}
          className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <FileUp className="w-4 h-4" aria-hidden="true" />
          <span>Upload Document</span>
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1E36]">Vault Records</h2>
            <p className="text-xs text-slate-600">
              {staff
                ? `${filteredDocs.length} of ${scopedDocs.length} total documents across ${uniqueDocOwners} ${uniqueDocOwners === 1 ? 'student' : 'students'}`
                : `${filteredDocs.length} of ${scopedDocs.length} personal documents · Uploaded files begin as Pending Verification`}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {staff && studentOptions.length > 1 && (
              <select
                aria-label="Filter by student"
                value={studentFilter}
                onChange={(e) => setStudentFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-[#0F1E36]"
              >
                <option value="all">All Students ({scopedDocs.length})</option>
                {studentOptions.map(([uid, name]) => (
                  <option key={uid} value={uid}>
                    {name}
                  </option>
                ))}
              </select>
            )}
            <input
              type="search"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Filter documents..."
              aria-label="Filter documents"
              className="px-3 py-1.5 text-sm border border-slate-200 rounded-md w-full sm:w-64 focus:outline-none focus:border-[#0D9488]"
            />
          </div>
        </div>

        {filteredDocs.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#0F1E36]">
              {scopedDocs.length === 0
                ? 'Your Document Vault is empty.'
                : 'No documents match the current filter.'}
            </p>
            {scopedDocs.length === 0 ? (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E]"
              >
                Upload First Document
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('All');
                  setStudentFilter('all');
                  setSearchText('');
                }}
                className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F6FA] border-b border-slate-200 text-xs text-slate-700">
                <tr>
                  <th className="py-3 px-4 font-medium">Document Title</th>
                  {staff && <th className="py-3 px-4 font-medium">Student</th>}
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Uploaded</th>
                  <th className="py-3 px-4 font-medium">Verification Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDocs.map((docItem) => (
                  <tr key={docItem.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F1E36]">{docItem.title}</div>
                      <div className="text-xs text-slate-600 font-mono">
                        {docItem.fileName} · {docItem.fileSizeLabel}
                      </div>
                    </td>
                    {staff && (
                      <td className="py-3 px-4">
                        <div className="text-sm text-[#0F1E36]">{docItem.studentName}</div>
                        <div className="text-xs text-slate-600 font-mono">
                          {docItem.enrollmentId}
                        </div>
                      </td>
                    )}
                    <td className="py-3 px-4 text-xs text-slate-700">{docItem.category}</td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-600">
                      {docItem.uploadedAt.slice(0, 10)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={docItem.status} />
                      {docItem.verifiedBy && docItem.status === 'Verified' && (
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          By {docItem.verifiedBy}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(docItem)}
                          aria-label={`Preview ${docItem.title}`}
                          className="p-1.5 text-slate-600 hover:text-[#0F1E36] border border-slate-200 rounded"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadRecord(docItem)}
                          aria-label={`Download ${docItem.title}`}
                          className="p-1.5 text-slate-600 hover:text-[#0F1E36] border border-slate-200 rounded"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        {staff && docItem.status === 'Pending Verification' && (
                          <>
                            <button
                              type="button"
                              onClick={() => verifyDocument(docItem.id, 'Verified')}
                              title="Marks this document as Verified and official"
                              className="px-2.5 py-1 text-xs font-medium bg-emerald-700 text-white rounded hover:bg-emerald-800"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(docItem);
                                setRejectReason('');
                                setRejectError(null);
                              }}
                              className="px-2.5 py-1 text-xs font-medium bg-red-600 text-white rounded hover:bg-red-700"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {staff && docItem.status !== 'Pending Verification' && (
                          <button
                            type="button"
                            onClick={() => setRevertTarget(docItem)}
                            aria-label={`Undo verification for ${docItem.title}`}
                            className="px-2.5 py-1 text-xs font-medium border border-slate-300 text-slate-700 rounded hover:bg-slate-50 inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>Undo</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {uploadOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Upload Document to Vault"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-[#0F1E36]">Upload Academic Document</h3>
              <button
                type="button"
                onClick={() => setUploadOpen(false)}
                aria-label="Close upload dialog"
                className="p-1 text-slate-600 hover:text-[#0F1E36]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-3 bg-[#F4F6FA] border border-slate-200 rounded-md text-xs text-slate-700 space-y-1">
              <p>
                <strong>Allowed file types:</strong> PDF, PNG, JPG, JPEG · <strong>Max size:</strong> 10 MB
              </p>
              <p>
                <strong>Initial status:</strong> Uploads enter as <strong>Pending Verification</strong> until reviewed by authorized staff.
              </p>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <div>
                <label htmlFor="doc-file-input" className="block text-xs font-medium text-slate-700 mb-1">
                  Select File (PDF, PNG, JPG, JPEG · Max 10 MB)
                </label>
                <input
                  id="doc-file-input"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={handleFilePick}
                  className="w-full text-xs text-slate-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:bg-slate-50 file:text-xs file:font-medium"
                />
              </div>

              <div>
                <label htmlFor="doc-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Document Title
                </label>
                <input
                  id="doc-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Semester 5 Provisional Marksheet"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="doc-category" className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    id="doc-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="doc-filename" className="block text-xs font-medium text-slate-700 mb-1">
                    Filename Reference
                  </label>
                  <input
                    id="doc-filename"
                    type="text"
                    value={fileName}
                    onChange={(e) => setFileName(e.target.value)}
                    placeholder="marksheet_sem5.pdf"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono text-xs focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="doc-excerpt" className="text-xs font-medium text-slate-700">
                    Document Text Excerpt / Notes (Optional for AI Classification)
                  </label>
                  <button
                    type="button"
                    onClick={handleAiClassify}
                    disabled={aiClassifying}
                    className="text-xs font-medium text-[#0F766E] hover:underline inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{aiClassifying ? 'Classifying...' : 'AI Suggest Category'}</span>
                  </button>
                </div>
                <textarea
                  id="doc-excerpt"
                  rows={2}
                  value={textExcerpt}
                  onChange={(e) => setTextExcerpt(e.target.value)}
                  placeholder="Paste key details or OCR excerpt for automatic categorization..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
                />
              </div>

              {uploadError && (
                <div role="alert" className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded">
                  {uploadError}
                </div>
              )}

              {aiError && (
                <div role="alert" className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded">
                  {aiError}
                </div>
              )}

              {aiSummary && (
                <div className="p-2.5 text-xs text-slate-700 bg-[#F4F6FA] border border-slate-200 rounded">
                  <strong>AI Note:</strong> {aiSummary} (Official staff verification still required.)
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="px-4 py-2 text-sm font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] disabled:opacity-60"
                >
                  {uploading ? 'Uploading...' : 'Save to Vault'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Document Rejection"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleConfirmReject}
            className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-[#0F1E36]">Confirm Document Rejection</h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                aria-label="Close rejection dialog"
                className="p-1 text-slate-600 hover:text-[#0F1E36]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Rejecting <strong>{rejectTarget.title}</strong> marks it invalid for institutional requests until the student uploads a corrected copy.
            </p>
            <div>
              <label htmlFor="doc-reject-reason" className="block text-xs font-medium text-slate-700 mb-1">
                Rejection Reason (visible to student)
              </label>
              <textarea
                id="doc-reject-reason"
                rows={2}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Document scan is blurry or missing registrar seal..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-red-500"
              />
            </div>
            {rejectError && (
              <div role="alert" className="p-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded">
                {rejectError}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-3.5 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
              >
                Go Back
              </button>
              <button
                type="submit"
                className="px-3.5 py-2 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {revertTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Undo Document Decision"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-[#0F1E36]">Revert Verification Decision</h3>
              <button
                type="button"
                onClick={() => setRevertTarget(null)}
                aria-label="Close revert dialog"
                className="p-1 text-slate-600 hover:text-[#0F1E36]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Reverting <strong>{revertTarget.title}</strong> resets its status from{' '}
              <strong>{revertTarget.status}</strong> back to <strong>Pending Verification</strong> so staff can re-review it.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevertTarget(null)}
                className="px-3.5 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50"
              >
                Keep Current Status
              </button>
              <button
                type="button"
                onClick={handleConfirmRevert}
                className="px-3.5 py-2 text-xs font-medium bg-[#0F1E36] text-white rounded-md hover:bg-[#1A2F52]"
              >
                Confirm Undo
              </button>
            </div>
          </div>
        </div>
      )}

      {previewDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Document Preview"
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-[#0F1E36]">{previewDoc.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="Close document preview"
                className="p-1 text-slate-600 hover:text-[#0F1E36]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Category</span>
                <span className="font-medium text-[#0F1E36]">{previewDoc.category}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">File Reference</span>
                <span className="font-mono text-xs text-[#0F1E36]">
                  {previewDoc.fileName} ({previewDoc.fileSizeLabel})
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-600">Verification Status</span>
                <StatusText status={previewDoc.status} />
              </div>
              {previewDoc.verifiedBy && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Verified By</span>
                  <span className="font-medium text-[#0F1E36]">{previewDoc.verifiedBy}</span>
                </div>
              )}
              {previewDoc.rejectionReason && (
                <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                  <strong>Rejection Reason:</strong> {previewDoc.rejectionReason}
                </div>
              )}
              {previewDoc.aiSummary && (
                <div className="p-3 bg-[#F4F6FA] border border-slate-200 rounded text-xs text-slate-700">
                  <strong>Metadata Summary:</strong> {previewDoc.aiSummary}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleDownloadRecord(previewDoc)}
                className="px-4 py-2 text-sm font-medium bg-[#0F1E36] text-white rounded-md hover:bg-[#1A2F52]"
              >
                Download Manifest
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
