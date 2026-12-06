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

  const [studentFilter, setStudentFilter] = useState<string>('all');

  const scopedRecords = staff
    ? academics
    : academics.filter((a) => a.ownerId === currentUser.uid);

  const studentOptions = Array.from(
    new Map(scopedRecords.map((r) => [r.ownerId, r.studentName])).entries()
  );

  const visibleRecords =
    staff && studentFilter !== 'all'
      ? scopedRecords.filter((r) => r.ownerId === studentFilter)
      : scopedRecords;

  const summary = calculateAcademicSummary(visibleRecords);
  const uniqueOwners = new Set(visibleRecords.map((r) => r.ownerId)).size;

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
          <p className="text-xs font-medium text-slate-600">Cumulative Attendance</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {summary.overallAttendance}%
          </p>
          <p className="text-xs text-slate-600 mt-1">Minimum institutional requirement: 75.0%</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-600">Calculated SGPA</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {summary.gpa.toFixed(2)} / 10.0
          </p>
          <p className="text-xs text-slate-600 mt-1">Auto-computed from credit weights</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-600">Enrolled Credits</p>
          <p className="text-2xl font-bold text-[#0F1E36] font-mono tabular-nums mt-1">
            {summary.totalCredits}
          </p>
          <p className="text-xs text-slate-600 mt-1">
            {visibleRecords.length} subject {visibleRecords.length === 1 ? 'record' : 'records'}
            {staff ? ` across ${uniqueOwners} ${uniqueOwners === 1 ? 'student' : 'students'}` : ''}
          </p>
        </div>
      </section>

      {summary.lowAttendanceSubjects.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs text-amber-900">
            <span className="font-semibold">Attendance Advisory: </span>
            {summary.lowAttendanceSubjects
              .map(
                (s) =>
                  `${s.subjectCode} — ${s.subjectName} (${calculateAttendancePercentage(
                    s.attendedClasses,
                    s.totalClasses
                  )}%)`
              )
              .join(', ')}{' '}
            is currently below the 75% minimum requirement.
          </div>
        </div>
      )}

      {savedBanner && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex items-center gap-2 text-xs text-emerald-800"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>{savedBanner}</span>
        </div>
      )}

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1E36]">
              {staff ? 'Department Academic & Attendance Ledger' : 'Semester Subject Performance'}
            </h2>
            <p className="text-xs text-slate-600">
              {staff
                ? `${visibleRecords.length} records across ${uniqueOwners} ${uniqueOwners === 1 ? 'student' : 'students'} · Faculty and coordinators can edit sessions and marks.`
                : `${visibleRecords.length} subjects · Attendance percentages and grades calculate automatically from verified faculty entries.`}
            </p>
          </div>
          {staff && studentOptions.length > 1 && (
            <div className="flex items-center gap-2">
              <label htmlFor="academics-student-filter" className="text-xs font-medium text-slate-600">
                Student:
              </label>
              <select
                id="academics-student-filter"
                value={studentFilter}
                onChange={(e) => setStudentFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-[#0F1E36]"
              >
                <option value="all">All Students ({scopedRecords.length})</option>
                {studentOptions.map(([uid, name]) => (
                  <option key={uid} value={uid}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {visibleRecords.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#0F1E36]">
              No academic records found for this account yet.
            </p>
            <p className="text-xs text-slate-600">
              Enrolled semester subjects, attendance sessions, and grades appear here once recorded by faculty.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F6FA] border-b border-slate-200 text-xs text-slate-700">
                <tr>
                  {staff && <th className="py-3 px-4 font-medium">Student</th>}
                  <th className="py-3 px-4 font-medium">Subject</th>
                  <th className="py-3 px-4 font-medium text-right">Sessions</th>
                  <th className="py-3 px-4 font-medium text-right">Attendance & Standing</th>
                  <th className="py-3 px-4 font-medium text-right">Internal</th>
                  <th className="py-3 px-4 font-medium text-right">External</th>
                  <th className="py-3 px-4 font-medium text-right">Grade</th>
                  {staff && <th className="py-3 px-4 font-medium text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleRecords.map((rec) => {
                  const pct = calculateAttendancePercentage(rec.attendedClasses, rec.totalClasses);
                  const isBelowMin = pct < 75;
                  const isEditing = editingId === rec.id;

                  return (
                    <tr
                      key={rec.id}
                      className={isBelowMin ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-slate-50/70'}
                    >
                      {staff && (
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#0F1E36]">{rec.studentName}</div>
                          <div className="text-xs text-slate-600 font-mono">{rec.enrollmentId}</div>
                        </td>
                      )}
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#0F1E36]">{rec.subjectName}</div>
                        <div className="text-xs text-slate-600 font-mono">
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
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <div className={isBelowMin ? 'text-amber-800 font-semibold' : 'text-[#0F1E36] font-medium'}>
                          {pct}%
                        </div>
                        <div
                          className={`text-[11px] font-sans ${
                            isBelowMin ? 'text-amber-800 font-semibold' : 'text-slate-600'
                          }`}
                        >
                          {isBelowMin ? 'Below 75% min' : 'Meets 75%'}
                        </div>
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
        )}
      </section>
    </div>
  );
}
