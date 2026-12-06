import type {
  AcademicRecord,
  Announcement,
  Complaint,
  RequestHistoryEntry,
  RequestStatus,
  ServiceRequest,
  UserProfile,
  UserRole,
  VaultDocument,
  WorkflowDefinition,
} from './types';

export const ROLE_LABELS: Record<UserRole, string> = {
  student: 'Student',
  faculty: 'Faculty',
  coordinator: 'Dept. Coordinator',
  hod: 'Head of Department',
  admin: 'Administrator',
  super_admin: 'Super Admin',
};

export function calculateAttendancePercentage(attended: number, total: number): number {
  if (total <= 0 || attended < 0) return 0;
  const pct = (attended / total) * 100;
  return Math.round(Math.min(100, pct) * 10) / 10;
}

export function gradeToPoints(grade: string): number {
  const map: Record<string, number> = {
    'A+': 10,
    A: 9.5,
    'A-': 9,
    'B+': 8.5,
    B: 8,
    'B-': 7.5,
    'C+': 7,
    C: 6.5,
    D: 5,
    F: 0,
  };
  return map[grade] ?? 0;
}

export function marksToGrade(internal: number, external: number): string {
  const avg = Math.round((internal + external) / 2);
  if (avg >= 90) return 'A+';
  if (avg >= 85) return 'A';
  if (avg >= 80) return 'A-';
  if (avg >= 75) return 'B+';
  if (avg >= 70) return 'B';
  if (avg >= 65) return 'B-';
  if (avg >= 60) return 'C+';
  if (avg >= 50) return 'C';
  if (avg >= 40) return 'D';
  return 'F';
}

export interface AcademicSummary {
  overallAttendance: number;
  totalCredits: number;
  gpa: number;
  lowAttendanceSubjects: AcademicRecord[];
}

export function calculateAcademicSummary(records: AcademicRecord[]): AcademicSummary {
  if (records.length === 0) {
    return { overallAttendance: 0, totalCredits: 0, gpa: 0, lowAttendanceSubjects: [] };
  }

  let totalAttended = 0;
  let totalClasses = 0;
  let totalCredits = 0;
  let weightedPoints = 0;
  const lowAttendanceSubjects: AcademicRecord[] = [];

  for (const r of records) {
    totalAttended += r.attendedClasses;
    totalClasses += r.totalClasses;
    totalCredits += r.credits;
    weightedPoints += gradeToPoints(r.grade) * r.credits;
    if (calculateAttendancePercentage(r.attendedClasses, r.totalClasses) < 75) {
      lowAttendanceSubjects.push(r);
    }
  }

  const overallAttendance = calculateAttendancePercentage(totalAttended, totalClasses);
  const gpa = totalCredits > 0 ? Math.round((weightedPoints / totalCredits) * 100) / 100 : 0;

  return { overallAttendance, totalCredits, gpa, lowAttendanceSubjects };
}

export function generateRequestCode(year: number, sequenceNumber: number): string {
  const padded = String(Math.max(1, sequenceNumber)).padStart(6, '0');
  return `EDV-${year}-${padded}`;
}

export function generateComplaintCode(year: number, sequenceNumber: number): string {
  const padded = String(Math.max(1, sequenceNumber)).padStart(4, '0');
  return `GRV-${year}-${padded}`;
}

export type WorkflowAction = 'advance' | 'approve' | 'request_info' | 'reject' | 'cancel';

export function isStaffRole(role: UserRole): boolean {
  return role !== 'student';
}

export function canUserAccessRecord(
  role: UserRole,
  currentUserId: string,
  ownerId: string
): boolean {
  if (isStaffRole(role)) return true;
  return currentUserId === ownerId;
}

export function canUserApproveRequests(role: UserRole): boolean {
  return ['faculty', 'coordinator', 'hod', 'admin', 'super_admin'].includes(role);
}

export function canUserConfigureWorkflows(role: UserRole): boolean {
  return role === 'admin' || role === 'super_admin';
}

export function canUserAddMembers(role: UserRole): boolean {
  return role === 'super_admin';
}

