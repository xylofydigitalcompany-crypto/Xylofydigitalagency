import { useEffect, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import { CheckCircle2, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { auth, PRIMARY_ADMIN_EMAIL } from '../../firebase/config';
import { listAdmins } from '../../firebase/services';
import { AdminProfile } from '../../firebase/types';

interface AdminAccountSettingsProps {
  adminProfile: AdminProfile;
  onLogout: () => void;
}

export default function AdminAccountSettings({
  adminProfile,
  onLogout,
}: AdminAccountSettingsProps) {
  const [admins, setAdmins] = useState<AdminProfile[]>([]);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    listAdmins()
      .then(setAdmins)
      .catch(() => {
        setAdmins([adminProfile]);
      });
  }, [adminProfile]);

  const handlePasswordReset = async () => {
    if (!adminProfile.email) return;
    await sendPasswordResetEmail(auth, adminProfile.email);
    setResetSent(true);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#E8EEE9]">
          Admin Account &amp; Security
        </h2>
        <p className="text-xs text-[#89958E] mt-1">
          Role-based access control verified via Firebase Authentication and Firestore Security Rules.
        </p>
      </div>

      <div className="rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/85 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8EEE9]/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#00C878]/15 border border-[#00C878]/40 flex items-center justify-center text-[#00C878]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-semibold text-[#E8EEE9]">
                {adminProfile.displayName}
              </h3>
              <p className="text-xs text-[#89958E]">{adminProfile.email}</p>
            </div>
          </div>
          <span className="font-mono-tabular text-xs uppercase tracking-wider text-[#00C878]">
            Role: {adminProfile.role}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="text-[#89958E]">Firebase UID</p>
            <p className="font-mono-tabular text-[#E8EEE9] mt-1 break-all">{adminProfile.uid}</p>
          </div>
          <div>
            <p className="text-[#89958E]">Bootstrap Owner Email</p>
            <p className="text-[#E8EEE9] mt-1">{PRIMARY_ADMIN_EMAIL}</p>
          </div>
        </div>

        {resetSent && (
          <div className="p-3 rounded-lg border border-[#00C878]/40 bg-[#061A13] text-xs text-[#E8EEE9] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#00C878]" />
            <span>Password reset instructions sent to {adminProfile.email}.</span>
          </div>
        )}

        <div className="pt-3 border-t border-[#E8EEE9]/10 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePasswordReset}
            className="px-4 py-2 rounded-md border border-[#E8EEE9]/15 hover:border-[#00C878] text-xs text-[#E8EEE9] inline-flex items-center gap-2 cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-[#00C878]" />
            <span>Send Password Reset Email</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="px-4 py-2 rounded-md border border-red-400/35 text-red-300 hover:bg-red-950/35 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Authorized Admin Directory */}
      <div className="rounded-xl border border-[#E8EEE9]/12 bg-[#06120D]/80 p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-[#E8EEE9]">
            Authorized Studio Administrators ({admins.length})
          </h3>
          <p className="text-xs text-[#89958E] mt-0.5">
            Public registration is disabled. Additional studio admins must be added directly via Firestore <code className="text-[#00C878]">admins/&#123;uid&#125;</code> or Firebase custom claims.
          </p>
        </div>

        <div className="divide-y divide-[#E8EEE9]/10 border-y border-[#E8EEE9]/10">
          {admins.map((adm) => (
            <div key={adm.uid} className="py-3 flex items-center justify-between gap-4 text-xs">
              <div>
                <p className="font-medium text-[#E8EEE9]">{adm.displayName}</p>
                <p className="text-[#89958E]">{adm.email}</p>
              </div>
              <span className="font-mono-tabular text-[#00C878] uppercase">{adm.role}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
