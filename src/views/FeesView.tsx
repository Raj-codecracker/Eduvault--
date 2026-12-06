import { useState } from 'react';
import { Receipt } from 'lucide-react';
import { CertificateModal } from '../components/CertificateModal';
import { StatusText } from '../components/StatusText';
import { useEduVault } from '../context/EduVaultContext';
import { isStaffRole } from '../domain/eduvaultEngine';
import type { FeeRecord } from '../domain/types';

export function FeesView() {
  const { currentUser, fees, payFee } = useEduVault();
  const staff = isStaffRole(currentUser.role);
  const [receiptFee, setReceiptFee] = useState<FeeRecord | null>(null);
  const [confirmFeeId, setConfirmFeeId] = useState<string | null>(null);

  const scopedFees = staff ? fees : fees.filter((f) => f.ownerId === currentUser.uid);

  const paidTotal = scopedFees
    .filter((f) => f.status === 'Paid')
    .reduce((sum, f) => sum + f.amount, 0);
  const pendingTotal = scopedFees
    .filter((f) => f.status !== 'Paid')
    .reduce((sum, f) => sum + f.amount, 0);

  const feePendingConfirm = scopedFees.find((f) => f.id === confirmFeeId) || null;

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-600">Total Settled Fees</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            ₹{paidTotal.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            {scopedFees.filter((f) => f.status === 'Paid').length} official receipts available
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-600">Outstanding Balance</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            ₹{pendingTotal.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            {scopedFees.filter((f) => f.status !== 'Paid').length} pending items
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-600">Financial Clearance</p>
          <p className="text-2xl font-bold text-[#0F1E36] mt-1">
            {pendingTotal === 0 ? 'Cleared' : 'Balance Due'}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            No card credentials are stored on EduVault
          </p>
        </div>
      </section>

      {feePendingConfirm && (
        <div
          role="alertdialog"
          aria-label="Confirm Fee Payment Recording"
          className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="text-xs text-amber-950">
            <strong>Confirm Recording Payment:</strong> Marking{' '}
            <strong>{feePendingConfirm.feeType}</strong> (₹
            {feePendingConfirm.amount.toLocaleString('en-IN')}) as Paid generates an official digital receipt and settles this balance.
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmFeeId(null)}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 bg-white text-slate-700 rounded hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                payFee(feePendingConfirm.id);
                setConfirmFeeId(null);
              }}
              className="px-3 py-1.5 text-xs font-medium bg-[#0D9488] text-white rounded hover:bg-[#0F766E]"
            >
              Confirm Payment
            </button>
          </div>
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-[#0F1E36]">Semester Fee Ledger</h2>
          <p className="text-xs text-slate-600">
            Institutional tuition, examination, and facility fee records
          </p>
        </div>
        {scopedFees.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#0F1E36]">No fee items assigned to this account yet.</p>
            <p className="text-xs text-slate-600">
              Tuition, examination, and facility invoices appear here once issued by Accounts.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F6FA] border-b border-slate-200 text-xs text-slate-700">
                <tr>
                  {staff && <th className="py-3 px-4 font-medium">Student</th>}
                  <th className="py-3 px-4 font-medium">Fee Item</th>
                  <th className="py-3 px-4 font-medium">Semester</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium">Due Date</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedFees.map((fee) => (
                  <tr key={fee.id} className="hover:bg-slate-50/70">
                    {staff && (
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#0F1E36]">{fee.studentName}</div>
                        <div className="text-xs text-slate-600 font-mono">{fee.enrollmentId}</div>
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F1E36]">{fee.feeType}</div>
                      {fee.receiptNumber && (
                        <div className="text-xs text-slate-600 font-mono">{fee.receiptNumber}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">Sem {fee.semester}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#0F1E36]">
                      ₹{fee.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{fee.dueDate}</td>
                    <td className="py-3 px-4">
                      <StatusText status={fee.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      {fee.status === 'Paid' ? (
                        <button
                          type="button"
                          onClick={() => setReceiptFee(fee)}
                          className="px-3 py-1 text-xs font-medium border border-slate-300 text-[#0F1E36] rounded hover:bg-slate-50 inline-flex items-center gap-1.5"
                        >
                          <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>View Receipt</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmFeeId(fee.id)}
                          className="px-3 py-1 text-xs font-medium bg-[#0D9488] text-white rounded hover:bg-[#0F766E]"
                        >
                          Record Payment
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CertificateModal fee={receiptFee} onClose={() => setReceiptFee(null)} />
    </div>
  );
}