export function canAssignRole(actorRole: UserRole, targetRole: UserRole): boolean {
  if (actorRole === 'super_admin') return true;
  if (actorRole === 'admin') return targetRole !== 'super_admin';
  return false;
}

export const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = 'rajshukla119100@gmail.com';

export function normalizeMemberEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isBootstrappedSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return normalizeMemberEmail(email) === BOOTSTRAPPED_SUPER_ADMIN_EMAIL;
}

export function emailToGrantId(email: string): string {
  const normalized = normalizeMemberEmail(email);
  // Deterministic dual-32-bit FNV-1a hex digest so any valid email produces a safe Firestore ID
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `grant_${part1}_${part2}`;
}

export interface NewMemberValidationInput {
  displayName: string;
  email: string;
  role: UserRole;
  department: string;
  enrollmentId?: string;
  initialPassword?: string;
}

export function validateNewMemberInput(
  input: NewMemberValidationInput
): { valid: boolean; error?: string; normalizedEmail?: string } {
  const name = input.displayName.trim();
  if (name.length < 2 || name.length > 120) {
    return { valid: false, error: 'Full name must be between 2 and 120 characters.' };
  }
  const normalizedEmail = normalizeMemberEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 160) {
    return { valid: false, error: 'Please enter a valid institutional email address.' };
  }
  if (!Object.prototype.hasOwnProperty.call(ROLE_LABELS, input.role)) {
    return { valid: false, error: 'Please select a valid institutional role.' };
  }
  const dept = input.department.trim();
  if (dept.length < 2 || dept.length > 120) {
    return { valid: false, error: 'Department is required.' };
  }
  if (input.initialPassword && input.initialPassword.length > 0 && input.initialPassword.length < 6) {
    return { valid: false, error: 'Initial password must be at least 6 characters.' };
  }
  return { valid: true, normalizedEmail };
}

export function isTerminalRequestStatus(status: RequestStatus): boolean {
  return ['Completed', 'Approved', 'Rejected', 'Cancelled'].includes(status);
}

export function getExpectedCompletionDate(createdAtIso: string, slaDays: number): string {
  const created = new Date(createdAtIso);
  if (Number.isNaN(created.getTime())) {
    return 'TBD';
  }
  const target = new Date(created.getTime() + Math.max(1, slaDays) * 24 * 60 * 60 * 1000);
  return target.toISOString().slice(0, 10);
}

export interface RequestProgressSummary {
  stepNumber: number;
  totalSteps: number;
  nextApprover: string;
  statusExplanation: string;
  expectedDate: string;
}

export function getRequestProgressSummary(
  request: ServiceRequest,
  workflow?: WorkflowDefinition
): RequestProgressSummary {
  const stages = workflow?.stages?.length ? workflow.stages : ['Department Staff', 'HOD'];
  const totalSteps = stages.length;
  const slaDays = workflow?.slaDays ?? 2;
  const expectedDate = getExpectedCompletionDate(request.createdAt, slaDays);

  if (request.status === 'Completed') {
    return {
      stepNumber: totalSteps,
      totalSteps,
      nextApprover: 'Completed — Ready for download',
      statusExplanation: request.certificateIssued
        ? 'All stages approved and official certificate issued.'
        : 'All approval stages finished.',
      expectedDate: request.updatedAt.slice(0, 10),
    };
  }
  if (request.status === 'Approved') {
    return {
      stepNumber: totalSteps,
      totalSteps,
      nextApprover: 'Approved — No further action needed',
      statusExplanation: 'Final approval granted by authorized staff.',
      expectedDate: request.updatedAt.slice(0, 10),
    };
  }
  if (request.status === 'Rejected') {
    return {
      stepNumber: Math.min(totalSteps, request.currentStageIndex + 1),
      totalSteps,
      nextApprover: 'Closed — Rejected',
      statusExplanation: request.rejectionReason || 'Request was rejected by reviewer.',
      expectedDate: request.updatedAt.slice(0, 10),
    };
  }
  if (request.status === 'Cancelled') {
    return {
      stepNumber: Math.min(totalSteps, request.currentStageIndex + 1),
      totalSteps,
      nextApprover: 'Closed — Cancelled by student',
      statusExplanation: 'Withdrawn before final processing.',
      expectedDate: request.updatedAt.slice(0, 10),
    };
  }
  if (request.status === 'Pending Student Information') {
    return {
      stepNumber: Math.min(totalSteps, request.currentStageIndex + 1),
      totalSteps,
      nextApprover: `Student action needed · Then ${request.assignedRole}`,
      statusExplanation: 'Reviewer requested additional details before advancing.',
      expectedDate,
    };
  }

  const stepNumber = Math.min(totalSteps, Math.max(1, request.currentStageIndex + 1));
  return {
    stepNumber,
    totalSteps,
    nextApprover: request.assignedRole || stages[stepNumber - 1] || 'Department Staff',
    statusExplanation:
      request.status === 'Submitted'
        ? `Queued for initial review by ${request.assignedRole}.`
        : `Currently under review at Stage ${stepNumber} of ${totalSteps}.`,
    expectedDate,
  };
}

