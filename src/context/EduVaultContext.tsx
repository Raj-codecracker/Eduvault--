import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  advanceWorkflowRequest,
  canAssignRole,
  canUserAddMembers,
  emailToGrantId,
  generateComplaintCode,
  generateRequestCode,
  isStaffRole,
  marksToGrade,
  normalizeMemberEmail,
  validateNewMemberInput,
  type WorkflowAction,
} from '../domain/eduvaultEngine';
import {
  SEED_ACADEMICS,
  SEED_ANNOUNCEMENTS,
  SEED_AUDIT_LOGS,
  SEED_COMPLAINTS,
  SEED_DEPARTMENTS,
  SEED_DOCUMENTS,
  SEED_FEES,
  SEED_NOTIFICATIONS,
  SEED_PRIVATE_INFO,
  SEED_REQUESTS,
  SEED_USERS,
  SEED_WORKFLOWS,
} from '../domain/seedData';
import type {
  AcademicRecord,
  Announcement,
  AuditLog,
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  Department,
  DocumentCategory,
  DocumentStatus,
  FeeRecord,
  MemberAccessGrant,
  NotificationItem,
  ServiceRequest,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  VaultDocument,
  WorkflowDefinition,
} from '../domain/types';
import {
  auth,
  googleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from '../lib/firebase';
import {
  ensureUserInFirestore,
  fetchUserScopedCollections,
  persistComplaintToFirestore,
  persistDocumentToFirestore,
  persistServiceRequestToFirestore,
  persistUserRoleAndStatusInFirestore,
  provisionMemberGrantInFirestore,
  revokeMemberGrantInFirestore,
  updateMemberGrantInFirestore,
  updatePrivateProfileInFirestore,
  updateServiceRequestInFirestore,
} from '../lib/firestoreSync';

export type NavSection =
  | 'overview'
  | 'profile'
  | 'academics'
  | 'documents'
  | 'services'
  | 'fees'
  | 'complaints'
  | 'announcements'
  | 'assistant'
  | 'admin';

export interface AddMemberInput {
  displayName: string;
  email: string;
  role: UserRole;
  department: string;
  enrollmentId: string;
  course: string;
  semester: number;
  initialPassword?: string;
}

interface EduVaultContextValue {
  authMode: 'unauthenticated' | 'sandbox' | 'firebase';
  authError: string | null;
  needsEmailVerification: boolean;
  isLoadingAuth: boolean;
  firebaseUser: User | null;
  currentUser: UserProfile;
  currentPrivateInfo: UserPrivateInfo;
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  enterSandboxAsRole: (role: UserRole) => void;
  switchSandboxRole: (role: UserRole) => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  resendVerificationEmail: () => Promise<{ ok: boolean; message: string }>;
  refreshFirebaseAuthUser: () => Promise<void>;
  logout: () => Promise<void>;

  users: UserProfile[];
  memberGrants: MemberAccessGrant[];
  departments: Department[];
  academics: AcademicRecord[];
  documents: VaultDocument[];
  requests: ServiceRequest[];
  workflows: WorkflowDefinition[];
  fees: FeeRecord[];
  complaints: Complaint[];
  notifications: NotificationItem[];
  announcements: Announcement[];
  auditLogs: AuditLog[];

  updateProfileContact: (updates: Partial<UserPrivateInfo>) => Promise<void>;
  updateAcademicRecord: (
    recordId: string,
    updates: { attendedClasses: number; totalClasses: number; internalMarks: number; externalMarks: number }
  ) => void;
  uploadDocument: (input: {
    title: string;
    category: DocumentCategory;
    fileName: string;
    fileSizeLabel: string;
    mimeType: string;
    aiSummary?: string;
  }) => Promise<VaultDocument>;
  verifyDocument: (docId: string, status: DocumentStatus, reason?: string) => void;
  submitServiceRequest: (input: {
    serviceType: string;
    purpose: string;
    academicYear: string;
    notes?: string;
  }) => Promise<ServiceRequest>;
  processServiceRequest: (requestId: string, action: WorkflowAction, note: string) => Promise<void>;
  payFee: (feeId: string) => void;
  submitComplaint: (input: {
    category: ComplaintCategory;
    priority: ComplaintPriority;
    department: string;
    subject: string;
    description: string;
  }) => Promise<Complaint>;
  updateComplaintStatus: (
    complaintId: string,
    status: ComplaintStatus,
    resolutionNote?: string,
    escalated?: boolean
  ) => void;
  addComplaintComment: (complaintId: string, message: string) => void;
  markNotificationRead: (notifId: string) => void;
  markAllNotificationsRead: () => void;
  publishAnnouncement: (input: { title: string; body: string; department: string }) => void;
  updateWorkflow: (workflowId: string, stages: string[], slaDays: number) => void;
  updateUserRoleAndStatus: (uid: string, role: UserRole, status: 'active' | 'inactive') => Promise<void>;
  addMember: (input: AddMemberInput) => Promise<{ ok: boolean; message: string }>;
  updateMemberGrant: (grantId: string, role: UserRole, status: 'active' | 'inactive') => Promise<void>;
  revokeMemberGrant: (grantId: string) => Promise<void>;
  addDepartment: (input: { name: string; code: string; hodName: string; coordinatorName: string }) => void;
}

const EduVaultContext = createContext<EduVaultContextValue | null>(null);

function findSeedUserByRole(role: UserRole): UserProfile {
  return SEED_USERS.find((u) => u.role === role) || SEED_USERS[0];
}

function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password. Double-check your credentials or reset your password.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method). Use Google sign-in or enable Email/Password in Firebase Console.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many unsuccessful sign-in attempts. Please wait a moment or reset your password.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

