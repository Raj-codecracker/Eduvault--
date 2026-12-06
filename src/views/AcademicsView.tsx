import { useState } from 'react';
import { AlertTriangle, Check } from 'lucide-react';
import { useEduVault } from '../context/EduVaultContext';
import {
  calculateAcademicSummary,
  calculateAttendancePercentage,
  isStaffRole,
} from '../domain/eduvaultEngine';
import type { AcademicRecord } from '../domain/types';

export function AcademicsView() {
  const { currentUser, academics, updateAcademicRecord } = useEduVault();
  const staff = isStaffRole(currentUser.role);

  const visibleRecords = staff
    ? academics
    : academics.filter((a) => a.ownerId === currentUser.uid);

  const summary = calculateAcademicSummary(visibleRecords);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [attendedInput, setAttendedInput] = useState(0);
  const [totalInput, setTotalInput] = useState(0);
  const [internalInput, setInternalInput] = useState(0);
  const [externalInput, setExternalInput] = useState(0);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const startEdit = (rec: AcademicRecord) => {
    setEditingId(rec.id);
    setAttendedInput(rec.attendedClasses);
    setTotalInput(rec.totalClasses);
    setInternalInput(rec.internalMarks);
    setExternalInput(rec.externalMarks);
  };

  const handleSaveEdit = (recId: string) => {
    updateAcademicRecord(recId, {
      attendedClasses: Math.max(0, attendedInput),
      totalClasses: Math.max(attendedInput, totalInput),
      internalMarks: Math.min(100, Math.max(0, internalInput)),
      externalMarks: Math.min(100, Math.max(0, externalInput)),
    });
    setEditingId(null);
    setSavedBanner('Attendance and examination marks updated.');
    setTimeout(() => setSavedBanner(null), 3000);
  };

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Cumulative Attendance</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {summary.overallAttendance}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Minimum institutional requirement: 75.0%</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Calculated SGPA</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {summary.gpa.toFixed(2)} / 10.0
          </p>
          <p className="text-xs text-slate-500 mt-1">Auto-computed from credit weights</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Enrolled Credits</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {summary.totalCredits}
          </p>
          <p className="text-xs text-slate-500 mt-1">{visibleRecords.length} subject records</p>
        </div>
      </section>

      {summary.lowAttendanceSubjects.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs text-amber-900">
            <span className="font-semibold">Attendance Advisory: </span>
            {summary.lowAttendanceSubjects.map((s) => `${s.subjectCode} (${calculateAttendancePercentage(s.attendedClasses, s.totalClasses)}%)`).join(', ')}{' '}
            is currently below 75%.
          </div>
        </div>
      )}

      {savedBanner && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center gap-2 text-xs text-emerald-800">
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>{savedBanner}</span>
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#0F1E36]">
              {staff ? 'Department Academic & Attendance Ledger' : 'Semester Subject Performance'}
            </h2>
            <p className="text-xs text-slate-500">
              {staff
                ? 'Faculty and coordinators can update recorded sessions and internal/external marks.'
                : 'Attendance percentages and grades calculate automatically from verified faculty entries.'}
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F4F6FA] border-b border-slate-200 text-xs text-slate-600">
              <tr>
                {staff && <th className="py-3 px-4 font-medium">Student</th>}
                <th className="py-3 px-4 font-medium">Subject</th>
                <th className="py-3 px-4 font-medium text-right">Sessions</th>
                <th className="py-3 px-4 font-medium text-right">Attendance</th>
                <th className="py-3 px-4 font-medium text-right">Internal</th>
                <th className="py-3 px-4 font-medium text-right">External</th>
                <th className="py-3 px-4 font-medium text-right">Grade</th>
                {staff && <th className="py-3 px-4 font-medium text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRecords.map((rec) => {
                const pct = calculateAttendancePercentage(rec.attendedClasses, rec.totalClasses);
                const isEditing = editingId === rec.id;

                return (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    {staff && (
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#0F1E36]">{rec.studentName}</div>
                        <div className="text-xs text-slate-500 font-mono">{rec.enrollmentId}</div>
                      </td>
                    )}
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F1E36]">{rec.subjectName}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        {rec.subjectCode} · Sem {rec.semester} · {rec.credits} Cr
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            aria-label="Attended classes"
                            value={attendedInput}
                            onChange={(e) => setAttendedInput(Number(e.target.value))}
                            className="w-14 px-1.5 py-1 border border-slate-300 rounded text-right"
                          />
                          <span>/</span>
                          <input
                            type="number"
                            aria-label="Total classes"
                            value={totalInput}
                            onChange={(e) => setTotalInput(Number(e.target.value))}
                            className="w-14 px-1.5 py-1 border border-slate-300 rounded text-right"
                          />
                        </div>
                      ) : (
                        `${rec.attendedClasses}/${rec.totalClasses}`
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-medium ${
                        pct < 75 ? 'text-amber-700' : 'text-[#0F1E36]'
                      }`}
                    >
                      {pct}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {isEditing ? (
                        <input
                          type="number"
                          aria-label="Internal marks"
                          value={internalInput}
                          onChange={(e) => setInternalInput(Number(e.target.value))}
                          className="w-16 px-1.5 py-1 border border-slate-300 rounded text-right"
                        />
                      ) : (
                        rec.internalMarks
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {isEditing ? (
                        <input
                          type="number"
                          aria-label="External marks"
                          value={externalInput}
                          onChange={(e) => setExternalInput(Number(e.target.value))}
                          className="w-16 px-1.5 py-1 border border-slate-300 rounded text-right"
                        />
                      ) : (
                        rec.externalMarks
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#0F1E36]">
                      {rec.grade}
                    </td>
                    {staff && (
                      <td className="py-3 px-4 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(rec.id)}
                              className="px-2.5 py-1 text-xs font-medium bg-[#0D9488] text-white rounded hover:bg-[#0F766E]"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-2.5 py-1 text-xs font-medium border border-slate-300 text-slate-700 rounded hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEdit(rec)}
                            className="px-2.5 py-1 text-xs font-medium border border-slate-300 text-[#0F1E36] rounded hover:bg-slate-50"
                          >
                            Edit Marks
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
