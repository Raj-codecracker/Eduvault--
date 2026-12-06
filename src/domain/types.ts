export type UserRole =
  | 'student'
  | 'faculty'
  | 'coordinator'
  | 'hod'
  | 'admin'
  | 'super_admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  department: string;
  enrollmentId: string;
  course: string;
  semester: number;
  admissionYear: number;
  status: 'active' | 'inactive';
  email?: string;
  avatarUrl?: string;
}

export interface MemberAccessGrant {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  department: string;
  enrollmentId: string;
  course: string;
  semester: number;
  status: 'active' | 'inactive';
  grantedBy: string;
  grantedByEmail: string;
  claimedUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  dob: string;
  gender: string;
  permanentAddress: string;
  currentAddress: string;
  guardianName: string;
  guardianContact: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  hodName: string;
  coordinatorName: string;
  studentCount: number;
  facultyCount: number;
  avgAttendance: number;
}

export interface AcademicRecord {
  id: string;
  ownerId: string;
  studentName: string;
  enrollmentId: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  credits: number;
  attendedClasses: number;
  totalClasses: number;
  internalMarks: number;
  externalMarks: number;
  grade: string;
  updatedAt: string;
}

export type DocumentCategory =
  | 'Identity'
  | 'Marksheet'
  | 'Certificate'
  | 'Fee Receipt'
  | 'Admission'
  | 'Internship'
  | 'Other';

export type DocumentStatus =
  | 'Pending Verification'
  | 'Verified'
  | 'Rejected'
  | 'Expired';

export interface VaultDocument {
  id: string;
  ownerId: string;
  studentName: string;
  enrollmentId: string;
  title: string;
  category: DocumentCategory;
  fileName: string;
  fileSizeLabel: string;
  mimeType: string;
  status: DocumentStatus;
  verifiedBy?: string;
  rejectionReason?: string;
  aiSummary?: string;
  uploadedAt: string;
  updatedAt: string;
}

export type RequestStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'Pending Student Information'
  | 'Approved'
  | 'Rejected'
  | 'Completed'
  | 'Cancelled';

export interface RequestHistoryEntry {
  id: string;
  requestId: string;
  action: string;
  actorName: string;
  actorRole: UserRole | 'system';
  note: string;
  status: RequestStatus;
  createdAt: string;
}

export interface ServiceRequest {
  id: string;
  requestCode: string;
  ownerId: string;
  studentName: string;
  enrollmentId: string;
  department: string;
  serviceType: string;
  purpose: string;
  academicYear: string;
  notes?: string;
  status: RequestStatus;
  currentStageIndex: number;
  assignedRole: string;
  rejectionReason?: string;
  certificateIssued: boolean;
  createdAt: string;
  updatedAt: string;
  history: RequestHistoryEntry[];
}

export interface WorkflowDefinition {
  id: string;
  serviceType: string;
  department: string;
  slaDays: number;
  stages: string[];
  description: string;
  updatedAt: string;
}

export interface FeeRecord {
  id: string;
  ownerId: string;
  studentName: string;
  enrollmentId: string;
  feeType: string;
  semester: number;
  amount: number;
  dueDate: string;
  status: 'Paid' | 'Pending' | 'Overdue';
  receiptNumber?: string;
  paidAt?: string;
}

export type ComplaintCategory =
  | 'Academic Issues'
  | 'Faculty-related Issues'
  | 'Infrastructure Issues'
  | 'Examination Issues'
  | 'Fee-related Issues'
  | 'Technical Issues'
  | 'Other Issues';

export type ComplaintPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type ComplaintStatus =
  | 'Open'
  | 'Investigating'
  | 'Escalated'
  | 'Resolved'
  | 'Closed';

export interface ComplaintComment {
  id: string;
  authorName: string;
  authorRole: string;
  message: string;
  createdAt: string;
}

export interface Complaint {
  id: string;
  complaintCode: string;
  ownerId: string;
  studentName: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  department: string;
  subject: string;
  description: string;
  status: ComplaintStatus;
  resolutionNote?: string;
  escalated: boolean;
  comments: ComplaintComment[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  category: 'request' | 'document' | 'academic' | 'fee' | 'announcement' | 'complaint';
  read: boolean;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  department: string;
  authorName: string;
  authorRole: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
}
