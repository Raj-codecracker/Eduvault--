import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceWorkflowRequest,
  calculateAcademicSummary,
  calculateAttendancePercentage,
  canAssignRole,
  canUserAccessRecord,
  canUserAddMembers,
  emailToGrantId,
  generateComplaintCode,
  generateRequestCode,
  getExpectedCompletionDate,
  getRequestProgressSummary,
  isBootstrappedSuperAdminEmail,
  isTerminalRequestStatus,
  marksToGrade,
  normalizeMemberEmail,
  searchEduVaultRecords,
  validateDocumentUploadFile,
  validateNewMemberInput,
} from './eduvaultEngine';
import {
  SEED_ACADEMICS,
  SEED_ANNOUNCEMENTS,
  SEED_COMPLAINTS,
  SEED_DOCUMENTS,
  SEED_REQUESTS,
  SEED_USERS,
  SEED_WORKFLOWS,
  STUDENT_UID,
} from './seedData';

test('attendance percentage calculates accurately and guards zero total', () => {
  assert.equal(calculateAttendancePercentage(38, 42), 90.5);
  assert.equal(calculateAttendancePercentage(0, 0), 0);
  assert.equal(calculateAttendancePercentage(50, 40), 100);
});

test('marksToGrade maps numeric averages to institutional grades', () => {
  assert.equal(marksToGrade(92, 90), 'A+');
  assert.equal(marksToGrade(76, 78), 'B+');
  assert.equal(marksToGrade(35, 30), 'F');
});

test('calculateAcademicSummary computes overall attendance, credits, GPA, and low-attendance alerts', () => {
  const studentRecords = SEED_ACADEMICS.filter((a) => a.ownerId === STUDENT_UID);
  const summary = calculateAcademicSummary(studentRecords);
  assert.equal(summary.totalCredits, 18);
  assert.ok(summary.overallAttendance > 80 && summary.overallAttendance < 85);
  assert.ok(summary.gpa > 9);
  assert.equal(summary.lowAttendanceSubjects.length, 1);
  assert.equal(summary.lowAttendanceSubjects[0].subjectCode, 'CS504');
});

test('request and complaint code generators follow EDV/GRV format', () => {
  assert.equal(generateRequestCode(2026, 127), 'EDV-2026-000127');
  assert.equal(generateComplaintCode(2026, 42), 'GRV-2026-0042');
});

test('workflow engine enforces multi-stage approval and terminal locking', () => {
  const workflow = SEED_WORKFLOWS.find((w) => w.serviceType === 'Bonafide Certificate');
  const pendingReq = {
    ...SEED_REQUESTS[1],
    id: 'req-test',
    serviceType: 'Bonafide Certificate',
    status: 'Submitted' as const,
    currentStageIndex: 0,
    assignedRole: 'Dept. Coordinator',
    certificateIssued: false,
    history: [],
  };

  // Student cannot approve their own request
  assert.throws(() => {
    advanceWorkflowRequest(pendingReq, workflow, 'advance', 'Aarav', 'student', '', '2026-12-05T10:00:00Z');
  });

  // Coordinator advances stage 0 -> 1
  const stage1 = advanceWorkflowRequest(
    pendingReq,
    workflow,
    'advance',
    'Dr. Kavita Iyer',
    'coordinator',
    'Verified enrollment',
    '2026-12-05T10:05:00Z'
  );
  assert.equal(stage1.status, 'Under Review');
  assert.equal(stage1.currentStageIndex, 1);
  assert.equal(stage1.assignedRole, 'Head of Department');

  // HOD grants final approval -> Completed & certificate issued
  const completed = advanceWorkflowRequest(
    stage1,
    workflow,
    'approve',
    'Dr. Eleanor Reid',
    'hod',
    'Final approval',
    '2026-12-05T10:10:00Z'
  );
  assert.equal(completed.status, 'Completed');
  assert.equal(completed.certificateIssued, true);

  // Terminal state lock prevents further mutations
  assert.throws(() => {
    advanceWorkflowRequest(
      completed,
      workflow,
      'reject',
      'Dr. Eleanor Reid',
      'hod',
      'Late change',
      '2026-12-05T10:15:00Z'
    );
  });
});

