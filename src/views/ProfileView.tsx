import { useEffect, useState } from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import { useEduVault } from '../context/EduVaultContext';
import { ROLE_LABELS } from '../domain/eduvaultEngine';

export function ProfileView() {
  const { authMode, currentUser, currentPrivateInfo, updateProfileContact, documents } =
    useEduVault();

  const [phone, setPhone] = useState(currentPrivateInfo.phone);
  const [currentAddress, setCurrentAddress] = useState(currentPrivateInfo.currentAddress);
  const [guardianName, setGuardianName] = useState(currentPrivateInfo.guardianName);
  const [guardianContact, setGuardianContact] = useState(currentPrivateInfo.guardianContact);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPhone(currentPrivateInfo.phone);
    setCurrentAddress(currentPrivateInfo.currentAddress);
    setGuardianName(currentPrivateInfo.guardianName);
    setGuardianContact(currentPrivateInfo.guardianContact);
  }, [currentUser.uid, currentPrivateInfo]);

  const activeEmail = currentUser.email || currentPrivateInfo.email;
  const verifiedDocs = documents.filter(
    (d) => d.ownerId === currentUser.uid && d.status === 'Verified'
  ).length;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfileContact({
        phone,
        currentAddress,
        guardianName,
        guardianContact,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          {currentUser.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.displayName}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-lg bg-[#0F1E36] text-white flex items-center justify-center text-lg font-bold shrink-0">
              {currentUser.displayName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </div>
          )}
          <div>
            <h2 className="text-xl font-bold text-[#0F1E36]">{currentUser.displayName}</h2>
            <p className="text-sm text-slate-600">
              {ROLE_LABELS[currentUser.role]} · {currentUser.department}
            </p>
            <p className="text-xs text-slate-600 mt-1">
              Account Email: <span className="font-medium text-[#0F1E36]">{activeEmail}</span> ·{' '}
              <span>{authMode === 'firebase' ? 'Google Sign-In (Saved to Firestore)' : 'Demo Data (Session Only)'}</span>
            </p>
            <p className="text-xs text-slate-600 font-mono mt-0.5">
              ID: {currentUser.enrollmentId} · {currentUser.course} · Semester {currentUser.semester}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2 shrink-0">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>{verifiedDocs} Verified Vault Records</span>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h3 className="text-base font-bold text-[#0F1E36]">Institutional Identity</h3>
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-600">Enrollment ID</dt>
              <dd className="font-mono font-medium text-[#0F1E36]">{currentUser.enrollmentId}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-600">Account Email</dt>
              <dd className="text-[#0F1E36] truncate">{activeEmail}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Admission Year</dt>
              <dd className="font-mono text-[#0F1E36]">{currentUser.admissionYear}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Date of Birth</dt>
              <dd className="font-mono text-[#0F1E36]">{currentPrivateInfo.dob}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Permanent Address</dt>
              <dd className="text-right text-[#0F1E36]">{currentPrivateInfo.permanentAddress}</dd>
            </div>
          </dl>
        </div>

        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#0F1E36]">
                Update Permitted Contact & Guardian Details
              </h3>
              <p className="text-xs text-slate-500">
                Core enrollment and academic fields are governed by the Registrar.
              </p>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Saved
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-phone" className="block text-xs font-medium text-slate-700 mb-1">
                Mobile Number
              </label>
              <input
                id="profile-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label htmlFor="guardian-name" className="block text-xs font-medium text-slate-700 mb-1">
                Guardian Name
              </label>
              <input
                id="guardian-name"
                type="text"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label htmlFor="guardian-contact" className="block text-xs font-medium text-slate-700 mb-1">
                Guardian Contact
              </label>
              <input
                id="guardian-contact"
                type="text"
                value={guardianContact}
                onChange={(e) => setGuardianContact(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
              />
            </div>
            <div>
              <label htmlFor="current-address" className="block text-xs font-medium text-slate-700 mb-1">
                Current / Hostel Address
              </label>
              <input
                id="current-address"
                type="text"
                value={currentAddress}
                onChange={(e) => setCurrentAddress(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0D9488]"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-[#0D9488] text-white rounded-md hover:bg-[#0F766E] transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Contact Updates'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