export function EduVaultProvider({ children }: { children: React.ReactNode }) {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [authMode, setAuthMode] = useState<'unauthenticated' | 'sandbox' | 'firebase'>(
    autostart ? 'sandbox' : 'unauthenticated'
  );
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState<boolean>(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState<boolean>(true);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);

  const [currentUser, setCurrentUser] = useState<UserProfile>(SEED_USERS[0]);
  const [privateInfoMap, setPrivateInfoMap] = useState<Record<string, UserPrivateInfo>>(SEED_PRIVATE_INFO);
  const [activeSection, setActiveSection] = useState<NavSection>('overview');

  const [users, setUsers] = useState<UserProfile[]>(SEED_USERS);
  const [memberGrants, setMemberGrants] = useState<MemberAccessGrant[]>([]);
  const [departments, setDepartments] = useState<Department[]>(SEED_DEPARTMENTS);
  const [academics, setAcademics] = useState<AcademicRecord[]>(SEED_ACADEMICS);
  const [documents, setDocuments] = useState<VaultDocument[]>(SEED_DOCUMENTS);
  const [requests, setRequests] = useState<ServiceRequest[]>(SEED_REQUESTS);
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>(SEED_WORKFLOWS);
  const [fees, setFees] = useState<FeeRecord[]>(SEED_FEES);
  const [complaints, setComplaints] = useState<Complaint[]>(SEED_COMPLAINTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(SEED_NOTIFICATIONS);
  const [announcements, setAnnouncements] = useState<Announcement[]>(SEED_ANNOUNCEMENTS);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(SEED_AUDIT_LOGS);

  const hydrateFirebaseUser = async (user: User) => {
    const { profile, privateInfo, needsEmailVerification: unverified } = await ensureUserInFirestore(user);
    setCurrentUser(profile);
    setNeedsEmailVerification(unverified);
    setPrivateInfoMap((prev) => ({ ...prev, [profile.uid]: privateInfo }));
    setAuthMode('firebase');
    setAuthError(null);

    if (unverified) {
      setUsers([profile]);
      setMemberGrants([]);
      setAcademics([]);
      setDocuments([]);
      setRequests([]);
      setFees([]);
      setComplaints([]);
      setNotifications([]);
      return;
    }

    const staffAccount = isStaffRole(profile.role);
    const isSuperAdminAccount = profile.role === 'super_admin';
    const remote = await fetchUserScopedCollections(profile.uid, staffAccount, isSuperAdminAccount);

    if (staffAccount) {
      const mergedUsers = [
        profile,
        ...remote.users.filter((u) => u.uid !== profile.uid),
      ];
      setUsers(mergedUsers);
      setMemberGrants(remote.memberGrants);
      setDocuments((prev) => [
        ...remote.documents,
        ...prev.filter((d) => !remote.documents.some((rd) => rd.id === d.id)),
      ]);
      setRequests((prev) => [
        ...remote.requests,
        ...prev.filter((r) => !remote.requests.some((rr) => rr.id === r.id)),
      ]);
      setFees((prev) => [
        ...remote.fees,
        ...prev.filter((f) => !remote.fees.some((rf) => rf.id === f.id)),
      ]);
      setComplaints((prev) => [
        ...remote.complaints,
        ...prev.filter((c) => !remote.complaints.some((rc) => rc.id === c.id)),
      ]);
    } else {
      setUsers([profile]);
      setMemberGrants([]);
      // Keep signed-in student workspace strictly isolated from demo student seed records
      setAcademics([]);
      setDocuments(remote.documents);
      setRequests(remote.requests);
      setFees(remote.fees);
      setComplaints(remote.complaints);
    }
    setNotifications(remote.notifications);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          await hydrateFirebaseUser(user);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Failed to load profile from Firestore.');
        }
      } else {
        setNeedsEmailVerification(false);
      }
      setIsLoadingAuth(false);
    });
    return unsubscribe;
  }, []);

  const appendAudit = (action: string, targetType: string, targetId: string) => {
    const entry: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorId: currentUser.uid,
      actorName: currentUser.displayName,
      actorRole: currentUser.role,
      action,
      targetType,
      targetId,
      createdAt: new Date().toISOString(),
    };
    setAuditLogs((prev) => [entry, ...prev]);
  };

  const pushNotification = (
    recipientId: string,
    title: string,
    message: string,
    category: NotificationItem['category']
  ) => {
    const item: NotificationItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recipientId,
      title,
      message,
      category,
      read: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [item, ...prev]);
  };

  const enterSandboxAsRole = (role: UserRole) => {
    setUsers(SEED_USERS);
    setMemberGrants([]);
    setDepartments(SEED_DEPARTMENTS);
    setAcademics(SEED_ACADEMICS);
    setDocuments(SEED_DOCUMENTS);
    setRequests(SEED_REQUESTS);
    setWorkflows(SEED_WORKFLOWS);
    setFees(SEED_FEES);
    setComplaints(SEED_COMPLAINTS);
    setNotifications(SEED_NOTIFICATIONS);
    setAnnouncements(SEED_ANNOUNCEMENTS);
    setAuditLogs(SEED_AUDIT_LOGS);
    setPrivateInfoMap(SEED_PRIVATE_INFO);
    const chosen = findSeedUserByRole(role);
    setCurrentUser(chosen);
    setNeedsEmailVerification(false);
    setAuthMode('sandbox');
    setAuthError(null);
    setActiveSection('overview');
  };

  const switchSandboxRole = (role: UserRole) => {
    if (authMode !== 'sandbox') return;
    const chosen = users.find((u) => u.role === role) || findSeedUserByRole(role);
    setCurrentUser(chosen);
    if (role === 'student' && activeSection === 'admin') {
      setActiveSection('overview');
    }
  };

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  };

  const signInWithEmail = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, normalizeMemberEmail(email), password);
      return { ok: true };
    } catch (err) {
      const message = formatFirebaseAuthError(err);
      setAuthError(message);
      return { ok: false, error: message };
    }
  };

  const sendPasswordReset = async (email: string): Promise<{ ok: boolean; message: string }> => {
    const cleanEmail = normalizeMemberEmail(email);
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, message: 'Enter your email address first to send a password reset link.' };
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      return {
        ok: true,
        message: `Password reset email sent to ${cleanEmail}. Check your inbox and spam folder.`,
      };
    } catch (err) {
      return { ok: false, message: formatFirebaseAuthError(err) };
    }
  };

  const resendVerificationEmail = async (): Promise<{ ok: boolean; message: string }> => {
    if (!auth.currentUser) {
      return { ok: false, message: 'Sign in first to send a verification email.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      return {
        ok: true,
        message: `Verification link sent to ${auth.currentUser.email}. Open the link in your inbox, then click Refresh Status.`,
      };
    } catch (err) {
      return { ok: false, message: formatFirebaseAuthError(err) };
    }
  };

  const refreshFirebaseAuthUser = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const updatedUser = auth.currentUser;
    setFirebaseUser(updatedUser);
    await hydrateFirebaseUser(updatedUser);
  };

  const logout = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setUsers(SEED_USERS);
    setMemberGrants([]);
    setAcademics(SEED_ACADEMICS);
    setDocuments(SEED_DOCUMENTS);
    setRequests(SEED_REQUESTS);
    setFees(SEED_FEES);
    setComplaints(SEED_COMPLAINTS);
    setNotifications(SEED_NOTIFICATIONS);
    setCurrentUser(SEED_USERS[0]);
    setNeedsEmailVerification(false);
    setAuthMode('unauthenticated');
    setActiveSection('overview');
  };

  const currentPrivateInfo: UserPrivateInfo = useMemo(() => {
    return (
      privateInfoMap[currentUser.uid] || {
        uid: currentUser.uid,
        email:
          currentUser.email ||
          `${currentUser.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}@university.edu`,
        phone: '+91 98200 10020',
        dob: '1992-07-12',
        gender: 'Not specified',
        permanentAddress: 'Academic Staff Quarters, University Campus',
        currentAddress: 'Academic Staff Quarters, University Campus',
        guardianName: 'Institutional Emergency Contact',
        guardianContact: '+91 20 2560 1100',
      }
    );
  }, [currentUser, privateInfoMap]);

  const updateProfileContact = async (updates: Partial<UserPrivateInfo>) => {
    const next: UserPrivateInfo = { ...currentPrivateInfo, ...updates };
    setPrivateInfoMap((prev) => ({ ...prev, [currentUser.uid]: next }));
    if (authMode === 'firebase' && !needsEmailVerification) {
      await updatePrivateProfileInFirestore(currentUser.uid, next);
    }
    appendAudit('Updated Personal Contact & Guardian Record', 'UserProfile', currentUser.enrollmentId);
  };

  const updateAcademicRecord = (
    recordId: string,
    updates: { attendedClasses: number; totalClasses: number; internalMarks: number; externalMarks: number }
  ) => {
    const grade = marksToGrade(updates.internalMarks, updates.externalMarks);
    const now = new Date().toISOString();
    setAcademics((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? {
              ...rec,
              ...updates,
              grade,
              updatedAt: now,
            }
          : rec
      )
    );
    const target = academics.find((a) => a.id === recordId);
    if (target) {
      pushNotification(
        target.ownerId,
        'Academic Record Updated',
        `${target.subjectCode} (${target.subjectName}) attendance and internal marks were updated by ${currentUser.displayName}.`,
        'academic'
      );
      appendAudit('Updated Attendance & Marks', 'AcademicRecord', `${target.enrollmentId}:${target.subjectCode}`);
    }
  };

  const uploadDocument = async (input: {
    title: string;
    category: DocumentCategory;
    fileName: string;
    fileSizeLabel: string;
    mimeType: string;
    aiSummary?: string;
  }): Promise<VaultDocument> => {
    const now = new Date().toISOString();
    const newDoc: VaultDocument = {
      id: `doc-${Date.now()}`,
      ownerId: currentUser.uid,
      studentName: currentUser.displayName,
      enrollmentId: currentUser.enrollmentId,
      title: input.title.trim(),
      category: input.category,
      fileName: input.fileName,
      fileSizeLabel: input.fileSizeLabel,
      mimeType: input.mimeType,
      status: 'Pending Verification',
      aiSummary: input.aiSummary,
      uploadedAt: now,
      updatedAt: now,
    };
    setDocuments((prev) => [newDoc, ...prev]);
    if (authMode === 'firebase' && !needsEmailVerification) {
      await persistDocumentToFirestore(newDoc);
    }
    appendAudit('Uploaded Document to Digital Vault', 'VaultDocument', newDoc.fileName);
    return newDoc;
  };

  const verifyDocument = (docId: string, status: DocumentStatus, reason?: string) => {
    const now = new Date().toISOString();
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId
          ? {
              ...d,
              status,
              verifiedBy: status === 'Verified' ? currentUser.displayName : undefined,
              rejectionReason: status === 'Rejected' ? reason || 'Document unreadable or mismatch.' : undefined,
              updatedAt: now,
            }
          : d
      )
    );
    const target = documents.find((d) => d.id === docId);
    if (target) {
      pushNotification(
        target.ownerId,
        `Document ${status}`,
        `Your document "${target.title}" is now marked ${status}.`,
        'document'
      );
      appendAudit(`Marked Document ${status}`, 'VaultDocument', target.fileName);
    }
  };

  const submitServiceRequest = async (input: {
    serviceType: string;
    purpose: string;
    academicYear: string;
    notes?: string;
  }): Promise<ServiceRequest> => {
    const now = new Date().toISOString();
    const wf = workflows.find((w) => w.serviceType === input.serviceType);
    const requestCode = generateRequestCode(2026, 125 + requests.length + 1);
    const reqId = `req-${Date.now()}`;
    const firstStage = wf?.stages[0] || 'Dept. Coordinator';

    const newReq: ServiceRequest = {
      id: reqId,
      requestCode,
      ownerId: currentUser.uid,
      studentName: currentUser.displayName,
      enrollmentId: currentUser.enrollmentId,
      department: currentUser.department,
      serviceType: input.serviceType,
      purpose: input.purpose.trim(),
      academicYear: input.academicYear,
      notes: input.notes?.trim() || undefined,
      status: 'Submitted',
      currentStageIndex: 0,
      assignedRole: firstStage,
      certificateIssued: false,
      createdAt: now,
      updatedAt: now,
      history: [
        {
          id: `hist-${Date.now()}`,
          requestId: reqId,
          action: 'Request Submitted',
          actorName: currentUser.displayName,
          actorRole: currentUser.role,
          note: `Auto-assigned to ${firstStage} via ${input.serviceType} workflow.`,
          status: 'Submitted',
          createdAt: now,
        },
      ],
    };

    setRequests((prev) => [newReq, ...prev]);
    if (authMode === 'firebase' && !needsEmailVerification) {
      await persistServiceRequestToFirestore(newReq);
    }
    pushNotification(
      currentUser.uid,
      'Service Request Submitted',
      `${requestCode} (${input.serviceType}) has been routed to ${firstStage}.`,
      'request'
    );
    appendAudit('Submitted Service Request', 'ServiceRequest', requestCode);
    return newReq;
  };

  const processServiceRequest = async (requestId: string, action: WorkflowAction, note: string) => {
    const existingReq = requests.find((r) => r.id === requestId);
    if (!existingReq) return;
    const wf = workflows.find((w) => w.serviceType === existingReq.serviceType);
    const updated = advanceWorkflowRequest(
      existingReq,
      wf,
      action,
      currentUser.displayName,
      currentUser.role,
      note,
      new Date().toISOString()
    );
    setRequests((prev) => prev.map((r) => (r.id === requestId ? updated : r)));
    if (authMode === 'firebase' && !needsEmailVerification) {
      await updateServiceRequestInFirestore(updated);
    }
    pushNotification(
      updated.ownerId,
      `Request ${updated.requestCode} — ${updated.status}`,
      `Your ${updated.serviceType} request was updated by ${currentUser.displayName}: ${updated.status}.`,
      'request'
    );
    appendAudit(`Workflow Action (${action}) -> ${updated.status}`, 'ServiceRequest', updated.requestCode);
  };

  const payFee = (feeId: string) => {
    const nowDate = new Date().toISOString().slice(0, 10);
    const receiptNumber = `REC-2026-${Math.floor(1000 + Math.random() * 8999)}`;
    setFees((prev) =>
      prev.map((f) =>
        f.id === feeId
          ? {
              ...f,
              status: 'Paid',
              receiptNumber,
              paidAt: nowDate,
            }
          : f
      )
    );
    const target = fees.find((f) => f.id === feeId);
    if (target) {
      pushNotification(
        target.ownerId,
        'Fee Payment Recorded',
        `${target.feeType} (₹${target.amount.toLocaleString('en-IN')}) marked Paid. Receipt ${receiptNumber} ready.`,
        'fee'
      );
      appendAudit('Recorded Fee Payment', 'FeeRecord', receiptNumber);
    }
  };

  const submitComplaint = async (input: {
    category: ComplaintCategory;
    priority: ComplaintPriority;
    department: string;
    subject: string;
    description: string;
  }): Promise<Complaint> => {
    const now = new Date().toISOString();
    const complaintCode = generateComplaintCode(2026, 40 + complaints.length + 1);
    const newCmp: Complaint = {
      id: `cmp-${Date.now()}`,
      complaintCode,
      ownerId: currentUser.uid,
      studentName: currentUser.displayName,
      category: input.category,
      priority: input.priority,
      department: input.department,
      subject: input.subject.trim(),
      description: input.description.trim(),
      status: 'Open',
      escalated: false,
      comments: [],
      createdAt: now,
      updatedAt: now,
    };
    setComplaints((prev) => [newCmp, ...prev]);
    if (authMode === 'firebase' && !needsEmailVerification) {
      await persistComplaintToFirestore(newCmp);
    }
    pushNotification(
      currentUser.uid,
      'Grievance Registered',
      `Complaint ${complaintCode} assigned to ${input.department}.`,
      'complaint'
    );
    appendAudit('Registered Complaint', 'Complaint', complaintCode);
    return newCmp;
  };

  const updateComplaintStatus = (
    complaintId: string,
    status: ComplaintStatus,
    resolutionNote?: string,
    escalated?: boolean
  ) => {
    const now = new Date().toISOString();
    setComplaints((prev) =>
      prev.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              status,
              resolutionNote: resolutionNote !== undefined ? resolutionNote : c.resolutionNote,
              escalated: escalated !== undefined ? escalated : c.escalated,
              updatedAt: now,
            }
          : c
      )
    );
    const target = complaints.find((c) => c.id === complaintId);
    if (target) {
      pushNotification(
        target.ownerId,
        `Complaint ${target.complaintCode} Updated`,
        `Status changed to ${status}.`,
        'complaint'
      );
      appendAudit(`Updated Complaint -> ${status}`, 'Complaint', target.complaintCode);
    }
  };

  const addComplaintComment = (complaintId: string, message: string) => {
    const now = new Date().toISOString();
    setComplaints((prev) =>
      prev.map((c) =>
        c.id === complaintId
          ? {
              ...c,
              comments: [
                ...c.comments,
                {
                  id: `cc-${Date.now()}`,
                  authorName: currentUser.displayName,
                  authorRole: currentUser.role,
                  message: message.trim(),
                  createdAt: now,
                },
              ],
              updatedAt: now,
            }
          : c
      )
    );
  };

  const markNotificationRead = (notifId: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const publishAnnouncement = (input: { title: string; body: string; department: string }) => {
    const newAnn: Announcement = {
      id: `ann-${Date.now()}`,
      title: input.title.trim(),
      body: input.body.trim(),
      department: input.department,
      authorName: currentUser.displayName,
      authorRole: currentUser.role,
      createdAt: new Date().toISOString(),
    };
    setAnnouncements((prev) => [newAnn, ...prev]);
    appendAudit('Published Announcement', 'Announcement', newAnn.title);
  };

  const updateWorkflow = (workflowId: string, stages: string[], slaDays: number) => {
    const now = new Date().toISOString();
    setWorkflows((prev) =>
      prev.map((w) => (w.id === workflowId ? { ...w, stages, slaDays, updatedAt: now } : w))
    );
    const wf = workflows.find((w) => w.id === workflowId);
    appendAudit('Updated Approval Workflow', 'Workflow', wf?.serviceType || workflowId);
  };

  const updateUserRoleAndStatus = async (
    uid: string,
    role: UserRole,
    status: 'active' | 'inactive'
  ) => {
    if (!canAssignRole(currentUser.role, role)) {
      return;
    }
    setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, role, status } : u)));
    if (authMode === 'firebase' && !needsEmailVerification) {
      await persistUserRoleAndStatusInFirestore(uid, role, status);
    }
    appendAudit(`Updated User Role (${role}) & Status (${status})`, 'User', uid);
  };

  const addMember = async (
    input: AddMemberInput
  ): Promise<{ ok: boolean; message: string }> => {
    if (!canUserAddMembers(currentUser.role)) {
      return { ok: false, message: 'Only a Super Admin can add new members and grant access.' };
    }

    const validation = validateNewMemberInput(input);
    if (!validation.valid || !validation.normalizedEmail) {
      return { ok: false, message: validation.error || 'Invalid member details.' };
    }

    const normalizedEmail = validation.normalizedEmail;
    const enrollmentId =
      input.enrollmentId.trim() ||
      `${input.role === 'student' ? 'EDV' : 'MEM'}-${Date.now().toString().slice(-4)}`;
    const course =
      input.course.trim() ||
      (input.role === 'student' ? 'B.Tech Computer Science' : 'Institutional Staff');
    const semester = Math.max(1, Math.min(12, Math.round(input.semester || 1)));
    const grantId = emailToGrantId(normalizedEmail);
    const nowIso = new Date().toISOString();

    if (authMode === 'firebase') {
      if (needsEmailVerification) {
        return {
          ok: false,
          message:
            'Please verify your email address first (or sign in with Google) before writing member access grants to Firestore.',
        };
      }
      try {
        const res = await provisionMemberGrantInFirestore({
          displayName: input.displayName,
          email: normalizedEmail,
          role: input.role,
          department: input.department,
          enrollmentId,
          course,
          semester,
          grantedByUid: currentUser.uid,
          grantedByEmail: currentUser.email || currentPrivateInfo.email,
          initialPassword: input.initialPassword,
        });

        setMemberGrants((prev) => [
          res.grant,
          ...prev.filter((g) => g.id !== res.grant.id),
        ]);
        if (res.createdUser) {
          setUsers((prev) => [
            res.createdUser!,
            ...prev.filter((u) => u.uid !== res.createdUser!.uid),
          ]);
        }
        appendAudit(
          `Granted ${input.role} access to ${normalizedEmail}`,
          'MemberAccessGrant',
          enrollmentId
        );
        return {
          ok: true,
          message:
            res.authNotice ||
            `Access granted to ${input.displayName} (${normalizedEmail}). They will receive ${input.role} access automatically on sign-in.`,
        };
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Failed to save member grant to Firestore.',
        };
      }
    }

    // Demo sandbox mode
    const demoUid = `mem-${Date.now().toString(36)}`;
    const newUser: UserProfile = {
      uid: demoUid,
      displayName: input.displayName.trim(),
      role: input.role,
      department: input.department.trim(),
      enrollmentId,
      course,
      semester,
      admissionYear: 2026,
      status: 'active',
      email: normalizedEmail,
    };
    const newGrant: MemberAccessGrant = {
      id: grantId,
      email: normalizedEmail,
      displayName: input.displayName.trim(),
      role: input.role,
      department: input.department.trim(),
      enrollmentId,
      course,
      semester,
      status: 'active',
      grantedBy: currentUser.uid,
      grantedByEmail: currentUser.email || currentPrivateInfo.email,
      claimedUid: demoUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setUsers((prev) => [
      newUser,
      ...prev.filter((u) => normalizeMemberEmail(u.email || '') !== normalizedEmail),
    ]);
    setMemberGrants((prev) => [newGrant, ...prev.filter((g) => g.id !== grantId)]);
    appendAudit(
      `Granted ${input.role} access to ${normalizedEmail}`,
      'MemberAccessGrant',
      enrollmentId
    );
    return {
      ok: true,
      message: `Demo mode: Added ${input.displayName.trim()} (${normalizedEmail}) with ${input.role} access for this browser session only.`,
    };
  };

  const updateMemberGrant = async (
    grantId: string,
    role: UserRole,
    status: 'active' | 'inactive'
  ) => {
    if (!canUserAddMembers(currentUser.role)) return;
    const target = memberGrants.find((g) => g.id === grantId);
    setMemberGrants((prev) =>
      prev.map((g) => (g.id === grantId ? { ...g, role, status } : g))
    );
    if (target?.claimedUid) {
      setUsers((prev) =>
        prev.map((u) => (u.uid === target.claimedUid ? { ...u, role, status } : u))
      );
    }
    if (authMode === 'firebase' && !needsEmailVerification) {
      await updateMemberGrantInFirestore(grantId, role, status);
      if (target?.claimedUid) {
        await persistUserRoleAndStatusInFirestore(target.claimedUid, role, status);
      }
    }
    appendAudit(`Updated Member Grant (${role}, ${status})`, 'MemberAccessGrant', target?.email || grantId);
  };

  const revokeMemberGrant = async (grantId: string) => {
    if (!canUserAddMembers(currentUser.role)) return;
    const target = memberGrants.find((g) => g.id === grantId);
    setMemberGrants((prev) => prev.filter((g) => g.id !== grantId));
    if (authMode === 'firebase' && !needsEmailVerification) {
      await revokeMemberGrantInFirestore(grantId);
    }
    appendAudit('Revoked Member Access Grant', 'MemberAccessGrant', target?.email || grantId);
  };

  const addDepartment = (input: {
    name: string;
    code: string;
    hodName: string;
    coordinatorName: string;
  }) => {
    const newDept: Department = {
      id: `dept-${Date.now()}`,
      name: input.name.trim(),
      code: input.code.trim().toUpperCase(),
      hodName: input.hodName.trim(),
      coordinatorName: input.coordinatorName.trim(),
      studentCount: 0,
      facultyCount: 1,
      avgAttendance: 85.0,
    };
    setDepartments((prev) => [...prev, newDept]);
    appendAudit('Created Department', 'Department', newDept.code);
  };

  return (
    <EduVaultContext.Provider
      value={{
        authMode,
        authError,
        needsEmailVerification,
        isLoadingAuth,
        firebaseUser,
        currentUser,
        currentPrivateInfo,
        activeSection,
        setActiveSection,
        enterSandboxAsRole,
        switchSandboxRole,
        signInWithGoogle,
        signInWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshFirebaseAuthUser,
        logout,
        users,
        memberGrants,
        departments,
        academics,
        documents,
        requests,
        workflows,
        fees,
        complaints,
        notifications,
        announcements,
        auditLogs,
        updateProfileContact,
        updateAcademicRecord,
        uploadDocument,
        verifyDocument,
        submitServiceRequest,
        processServiceRequest,
        payFee,
        submitComplaint,
        updateComplaintStatus,
        addComplaintComment,
        markNotificationRead,
        markAllNotificationsRead,
        publishAnnouncement,
        updateWorkflow,
        updateUserRoleAndStatus,
        addMember,
        updateMemberGrant,
        revokeMemberGrant,
        addDepartment,
      }}
    >
      {children}
    </EduVaultContext.Provider>
  );
}

export function useEduVault(): EduVaultContextValue {
  const ctx = useContext(EduVaultContext);
  if (!ctx) throw new Error('useEduVault must be used within EduVaultProvider');
  return ctx;
}