export const ALLOWED_DOCUMENT_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg'] as const;
export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;

export function validateDocumentUploadFile(
  fileName: string,
  fileSizeBytes: number
): { valid: boolean; error?: string } {
  const ext = fileName.trim().toLowerCase().split('.').pop() || '';
  if (!ALLOWED_DOCUMENT_EXTENSIONS.includes(ext as (typeof ALLOWED_DOCUMENT_EXTENSIONS)[number])) {
    return {
      valid: false,
      error: 'Unsupported file type. Allowed formats: PDF, PNG, JPG, JPEG.',
    };
  }
  if (fileSizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 10 MB size limit. Please upload a smaller file.',
    };
  }
  return { valid: true };
}

export function advanceWorkflowRequest(
  request: ServiceRequest,
  workflow: WorkflowDefinition | undefined,
  action: WorkflowAction,
  actorName: string,
  actorRole: UserRole,
  note: string,
  timestampIso: string
): ServiceRequest {
  if (request.status === 'Completed' || request.status === 'Cancelled') {
    throw new Error(`Cannot modify a request in terminal status: ${request.status}`);
  }

  const stages = workflow?.stages?.length ? workflow.stages : ['Department Staff', 'HOD'];

  if (action === 'cancel') {
    if (request.status !== 'Submitted' && request.status !== 'Pending Student Information') {
      throw new Error('Only Submitted or Pending Information requests can be cancelled.');
    }
    const entry: RequestHistoryEntry = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      requestId: request.id,
      action: 'Cancelled by Student',
      actorName,
      actorRole,
      note: note || 'Request withdrawn by student.',
      status: 'Cancelled',
      createdAt: timestampIso,
    };
    return {
      ...request,
      status: 'Cancelled',
      updatedAt: timestampIso,
      history: [...request.history, entry],
    };
  }

  if (!canUserApproveRequests(actorRole)) {
    throw new Error('Unauthorized: Student accounts cannot process workflow stages.');
  }

  if (action === 'reject') {
    if (!note.trim()) {
      throw new Error('A rejection reason is required.');
    }
    const entry: RequestHistoryEntry = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      requestId: request.id,
      action: 'Request Rejected',
      actorName,
      actorRole,
      note: note.trim(),
      status: 'Rejected',
      createdAt: timestampIso,
    };
    return {
      ...request,
      status: 'Rejected',
      rejectionReason: note.trim(),
      updatedAt: timestampIso,
      history: [...request.history, entry],
    };
  }

  if (action === 'request_info') {
    const entry: RequestHistoryEntry = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      requestId: request.id,
      action: 'Requested Student Information',
      actorName,
      actorRole,
      note: note.trim() || 'Additional supporting information requested.',
      status: 'Pending Student Information',
      createdAt: timestampIso,
    };
    return {
      ...request,
      status: 'Pending Student Information',
      updatedAt: timestampIso,
      history: [...request.history, entry],
    };
  }

  // 'advance' or 'approve'
  const nextStageIndex = request.currentStageIndex + 1;
  const isFinalStage = action === 'approve' || nextStageIndex >= stages.length;

  if (isFinalStage) {
    const issuesCertificate =
      request.serviceType.toLowerCase().includes('certificate') ||
      request.serviceType.toLowerCase().includes('transcript') ||
      request.serviceType.toLowerCase().includes('receipt');

    const finalStatus: RequestStatus = issuesCertificate ? 'Completed' : 'Approved';
    const entry: RequestHistoryEntry = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      requestId: request.id,
      action: issuesCertificate ? 'Approved & Certificate Issued' : 'Final Approval Granted',
      actorName,
      actorRole,
      note: note.trim() || 'All workflow stages verified and approved.',
      status: finalStatus,
      createdAt: timestampIso,
    };

    return {
      ...request,
      status: finalStatus,
      currentStageIndex: Math.max(0, stages.length - 1),
      assignedRole: 'Completed',
      certificateIssued: issuesCertificate,
      updatedAt: timestampIso,
      history: [...request.history, entry],
    };
  }

  const nextAssignee = stages[nextStageIndex] || 'HOD';
  const entry: RequestHistoryEntry = {
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    requestId: request.id,
    action: `Stage Verified — Routed to ${nextAssignee}`,
    actorName,
    actorRole,
    note: note.trim() || `Forwarded to ${nextAssignee} for next approval stage.`,
    status: 'Under Review',
    createdAt: timestampIso,
  };

  return {
    ...request,
    status: 'Under Review',
    currentStageIndex: nextStageIndex,
    assignedRole: nextAssignee,
    updatedAt: timestampIso,
    history: [...request.history, entry],
  };
}

