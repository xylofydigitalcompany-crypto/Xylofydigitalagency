import { FormEvent, useState } from 'react';
import {
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  GoogleAuthProvider,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import { auth, PRIMARY_ADMIN_EMAIL } from '../../firebase/config';

interface AdminLoginProps {
  currentUser: User | null;
  unauthorizedReason: 'not_admin' | 'unverified_owner' | null;
  onBackToSite: () => void;
  onGoToClientPortal: () => void;
  onRecheckAdmin: () => void;
}

export default function AdminLogin({
  currentUser,
  unauthorizedReason,
  onBackToSite,
  onGoToClientPortal,
  onRecheckAdmin,
}: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Enter both your studio email address and password.');
      return;
    }
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('api-key-not-valid')) {
        setError('Firebase Web API key is invalid or incomplete (must match the 39-character apiKey in Firebase Console → Project Settings).');
      } else if (msg.includes('invalid-credential') || msg.includes('wrong-password') || msg.includes('user-not-found')) {
        setError('Invalid studio credentials. Check your email or password.');
      } else if (msg.includes('too-many-requests')) {
        setError('Too many failed attempts. Please wait a few minutes or reset your password.');
      } else {
        setError('Unable to sign in right now. Verify your credentials and Firebase Auth setup.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, provider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('api-key-not-valid')) {
        setError('Firebase Web API key is invalid or incomplete (must match the 39-character apiKey in Firebase Console → Project Settings).');
      } else if (!msg.includes('popup-closed-by-user')) {
        setError('Google authentication could not be completed. Check authorized domains in Firebase.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid studio email address to receive a reset link.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setNotice('If this email is registered as an authorized studio account, a password reset link has been sent.');
    } catch {
      setError('Unable to send password reset email. Please verify the address and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!currentUser) return;
    setLoading(true);
    setError('');
    setNotice('');
    try {
      await sendEmailVerification(currentUser);
      setNotice(`Verification link sent to ${currentUser.email}. Verify your inbox, then click Re-check Access.`);
    } catch {
      setError('Could not send verification email right now. Try Google Sign-In or check again shortly.');
    } finally {
      setLoading(false);
    }
  };

  if (currentUser && unauthorizedReason) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-xl border border-[#E8EEE9]/15 bg-[#06120D]/95 p-8 space-y-6">
          <div className="flex items-center gap-3 text-[#00C878]">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <div>
              <p className="font-mono-tabular text-xs tracking-[0.18em]">XYLOFY CONTROL CENTER</p>
              <h1 className="font-display text-2xl font-semibold text-[#E8EEE9]">
                {unauthorizedReason === 'unverified_owner'
                  ? 'Email Verification Required'
                  : 'Unauthorized Studio Access'}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#89958E] leading-relaxed">
            {unauthorizedReason === 'unverified_owner' ? (
              <>
                Signed in as <span className="text-[#E8EEE9] font-medium">{currentUser.email}</span>. For security, owner bootstrap access requires a verified email address.
              </>
            ) : (
              <>
                The account <span className="text-[#E8EEE9] font-medium">{currentUser.email}</span> does not hold XYLOFY Admin privileges. Public accounts and client inquiries cannot access the Admin Control Center.
              </>
            )}
          </p>

          {error && (
            <div className="p-3 rounded-lg border border-red-400/40 bg-red-950/30 text-xs text-red-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="p-3 rounded-lg border border-[#00C878]/40 bg-[#061A13] text-xs text-[#E8EEE9] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#00C878] shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <div className="space-y-2.5 pt-2">
            {unauthorizedReason === 'unverified_owner' && (
              <>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleResendVerification}
                  className="w-full py-2.5 px-4 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-xs font-semibold cursor-pointer transition-colors"
                >
                  {loading ? 'Sending...' : 'Send Verification Email'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await currentUser.reload();
                    onRecheckAdmin();
                  }}
                  className="w-full py-2.5 px-4 rounded-md border border-[#00C878]/50 text-[#00C878] hover:bg-[#0B2D20]/60 text-xs font-semibold cursor-pointer transition-colors"
                >
                  I Have Verified — Re-check Access
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onGoToClientPortal}
              className="w-full py-2.5 px-4 rounded-md border border-[#E8EEE9]/15 text-[#E8EEE9] hover:border-[#00C878] text-xs font-medium cursor-pointer transition-colors"
            >
              Open Client Messaging Portal
            </button>

            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full py-2.5 px-4 rounded-md border border-red-400/30 text-red-300 hover:bg-red-950/30 text-xs font-medium cursor-pointer transition-colors"
            >
              Sign Out &amp; Switch Account
            </button>

            <button
              type="button"
              onClick={onBackToSite}
              className="w-full py-2 text-xs text-[#89958E] hover:text-[#E8EEE9] cursor-pointer transition-colors"
            >
              Return to XYLOFY Public Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-5 sm:p-8">
      <div className="w-full max-w-md space-y-6">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-2 text-xs text-[#89958E] hover:text-[#00C878] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to XYLOFY Website</span>
        </button>

        <div className="rounded-xl border border-[#E8EEE9]/14 bg-[#06120D]/95 p-7 sm:p-9 space-y-6 shadow-2xl">
          <div className="space-y-2 border-b border-[#E8EEE9]/10 pb-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-bold tracking-[0.16em] text-[#E8EEE9]">
                XYLOFY
              </span>
              <span className="font-mono-tabular text-[11px] tracking-[0.18em] text-[#00C878]">
                ADMIN PORTAL
              </span>
            </div>
            <h1 className="font-display text-2xl font-semibold text-[#E8EEE9] pt-2">
              {mode === 'login' ? 'Studio Control Center' : 'Reset Studio Password'}
            </h1>
            <p className="text-xs text-[#89958E] leading-relaxed">
              {mode === 'login'
                ? 'Private studio workspace. Authorized XYLOFY administrators only.'
                : 'Enter your authorized studio email to receive a password reset link.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-lg border border-red-400/40 bg-red-950/35 text-xs text-red-200"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-lg border border-[#00C878]/40 bg-[#061A13] text-xs text-[#E8EEE9]"
            >
              <CheckCircle2 className="w-4 h-4 text-[#00C878] shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                  Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#89958E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={PRIMARY_ADMIN_EMAIL}
                    className="w-full pl-10 pr-4 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] placeholder:text-[#89958E]/50 focus:outline-none focus:border-[#00C878]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="admin-password" className="block text-xs font-medium text-[#E8EEE9]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                      setNotice('');
                    }}
                    className="text-xs text-[#00C878] hover:text-[#E8EEE9] cursor-pointer transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#89958E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter studio password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] placeholder:text-[#89958E]/50 focus:outline-none focus:border-[#00C878]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#89958E] hover:text-[#E8EEE9] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-md bg-[#00C878] hover:bg-[#19DC8C] disabled:opacity-60 text-[#050706] text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Authenticating...</span>
                  </>
                ) : (
                  <span>Sign In to Control Center</span>
                )}
              </button>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[#E8EEE9]/10" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                  <span className="bg-[#06120D] px-3 text-[#89958E]">Or</span>
                </div>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleLogin}
                className="w-full py-2.5 px-4 rounded-md border border-[#E8EEE9]/16 bg-[#050706] hover:border-[#00C878] text-[#E8EEE9] text-xs font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Continue with Authorized Google Account</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-xs font-medium text-[#E8EEE9] mb-1.5">
                  Admin Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={PRIMARY_ADMIN_EMAIL}
                  className="w-full px-4 py-2.5 rounded-md bg-[#050706] border border-[#E8EEE9]/15 text-sm text-[#E8EEE9] placeholder:text-[#89958E]/50 focus:outline-none focus:border-[#00C878]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-sm font-semibold cursor-pointer transition-colors"
              >
                {loading ? 'Sending Reset Link...' : 'Send Password Reset Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className="w-full py-2 text-xs text-[#89958E] hover:text-[#E8EEE9] cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
