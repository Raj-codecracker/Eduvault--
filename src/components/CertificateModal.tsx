import { useEffect } from 'react';
import { Download, Printer, ShieldCheck, X } from 'lucide-react';
import type { FeeRecord, ServiceRequest } from '../domain/types';

interface CertificateModalProps {
  request?: ServiceRequest | null;
  fee?: FeeRecord | null;
  onClose: () => void;
}

export function CertificateModal({ request, fee, onClose }: CertificateModalProps) {
  useEffect(() => {
    if (!request && !fee) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [request, fee, onClose]);

  if (!request && !fee) return null;

  const handleDownloadTextCopy = () => {
    const lines = request
      ? [
          'EVELYN REID INSTITUTE — OFFICIAL DIGITAL RECORD',
          '================================================',
          `Document Type: ${request.serviceType}`,
          `Reference Code: ${request.requestCode}`,
          `Student Name: ${request.studentName}`,
          `Enrollment ID: ${request.enrollmentId}`,
          `Department: ${request.department}`,
          `Academic Year: ${request.academicYear}`,
          `Purpose: ${request.purpose}`,
          `Verification Status: ${request.status}`,
          `Issued On: ${new Date(request.updatedAt).toLocaleDateString()}`,
        ]
      : [
          'EVELYN REID INSTITUTE — OFFICIAL FEE RECEIPT',
          '==============================================',
          `Receipt Number: ${fee?.receiptNumber}`,
          `Student Name: ${fee?.studentName}`,
          `Enrollment ID: ${fee?.enrollmentId}`,
          `Fee Item: ${fee?.feeType}`,
          `Semester: ${fee?.semester}`,
          `Amount Paid: INR ${fee?.amount.toLocaleString('en-IN')}`,
          `Payment Date: ${fee?.paidAt}`,
        ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = request ? `${request.requestCode}.txt` : `${fee?.receiptNumber || 'receipt'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={request ? 'Official Institutional Certificate' : 'Official Fee Receipt'}
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full overflow-hidden">
        <div className="no-print px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0F1E36]">
            {request ? 'Issued Institutional Certificate' : 'Official Payment Receipt'}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTextCopy}
              className="px-3 py-1.5 text-xs font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download Copy</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="p-1.5 text-slate-500 hover:text-[#0F1E36] rounded"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-8 bg-white">
          <div className="border-2 border-[#0F1E36] p-8 space-y-6">
            <div className="flex items-start justify-between border-b border-slate-200 pb-5">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#0F766E]">
                  THE EVELYN REID INSTITUTE · OFFICE OF THE REGISTRAR
                </p>
                <h3 className="text-2xl font-bold text-[#0F1E36] mt-1">
                  {request ? request.serviceType : 'Official Fee Payment Receipt'}
                </h3>
              </div>
              <ShieldCheck className="w-9 h-9 text-[#0F1E36] shrink-0" aria-hidden="true" />
            </div>

            {request ? (
              <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
                <p>
                  This is to certify that{' '}
                  <strong className="text-[#0F1E36]">{request.studentName}</strong> (Enrollment ID:{' '}
                  <span className="font-mono font-medium text-[#0F1E36]">
                    {request.enrollmentId}
                  </span>
                  ) is a bonafide full-time student of the Department of{' '}
                  <strong className="text-[#0F1E36]">{request.department}</strong> for the academic
                  year <span className="font-mono">{request.academicYear}</span>.
                </p>
                <p>
                  Issued upon verified request{' '}
                  <span className="font-mono font-medium text-[#0F1E36]">
                    {request.requestCode}
                  </span>{' '}
                  for the stated purpose: <em>{request.purpose}</em>.
                </p>
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200 text-xs">
                  <div>
                    <p className="text-slate-500">Verification Chain</p>
                    <p className="font-medium text-[#0F1E36] mt-0.5">
                      Department Coordinator & Head of Department
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-500">Digital Issuance Date</p>
                    <p className="font-mono font-medium text-[#0F1E36] mt-0.5">
                      {new Date(request.updatedAt).toISOString().slice(0, 10)}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              fee && (
                <div className="space-y-4 text-sm text-slate-700">
                  <div className="grid grid-cols-2 gap-4 text-xs border-b border-slate-100 pb-4">
                    <div>
                      <p className="text-slate-500">Receipt Number</p>
                      <p className="font-mono font-semibold text-[#0F1E36] mt-0.5">
                        {fee.receiptNumber}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-slate-500">Payment Date</p>
                      <p className="font-mono font-semibold text-[#0F1E36] mt-0.5">{fee.paidAt}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Student Name</span>
                      <span className="font-medium text-[#0F1E36]">{fee.studentName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Enrollment ID</span>
                      <span className="font-mono text-[#0F1E36]">{fee.enrollmentId}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Fee Description</span>
                      <span className="font-medium text-[#0F1E36]">{fee.feeType}</span>
                    </div>
                    <div className="flex justify-between pt-3 border-t border-slate-200 text-base font-bold text-[#0F1E36]">
                      <span>Total Paid</span>
                      <span className="font-mono tabular-nums">
                        ₹{fee.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