test('RBAC and search strictly isolate student records from peers', () => {
  assert.equal(canUserAccessRecord('student', STUDENT_UID, 'stu-meera-002'), false);
  assert.equal(canUserAccessRecord('coordinator', 'coord-iyer-201', 'stu-meera-002'), true);

  const studentSearch = searchEduVaultRecords(
    'Meera',
    {
      requests: SEED_REQUESTS,
      documents: SEED_DOCUMENTS,
      academics: SEED_ACADEMICS,
      complaints: SEED_COMPLAINTS,
      announcements: SEED_ANNOUNCEMENTS,
      users: SEED_USERS,
    },
    'student',
    STUDENT_UID
  );
  assert.equal(studentSearch.requests.length, 0);
  assert.equal(studentSearch.documents.length, 0);
  assert.equal(studentSearch.users.length, 0);

  const staffSearch = searchEduVaultRecords(
    'Meera',
    {
      requests: SEED_REQUESTS,
      documents: SEED_DOCUMENTS,
      academics: SEED_ACADEMICS,
      complaints: SEED_COMPLAINTS,
      announcements: SEED_ANNOUNCEMENTS,
      users: SEED_USERS,
    },
    'coordinator',
    'coord-iyer-201'
  );
  assert.equal(staffSearch.requests.length, 1);
  assert.equal(staffSearch.documents.length, 1);
  assert.equal(staffSearch.users.length, 1);
});

test('timeline helpers compute expected SLA dates and terminal consistency', () => {
  assert.equal(isTerminalRequestStatus('Approved'), true);
  assert.equal(isTerminalRequestStatus('Completed'), true);
  assert.equal(isTerminalRequestStatus('Under Review'), false);
  assert.equal(getExpectedCompletionDate('2026-12-01T10:00:00Z', 3), '2026-12-04');

  const leaveReq = SEED_REQUESTS[1];
  const leaveWf = SEED_WORKFLOWS.find((w) => w.serviceType === leaveReq.serviceType);
  const progress = getRequestProgressSummary(leaveReq, leaveWf);
  assert.equal(progress.stepNumber, 1);
  assert.equal(progress.totalSteps, 2);
  assert.equal(progress.nextApprover, 'Faculty Advisor');
  assert.equal(progress.expectedDate, '2026-12-04');
});

test('validateDocumentUploadFile enforces allowed file types and 10 MB size cap', () => {
  assert.equal(validateDocumentUploadFile('marksheet.pdf', 512 * 1024).valid, true);
  assert.equal(validateDocumentUploadFile('id_card.jpg', 2 * 1024 * 1024).valid, true);
  assert.equal(validateDocumentUploadFile('archive.zip', 1024).valid, false);
  assert.equal(validateDocumentUploadFile('huge.pdf', 12 * 1024 * 1024).valid, false);
});

test('Super Admin member access helpers enforce strict role permissions and deterministic grant IDs', () => {
  assert.equal(canUserAddMembers('super_admin'), true);
  assert.equal(canUserAddMembers('admin'), false);
  assert.equal(canUserAddMembers('hod'), false);
  assert.equal(canUserAddMembers('student'), false);

  assert.equal(canAssignRole('super_admin', 'super_admin'), true);
  assert.equal(canAssignRole('admin', 'super_admin'), false);
  assert.equal(canAssignRole('admin', 'faculty'), true);
  assert.equal(canAssignRole('hod', 'faculty'), false);

  assert.equal(isBootstrappedSuperAdminEmail('Rajshukla119100@gmail.com'), true);
  assert.equal(isBootstrappedSuperAdminEmail('  rajshukla119100@gmail.com '), true);
  assert.equal(isBootstrappedSuperAdminEmail('someone@gmail.com'), false);

  assert.equal(normalizeMemberEmail('  Priya.Nair@University.EDU '), 'priya.nair@university.edu');
  const grantA = emailToGrantId('Priya.Nair@University.edu');
  const grantB = emailToGrantId('priya.nair@university.edu');
  assert.equal(grantA, grantB);
  assert.match(grantA, /^[a-zA-Z0-9_\-]+$/);
  assert.ok(grantA.length <= 128);

  const valid = validateNewMemberInput({
    displayName: 'Dr. Priya Nair',
    email: 'Priya.Nair@University.edu',
    role: 'faculty',
    department: 'Computer Science & Engineering',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.normalizedEmail, 'priya.nair@university.edu');

  const badEmail = validateNewMemberInput({
    displayName: 'Dr. Priya Nair',
    email: 'not-an-email',
    role: 'faculty',
    department: 'CSE',
  });
  assert.equal(badEmail.valid, false);

  const shortPass = validateNewMemberInput({
    displayName: 'Dr. Priya Nair',
    email: 'priya@university.edu',
    role: 'faculty',
    department: 'CSE',
    initialPassword: '123',
  });
  assert.equal(shortPass.valid, false);
});

