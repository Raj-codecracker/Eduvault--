import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  Complaint,
  FeeRecord,
  NotificationItem,
  ServiceRequest,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  VaultDocument,
} from '../domain/types';

function toIsoString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export async function ensureUserInFirestore(firebaseUser: User): Promise<{
  profile: UserProfile;
  privateInfo: UserPrivateInfo;
}> {
  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  const isBootstrappedSuperAdmin = firebaseUser.email === 'rajshukla119100@gmail.com';
  const defaultRole: UserRole = isBootstrappedSuperAdmin ? 'super_admin' : 'student';

  let profileData: UserProfile | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const d = snap.data();
      profileData = {
        uid,
        displayName: String(d.displayName || firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'EduVault User'),
        role: isBootstrappedSuperAdmin ? 'super_admin' : ((d.role as UserRole) || defaultRole),
        department: String(d.department || 'Computer Science & Engineering'),
        enrollmentId: String(d.enrollmentId || `EDV-${uid.slice(0, 6).toUpperCase()}`),
        course: String(d.course || 'B.Tech Computer Science'),
        semester: Number(d.semester || 5),
        admissionYear: 2024,
        status: (d.status as 'active' | 'inactive') || 'active',
        email: firebaseUser.email || undefined,
        avatarUrl: firebaseUser.photoURL || undefined,
      };
    } else {
      const enrollmentId = `EDV-${uid.slice(0, 6).toUpperCase()}`;
      const displayName = firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'EduVault Member';
      await setDoc(doc(db, 'users', uid), {
        uid,
        displayName,
        role: defaultRole,
        department: isBootstrappedSuperAdmin ? 'University Governance' : 'Computer Science & Engineering',
        enrollmentId,
        course: isBootstrappedSuperAdmin ? 'Platform Governance' : 'B.Tech Computer Science',
        semester: 5,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      profileData = {
        uid,
        displayName,
        role: defaultRole,
        department: isBootstrappedSuperAdmin ? 'University Governance' : 'Computer Science & Engineering',
        enrollmentId,
        course: isBootstrappedSuperAdmin ? 'Platform Governance' : 'B.Tech Computer Science',
        semester: 5,
        admissionYear: 2024,
        status: 'active',
        email: firebaseUser.email || undefined,
        avatarUrl: firebaseUser.photoURL || undefined,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  let privateInfo: UserPrivateInfo = {
    uid,
    email: firebaseUser.email || '',
    phone: '',
    dob: '',
    gender: '',
    permanentAddress: '',
    currentAddress: '',
    guardianName: '',
    guardianContact: '',
  };

  try {
    const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (privSnap.exists()) {
      const d = privSnap.data();
      privateInfo = {
        uid,
        email: firebaseUser.email || String(d.email || ''),
        phone: String(d.phone || ''),
        dob: String(d.dob || ''),
        gender: String(d.gender || ''),
        permanentAddress: String(d.permanentAddress || ''),
        currentAddress: String(d.currentAddress || ''),
        guardianName: String(d.guardianName || ''),
        guardianContact: String(d.guardianContact || ''),
      };
    } else {
      await setDoc(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: firebaseUser.email || 'member@university.edu',
        phone: '+91 90000 00000',
        dob: '2005-01-15',
        gender: 'Not specified',
        permanentAddress: 'Campus Residence',
        currentAddress: 'Campus Residence',
        guardianName: 'Guardian On Record',
        guardianContact: '+91 90000 00001',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  return { profile: profileData!, privateInfo };
}

export async function fetchUserScopedCollections(uid: string, isStaff: boolean): Promise<{
  documents: VaultDocument[];
  requests: ServiceRequest[];
  fees: FeeRecord[];
  complaints: Complaint[];
  notifications: NotificationItem[];
}> {
  const safeList = async <T>(
    colName: string,
    ownerField: string,
    mapper: (id: string, d: Record<string, unknown>) => T
  ): Promise<T[]> => {
    try {
      const colRef = collection(db, colName);
      const q = isStaff
        ? query(colRef, limit(50))
        : query(colRef, where(ownerField, '==', uid), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((docSnap) => mapper(docSnap.id, docSnap.data()));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  };

  const [documents, requests, fees, complaints, notifications] = await Promise.all([
    safeList<VaultDocument>('documents', 'ownerId', (id, d) => ({
      id,
      ownerId: String(d.ownerId),
      studentName: String(d.studentName),
      enrollmentId: String(d.enrollmentId),
      title: String(d.title),
      category: d.category as VaultDocument['category'],
      fileName: String(d.fileName),
      fileSizeLabel: String(d.fileSizeLabel),
      mimeType: String(d.mimeType),
      status: d.status as VaultDocument['status'],
      verifiedBy: d.verifiedBy ? String(d.verifiedBy) : undefined,
      rejectionReason: d.rejectionReason ? String(d.rejectionReason) : undefined,
      aiSummary: d.aiSummary ? String(d.aiSummary) : undefined,
      uploadedAt: toIsoString(d.uploadedAt),
      updatedAt: toIsoString(d.updatedAt),
    })),
    safeList<ServiceRequest>('serviceRequests', 'ownerId', (id, d) => ({
      id,
      requestCode: String(d.requestCode),
      ownerId: String(d.ownerId),
      studentName: String(d.studentName),
      enrollmentId: String(d.enrollmentId),
      department: String(d.department),
      serviceType: String(d.serviceType),
      purpose: String(d.purpose),
      academicYear: String(d.academicYear),
      notes: d.notes ? String(d.notes) : undefined,
      status: d.status as ServiceRequest['status'],
      currentStageIndex: Number(d.currentStageIndex || 0),
      assignedRole: String(d.assignedRole),
      rejectionReason: d.rejectionReason ? String(d.rejectionReason) : undefined,
      certificateIssued: Boolean(d.certificateIssued),
      createdAt: toIsoString(d.createdAt),
      updatedAt: toIsoString(d.updatedAt),
      history: [],
    })),
    safeList<FeeRecord>('fees', 'ownerId', (id, d) => ({
      id,
      ownerId: String(d.ownerId),
      studentName: String(d.studentName || 'Student'),
      enrollmentId: String(d.enrollmentId),
      feeType: String(d.feeType),
      semester: Number(d.semester),
      amount: Number(d.amount),
      dueDate: String(d.dueDate),
      status: d.status as FeeRecord['status'],
      receiptNumber: d.receiptNumber ? String(d.receiptNumber) : undefined,
      paidAt: d.paidAt ? String(d.paidAt) : undefined,
    })),
    safeList<Complaint>('complaints', 'ownerId', (id, d) => ({
      id,
      complaintCode: String(d.complaintCode),
      ownerId: String(d.ownerId),
      studentName: String(d.studentName),
      category: d.category as Complaint['category'],
      priority: d.priority as Complaint['priority'],
      department: String(d.department),
      subject: String(d.subject),
      description: String(d.description),
      status: d.status as Complaint['status'],
      resolutionNote: d.resolutionNote ? String(d.resolutionNote) : undefined,
      escalated: Boolean(d.escalated),
      comments: [],
      createdAt: toIsoString(d.createdAt),
      updatedAt: toIsoString(d.updatedAt),
    })),
    safeList<NotificationItem>('notifications', 'recipientId', (id, d) => ({
      id,
      recipientId: String(d.recipientId),
      title: String(d.title),
      message: String(d.message),
      category: d.category as NotificationItem['category'],
      read: Boolean(d.read),
      createdAt: toIsoString(d.createdAt),
    })),
  ]);

  return { documents, requests, fees, complaints, notifications };
}

export async function persistDocumentToFirestore(docItem: VaultDocument): Promise<void> {
  try {
    await setDoc(doc(db, 'documents', docItem.id), {
      ownerId: docItem.ownerId,
      studentName: docItem.studentName,
      enrollmentId: docItem.enrollmentId,
      title: docItem.title,
      category: docItem.category,
      fileName: docItem.fileName,
      fileSizeLabel: docItem.fileSizeLabel,
      mimeType: docItem.mimeType,
      status: 'Pending Verification',
      ...(docItem.aiSummary ? { aiSummary: docItem.aiSummary } : {}),
      uploadedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `documents/${docItem.id}`);
  }
}

export async function persistServiceRequestToFirestore(reqItem: ServiceRequest): Promise<void> {
  try {
    await setDoc(doc(db, 'serviceRequests', reqItem.id), {
      requestCode: reqItem.requestCode,
      ownerId: reqItem.ownerId,
      studentName: reqItem.studentName,
      enrollmentId: reqItem.enrollmentId,
      department: reqItem.department,
      serviceType: reqItem.serviceType,
      purpose: reqItem.purpose,
      academicYear: reqItem.academicYear,
      ...(reqItem.notes ? { notes: reqItem.notes } : {}),
      status: 'Submitted',
      currentStageIndex: 0,
      assignedRole: reqItem.assignedRole,
      certificateIssued: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `serviceRequests/${reqItem.id}`);
  }
}

export async function updateServiceRequestInFirestore(reqItem: ServiceRequest): Promise<void> {
  try {
    await updateDoc(doc(db, 'serviceRequests', reqItem.id), {
      status: reqItem.status,
      currentStageIndex: reqItem.currentStageIndex,
      assignedRole: reqItem.assignedRole,
      certificateIssued: reqItem.certificateIssued,
      ...(reqItem.rejectionReason ? { rejectionReason: reqItem.rejectionReason } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `serviceRequests/${reqItem.id}`);
  }
}

export async function persistComplaintToFirestore(cmp: Complaint): Promise<void> {
  try {
    await setDoc(doc(db, 'complaints', cmp.id), {
      complaintCode: cmp.complaintCode,
      ownerId: cmp.ownerId,
      studentName: cmp.studentName,
      category: cmp.category,
      priority: cmp.priority,
      department: cmp.department,
      subject: cmp.subject,
      description: cmp.description,
      status: 'Open',
      escalated: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `complaints/${cmp.id}`);
  }
}

export async function updatePrivateProfileInFirestore(uid: string, priv: UserPrivateInfo): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
      phone: priv.phone,
      dob: priv.dob,
      gender: priv.gender,
      permanentAddress: priv.permanentAddress,
      currentAddress: priv.currentAddress,
      guardianName: priv.guardianName,
      guardianContact: priv.guardianContact,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/info`);
  }
}
