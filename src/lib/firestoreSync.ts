import {
  collection,
  deleteDoc,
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
import {
  emailToGrantId,
  isBootstrappedSuperAdminEmail,
  isStaffRole,
  normalizeMemberEmail,
} from '../domain/eduvaultEngine';
import type {
  Complaint,
  FeeRecord,
  MemberAccessGrant,
  NotificationItem,
  ServiceRequest,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  VaultDocument,
} from '../domain/types';
import {
  createSecondaryAuthUser,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';

function toIsoString(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

async function syncRoleRegistries(uid: string, role: UserRole, status: 'active' | 'inactive'): Promise<void> {
  const isStaff = isStaffRole(role) && status === 'active';
  const isAdminTier = (role === 'admin' || role === 'super_admin') && status === 'active';

  try {
    if (isStaff) {
      await setDoc(doc(db, 'staff', uid), {
        uid,
        role,
        updatedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'staff', uid)).catch(() => undefined);
    }

    if (isAdminTier) {
      await setDoc(doc(db, 'admins', uid), {
        uid,
        role,
        updatedAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(doc(db, 'admins', uid)).catch(() => undefined);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins_or_staff/${uid}`);
  }
}

export async function ensureUserInFirestore(firebaseUser: User): Promise<{
  profile: UserProfile;
  privateInfo: UserPrivateInfo;
  needsEmailVerification: boolean;
}> {
  const uid = firebaseUser.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  const normalizedEmail = firebaseUser.email ? normalizeMemberEmail(firebaseUser.email) : '';
  const isBootstrappedSuperAdmin = isBootstrappedSuperAdminEmail(normalizedEmail);
  const defaultRole: UserRole = isBootstrappedSuperAdmin ? 'super_admin' : 'student';

  // If signing in via Email/Password and email is not yet verified, avoid write calls
  // that require request.auth.token.email_verified == true and read existing profile if present.
  if (!firebaseUser.emailVerified) {
    let existingProfile: UserProfile | null = null;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) {
        const d = snap.data();
        existingProfile = {
          uid,
          displayName: String(d.displayName || firebaseUser.displayName || normalizedEmail.split('@')[0] || 'EduVault User'),
          role: isBootstrappedSuperAdmin ? 'super_admin' : ((d.role as UserRole) || defaultRole),
          department: String(d.department || (isBootstrappedSuperAdmin ? 'University Governance' : 'Computer Science & Engineering')),
          enrollmentId: String(d.enrollmentId || `EDV-${uid.slice(0, 6).toUpperCase()}`),
          course: String(d.course || (isBootstrappedSuperAdmin ? 'Platform Governance' : 'B.Tech Computer Science')),
          semester: Number(d.semester || 5),
          admissionYear: 2024,
          status: (d.status as 'active' | 'inactive') || 'active',
          email: firebaseUser.email || undefined,
          avatarUrl: firebaseUser.photoURL || undefined,
        };
      }
    } catch {
      // Ignore read error when unverified
    }

    const fallbackProfile: UserProfile = existingProfile || {
      uid,
      displayName: firebaseUser.displayName || (isBootstrappedSuperAdmin ? 'Raj Shukla (Super Admin)' : normalizedEmail.split('@')[0] || 'EduVault Member'),
      role: defaultRole,
      department: isBootstrappedSuperAdmin ? 'University Governance' : 'Computer Science & Engineering',
      enrollmentId: isBootstrappedSuperAdmin ? 'SA-001' : `EDV-${uid.slice(0, 6).toUpperCase()}`,
      course: isBootstrappedSuperAdmin ? 'Platform Governance' : 'B.Tech Computer Science',
      semester: 5,
      admissionYear: 2024,
      status: 'active',
      email: firebaseUser.email || undefined,
      avatarUrl: firebaseUser.photoURL || undefined,
    };

    return {
      profile: fallbackProfile,
      privateInfo: {
        uid,
        email: firebaseUser.email || '',
        phone: '',
        dob: '',
        gender: '',
        permanentAddress: '',
        currentAddress: '',
        guardianName: '',
        guardianContact: '',
      },
      needsEmailVerification: true,
    };
  }

  // Verified user flow: check for a Super Admin pre-authorized memberAccess grant
  let matchedGrant: (MemberAccessGrant & { id: string }) | null = null;
  if (normalizedEmail) {
    try {
      const grantQuery = query(
        collection(db, 'memberAccess'),
        where('email', '==', normalizedEmail),
        limit(1)
      );
      const grantSnap = await getDocs(grantQuery);
      if (!grantSnap.empty) {
        const gDoc = grantSnap.docs[0];
        const gd = gDoc.data();
        matchedGrant = {
          id: gDoc.id,
          email: String(gd.email),
          displayName: String(gd.displayName),
          role: gd.role as UserRole,
          department: String(gd.department),
          enrollmentId: String(gd.enrollmentId),
          course: String(gd.course || 'Institutional Access'),
          semester: Number(gd.semester || 1),
          status: (gd.status as 'active' | 'inactive') || 'active',
          grantedBy: String(gd.grantedBy || ''),
          grantedByEmail: String(gd.grantedByEmail || ''),
          claimedUid: gd.claimedUid ? String(gd.claimedUid) : undefined,
          createdAt: toIsoString(gd.createdAt),
          updatedAt: toIsoString(gd.updatedAt),
        };
      }
    } catch {
      // No grant available or inaccessible
    }
  }

  let profileData: UserProfile | null = null;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const d = snap.data();
      const shouldApplyGrant =
        matchedGrant &&
        matchedGrant.status === 'active' &&
        !isBootstrappedSuperAdmin &&
        (d.role !== matchedGrant.role || d.department !== matchedGrant.department);

      if (shouldApplyGrant && matchedGrant) {
        await updateDoc(doc(db, 'users', uid), {
          role: matchedGrant.role,
          department: matchedGrant.department,
          enrollmentId: matchedGrant.enrollmentId,
          course: matchedGrant.course,
          semester: matchedGrant.semester,
          grantId: matchedGrant.id,
          status: matchedGrant.status,
          updatedAt: serverTimestamp(),
        });
      }

      const resolvedRole: UserRole = isBootstrappedSuperAdmin
        ? 'super_admin'
        : shouldApplyGrant && matchedGrant
          ? matchedGrant.role
          : ((d.role as UserRole) || defaultRole);

      const resolvedStatus =
        shouldApplyGrant && matchedGrant
          ? matchedGrant.status
          : ((d.status as 'active' | 'inactive') || 'active');

      profileData = {
        uid,
        displayName: String(d.displayName || firebaseUser.displayName || normalizedEmail.split('@')[0] || 'EduVault User'),
        role: resolvedRole,
        department: String(
          shouldApplyGrant && matchedGrant
            ? matchedGrant.department
            : d.department || 'Computer Science & Engineering'
        ),
        enrollmentId: String(
          shouldApplyGrant && matchedGrant
            ? matchedGrant.enrollmentId
            : d.enrollmentId || `EDV-${uid.slice(0, 6).toUpperCase()}`
        ),
        course: String(
          shouldApplyGrant && matchedGrant
            ? matchedGrant.course
            : d.course || 'B.Tech Computer Science'
        ),
        semester: Number(
          shouldApplyGrant && matchedGrant ? matchedGrant.semester : d.semester || 5
        ),
        admissionYear: 2024,
        status: resolvedStatus,
        email: firebaseUser.email || undefined,
        avatarUrl: firebaseUser.photoURL || undefined,
      };
    } else {
      const activeGrant = matchedGrant && matchedGrant.status === 'active' ? matchedGrant : null;
      const roleToWrite: UserRole = isBootstrappedSuperAdmin
        ? 'super_admin'
        : activeGrant
          ? activeGrant.role
          : 'student';
      const enrollmentId =
        activeGrant?.enrollmentId ||
        (isBootstrappedSuperAdmin ? 'SA-001' : `EDV-${uid.slice(0, 6).toUpperCase()}`);
      const displayName =
        activeGrant?.displayName ||
        firebaseUser.displayName ||
        normalizedEmail.split('@')[0] ||
        'EduVault Member';
      const department =
        activeGrant?.department ||
        (isBootstrappedSuperAdmin ? 'University Governance' : 'Computer Science & Engineering');
      const course =
        activeGrant?.course ||
        (isBootstrappedSuperAdmin ? 'Platform Governance' : 'B.Tech Computer Science');
      const semester = activeGrant?.semester || 5;

      await setDoc(doc(db, 'users', uid), {
        uid,
        displayName,
        role: roleToWrite,
        department,
        enrollmentId,
        course,
        semester,
        ...(activeGrant ? { grantId: activeGrant.id } : {}),
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      profileData = {
        uid,
        displayName,
        role: roleToWrite,
        department,
        enrollmentId,
        course,
        semester,
        admissionYear: 2024,
        status: 'active',
        email: firebaseUser.email || undefined,
        avatarUrl: firebaseUser.photoURL || undefined,
      };
    }

    if (matchedGrant && matchedGrant.claimedUid !== uid) {
      await updateDoc(doc(db, 'memberAccess', matchedGrant.id), {
        claimedUid: uid,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    }

    if (profileData && isStaffRole(profileData.role)) {
      await syncRoleRegistries(uid, profileData.role, profileData.status);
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

  return { profile: profileData!, privateInfo, needsEmailVerification: false };
}

export async function fetchUserScopedCollections(
  uid: string,
  isStaff: boolean,
  isSuperAdmin: boolean
): Promise<{
  documents: VaultDocument[];
  requests: ServiceRequest[];
  fees: FeeRecord[];
  complaints: Complaint[];
  notifications: NotificationItem[];
  users: UserProfile[];
  memberGrants: MemberAccessGrant[];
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

  const [documents, requests, fees, complaints, notifications, users, memberGrants] = await Promise.all([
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
    isStaff
      ? safeList<UserProfile>('users', 'uid', (id, d) => ({
          uid: String(d.uid || id),
          displayName: String(d.displayName || 'EduVault User'),
          role: (d.role as UserRole) || 'student',
          department: String(d.department || 'Computer Science & Engineering'),
          enrollmentId: String(d.enrollmentId || `EDV-${id.slice(0, 6).toUpperCase()}`),
          course: String(d.course || 'Institutional Program'),
          semester: Number(d.semester || 1),
          admissionYear: 2024,
          status: (d.status as 'active' | 'inactive') || 'active',
        }))
      : Promise.resolve([]),
    isSuperAdmin
      ? (async (): Promise<MemberAccessGrant[]> => {
          try {
            const snap = await getDocs(query(collection(db, 'memberAccess'), limit(50)));
            return snap.docs.map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                email: String(d.email),
                displayName: String(d.displayName),
                role: d.role as UserRole,
                department: String(d.department),
                enrollmentId: String(d.enrollmentId),
                course: String(d.course || 'Institutional Access'),
                semester: Number(d.semester || 1),
                status: (d.status as 'active' | 'inactive') || 'active',
                grantedBy: String(d.grantedBy),
                grantedByEmail: String(d.grantedByEmail),
                claimedUid: d.claimedUid ? String(d.claimedUid) : undefined,
                createdAt: toIsoString(d.createdAt),
                updatedAt: toIsoString(d.updatedAt),
              };
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.LIST, 'memberAccess');
          }
        })()
      : Promise.resolve([]),
  ]);

  return { documents, requests, fees, complaints, notifications, users, memberGrants };
}

export async function provisionMemberGrantInFirestore(input: {
  displayName: string;
  email: string;
  role: UserRole;
  department: string;
  enrollmentId: string;
  course: string;
  semester: number;
  grantedByUid: string;
  grantedByEmail: string;
  initialPassword?: string;
}): Promise<{
  grant: MemberAccessGrant;
  createdUser?: UserProfile;
  authNotice?: string;
}> {
  const normalizedEmail = normalizeMemberEmail(input.email);
  const grantId = emailToGrantId(normalizedEmail);
  const nowIso = new Date().toISOString();

  let createdUid: string | undefined;
  let authNotice: string | undefined;

  if (input.initialPassword && input.initialPassword.trim().length >= 6) {
    const authRes = await createSecondaryAuthUser(
      normalizedEmail,
      input.initialPassword.trim(),
      input.displayName.trim()
    );
    if (authRes.status === 'created' && authRes.uid) {
      createdUid = authRes.uid;
      authNotice = 'Email/password account created (verification link sent) and role access saved.';
    } else if (authRes.message) {
      authNotice = authRes.message;
    }
  }

  try {
    await setDoc(doc(db, 'memberAccess', grantId), {
      email: normalizedEmail,
      displayName: input.displayName.trim(),
      role: input.role,
      department: input.department.trim(),
      enrollmentId: input.enrollmentId.trim(),
      course: input.course.trim() || 'Institutional Access',
      semester: Math.max(1, Math.min(12, Math.round(input.semester || 1))),
      status: 'active',
      grantedBy: input.grantedByUid,
      grantedByEmail: normalizeMemberEmail(input.grantedByEmail),
      ...(createdUid ? { claimedUid: createdUid } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `memberAccess/${grantId}`);
  }

  let createdUser: UserProfile | undefined;
  if (createdUid) {
    try {
      await setDoc(doc(db, 'users', createdUid), {
        uid: createdUid,
        displayName: input.displayName.trim(),
        role: input.role,
        department: input.department.trim(),
        enrollmentId: input.enrollmentId.trim(),
        course: input.course.trim() || 'Institutional Access',
        semester: Math.max(1, Math.min(12, Math.round(input.semester || 1))),
        grantId,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', createdUid, 'private', 'info'), {
        uid: createdUid,
        email: normalizedEmail,
        updatedAt: serverTimestamp(),
      });
      await syncRoleRegistries(createdUid, input.role, 'active');

      createdUser = {
        uid: createdUid,
        displayName: input.displayName.trim(),
        role: input.role,
        department: input.department.trim(),
        enrollmentId: input.enrollmentId.trim(),
        course: input.course.trim() || 'Institutional Access',
        semester: Math.max(1, Math.min(12, Math.round(input.semester || 1))),
        admissionYear: 2026,
        status: 'active',
        email: normalizedEmail,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${createdUid}`);
    }
  }

  return {
    grant: {
      id: grantId,
      email: normalizedEmail,
      displayName: input.displayName.trim(),
      role: input.role,
      department: input.department.trim(),
      enrollmentId: input.enrollmentId.trim(),
      course: input.course.trim() || 'Institutional Access',
      semester: Math.max(1, Math.min(12, Math.round(input.semester || 1))),
      status: 'active',
      grantedBy: input.grantedByUid,
      grantedByEmail: normalizeMemberEmail(input.grantedByEmail),
      claimedUid: createdUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    createdUser,
    authNotice,
  };
}

export async function updateMemberGrantInFirestore(
  grantId: string,
  role: UserRole,
  status: 'active' | 'inactive'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'memberAccess', grantId), {
      role,
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `memberAccess/${grantId}`);
  }
}

export async function revokeMemberGrantInFirestore(grantId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'memberAccess', grantId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `memberAccess/${grantId}`);
  }
}

export async function persistUserRoleAndStatusInFirestore(
  uid: string,
  role: UserRole,
  status: 'active' | 'inactive'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      role,
      status,
      updatedAt: serverTimestamp(),
    });
    await syncRoleRegistries(uid, role, status);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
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
