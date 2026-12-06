import { useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { StatusText } from '../components/StatusText';
import { useEduVault } from '../context/EduVaultContext';
import { ROLE_LABELS, canUserConfigureWorkflows } from '../domain/eduvaultEngine';
import type { UserRole, WorkflowDefinition } from '../domain/types';

export function AdminView() {
  const {
    currentUser,
    workflows,
    users,
    departments,
    auditLogs,
    updateWorkflow,
    updateUserRoleAndStatus,
    addDepartment,
  } = useEduVault();

  const canConfigure = canUserConfigureWorkflows(currentUser.role);
  const [activeTab, setActiveTab] = useState<'workflows' | 'users' | 'departments' | 'audit'>(
    'workflows'
  );

  // Workflow editing state
  const [editingWfId, setEditingWfId] = useState<string | null>(null);
  const [stagesDraft, setStagesDraft] = useState<string[]>([]);
  const [slaDraft, setSlaDraft] = useState<number>(2);
  const [newStageName, setNewStageName] = useState('');

  // Department creation
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');
  const [hodName, setHodName] = useState('');
  const [coordName, setCoordName] = useState('');

  const startEditWorkflow = (wf: WorkflowDefinition) => {
    setEditingWfId(wf.id);
    setStagesDraft([...wf.stages]);
    setSlaDraft(wf.slaDays);
    setNewStageName('');
  };

  const handleSaveWorkflow = (wfId: string) => {
    if (stagesDraft.length === 0) return;
    updateWorkflow(wfId, stagesDraft, Math.max(1, slaDraft));
    setEditingWfId(null);
  };

  const handleAddDept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim() || !deptCode.trim()) return;
    addDepartment({
      name: deptName,
      code: deptCode,
      hodName: hodName || 'TBD',
      coordinatorName: coordName || 'TBD',
    });
    setDeptName('');
    setDeptCode('');
    setHodName('');
    setCoordName('');
  };

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Governance sections"
        className="flex flex-wrap items-center gap-1.5 bg-white border border-slate-200 rounded-lg p-1 w-full sm:w-fit"
      >
        {(
          [
            { id: 'workflows', label: 'Workflow Builder' },
            { id: 'users', label: 'Users & Roles' },
            { id: 'departments', label: 'Departments' },
            { id: 'audit', label: 'Audit Logs' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[#0F1E36] text-white'
                : 'text-slate-600 hover:text-[#0F1E36]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'workflows' && (
        <section className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-6">
            <h2 className="text-base font-bold text-[#0F1E36]">
              Configurable Service Approval Workflows
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Define multi-stage routing and target SLA days per institutional service.
              {!canConfigure && ' Switch to Administrator or Super Admin to edit workflows.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workflows.map((wf) => {
              const isEditing = editingWfId === wf.id;
              return (
                <div
                  key={wf.id}
                  className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F1E36]">{wf.serviceType}</h3>
                      <p className="text-xs text-slate-500">
                        {wf.department} · SLA {wf.slaDays} day{wf.slaDays > 1 ? 's' : ''}
                      </p>
                    </div>
                    {canConfigure && !isEditing && (
                      <button
                        type="button"
                        onClick={() => startEditWorkflow(wf)}
                        className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded text-[#0F1E36] hover:bg-slate-50"
                      >
                        Configure
                      </button>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                      <div>
                        <label
                          htmlFor={`sla-${wf.id}`}
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Target SLA (Days)
                        </label>
                        <input
                          id={`sla-${wf.id}`}
                          type="number"
                          min={1}
                          max={30}
                          value={slaDraft}
                          onChange={(e) => setSlaDraft(Number(e.target.value))}
                          className="w-24 px-2.5 py-1.5 text-sm border border-slate-300 rounded font-mono"
                        />
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-medium text-slate-700">Approval Stages</p>
                        {stagesDraft.map((st, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-2 text-xs bg-[#F4F6FA] px-3 py-2 rounded border border-slate-200">
                            <span>
                              {idx + 1}. {st}
                            </span>
                            {stagesDraft.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setStagesDraft((prev) => prev.filter((_, i) => i !== idx))
                                }
                                aria-label={`Remove stage ${st}`}
                                className="text-red-600 hover:text-red-800"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        ))}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newStageName}
                            onChange={(e) => setNewStageName(e.target.value)}
                            placeholder="Add stage (e.g., Accounts Officer)"
                            className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newStageName.trim()) return;
                              setStagesDraft((prev) => [...prev, newStageName.trim()]);
                              setNewStageName('');
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded hover:bg-slate-50 inline-flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Add</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingWfId(null)}
                          className="px-3 py-1.5 text-xs border border-slate-300 rounded text-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveWorkflow(wf.id)}
                          className="px-3 py-1.5 text-xs font-medium bg-[#0D9488] text-white rounded hover:bg-[#0F766E] inline-flex items-center gap-1"
                        >
                          <Save className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Save Workflow</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <ol className="space-y-1.5 text-xs text-slate-700 border-t border-slate-100 pt-3">
                      {wf.stages.map((stage, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <span className="font-mono text-slate-600">0{i + 1}.</span>
                          <span>{stage}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === 'users' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-[#0F1E36]">User Directory & Role Access</h2>
            <p className="text-xs text-slate-500">
              Manage institutional accounts across Student, Faculty, Coordinator, HOD, and Admin tiers.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F6FA] border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-medium">Name & ID</th>
                  <th className="py-3 px-4 font-medium">Department</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  {canConfigure && <th className="py-3 px-4 font-medium text-right">Governance</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F1E36]">{u.displayName}</div>
                      <div className="text-xs text-slate-600 font-mono">{u.enrollmentId}</div>
                      {u.email && (
                        <div className="text-xs text-[#0F766E] truncate">{u.email}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{u.department}</td>
                    <td className="py-3 px-4 text-xs font-medium text-[#0F1E36]">
                      {canConfigure ? (
                        <select
                          aria-label={`Role for ${u.displayName}`}
                          value={u.role}
                          onChange={(e) =>
                            updateUserRoleAndStatus(u.uid, e.target.value as UserRole, u.status)
                          }
                          className="px-2 py-1 border border-slate-300 rounded text-xs"
                        >
                          {Object.entries(ROLE_LABELS).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        ROLE_LABELS[u.role]
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={u.status === 'active' ? 'Active' : 'Inactive'} />
                    </td>
                    {canConfigure && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            updateUserRoleAndStatus(
                              u.uid,
                              u.role,
                              u.status === 'active' ? 'inactive' : 'active'
                            )
                          }
                          className="px-2.5 py-1 text-xs font-medium border border-slate-300 rounded hover:bg-slate-50"
                        >
                          {u.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'departments' && (
        <section className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-bold text-[#0F1E36]">Academic Departments</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F4F6FA] border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-medium">Code</th>
                    <th className="py-3 px-4 font-medium">Department</th>
                    <th className="py-3 px-4 font-medium">HOD</th>
                    <th className="py-3 px-4 font-medium">Coordinator</th>
                    <th className="py-3 px-4 font-medium text-right">Students</th>
                    <th className="py-3 px-4 font-medium text-right">Faculty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departments.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#0F1E36]">
                        {d.code}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#0F1E36]">{d.name}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{d.hodName}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{d.coordinatorName}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {d.studentCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {d.facultyCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {canConfigure && (
            <form
              onSubmit={handleAddDept}
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
            >
              <h3 className="text-sm font-bold text-[#0F1E36]">Register New Department</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  placeholder="Department Name"
                  aria-label="Department Name"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <input
                  type="text"
                  required
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                  placeholder="Code (e.g., BIO)"
                  aria-label="Department Code"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
                />
                <input
                  type="text"
                  value={hodName}
                  onChange={(e) => setHodName(e.target.value)}
                  placeholder="HOD Name"
                  aria-label="HOD Name"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <input
                  type="text"
                  value={coordName}
                  onChange={(e) => setCoordName(e.target.value)}
                  placeholder="Coordinator Name"
                  aria-label="Coordinator Name"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E]"
                >
                  Add Department
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {activeTab === 'audit' && (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-[#0F1E36]">Institutional Audit Logs</h2>
            <p className="text-xs text-slate-500">
              Chronological record of approvals, document verifications, and governance actions.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F6FA] border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Actor</th>
                  <th className="py-3 px-4 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">
                      {log.createdAt.slice(0, 19).replace('T', ' ')}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className="font-medium text-[#0F1E36]">{log.actorName}</span>{' '}
                      <span className="text-slate-500">({ROLE_LABELS[log.actorRole]})</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#0F1E36]">{log.action}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {log.targetType} · {log.targetId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