export interface SearchResults {
  requests: ServiceRequest[];
  documents: VaultDocument[];
  academics: AcademicRecord[];
  complaints: Complaint[];
  announcements: Announcement[];
  users: UserProfile[];
}

export function searchEduVaultRecords(
  queryText: string,
  data: {
    requests: ServiceRequest[];
    documents: VaultDocument[];
    academics: AcademicRecord[];
    complaints: Complaint[];
    announcements: Announcement[];
    users: UserProfile[];
  },
  role: UserRole,
  currentUserId: string
): SearchResults {
  const q = queryText.trim().toLowerCase();
  if (!q) {
    return {
      requests: [],
      documents: [],
      academics: [],
      complaints: [],
      announcements: [],
      users: [],
    };
  }

  return {
    requests: data.requests.filter(
      (r) =>
        canUserAccessRecord(role, currentUserId, r.ownerId) &&
        (r.requestCode.toLowerCase().includes(q) ||
          r.serviceType.toLowerCase().includes(q) ||
          r.purpose.toLowerCase().includes(q) ||
          r.studentName.toLowerCase().includes(q) ||
          r.status.toLowerCase().includes(q))
    ),
    documents: data.documents.filter(
      (d) =>
        canUserAccessRecord(role, currentUserId, d.ownerId) &&
        (d.title.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q) ||
          d.fileName.toLowerCase().includes(q) ||
          d.status.toLowerCase().includes(q))
    ),
    academics: data.academics.filter(
      (a) =>
        canUserAccessRecord(role, currentUserId, a.ownerId) &&
        (a.subjectCode.toLowerCase().includes(q) ||
          a.subjectName.toLowerCase().includes(q) ||
          a.grade.toLowerCase().includes(q))
    ),
    complaints: data.complaints.filter(
      (c) =>
        canUserAccessRecord(role, currentUserId, c.ownerId) &&
        (c.complaintCode.toLowerCase().includes(q) ||
          c.subject.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.status.toLowerCase().includes(q))
    ),
    announcements: data.announcements.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.body.toLowerCase().includes(q) ||
        a.department.toLowerCase().includes(q)
    ),
    users: isStaffRole(role)
      ? data.users.filter(
          (u) =>
            u.displayName.toLowerCase().includes(q) ||
            u.enrollmentId.toLowerCase().includes(q) ||
            u.department.toLowerCase().includes(q)
        )
      : [],
  };
}
