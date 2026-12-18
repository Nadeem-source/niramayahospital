import { AlertCircle, ArrowRight, Lock, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { PageMeta } from '../components/PageMeta';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../hooks/useRouter';
import { api, type SetupStatusResponse } from '../services/api';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLASS, LABEL_CLASS } from '../styles/theme';
import type { UserRole } from '../types/hospital';

export function PortalAuthPage() {
  const { user, setSession, login, logout } = useAuth();
  const { route, navigate } = useRouter();

  const initialRole = (['patient', 'doctor', 'admin'].includes(route.params.role)
    ? route.params.role
    : 'patient') as UserRole;

  const [role, setRole] = useState<UserRole>(initialRole);
  const [patientMode, setPatientMode] = useState<'login' | 'register'>(
    route.params.mode === 'register' ? 'register' : 'login',
  );
  const [setupStatus, setSetupStatus] = useState<SetupStatusResponse | null>(null);
  const [loadingSetup, setLoadingSetup] = useState(true);

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Admin claim fields
  const [adminName, setAdminName] = useState('Hospital Administrator');
  const [adminEmail, setAdminEmail] = useState('admin@niramayahospital.example');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasswordConfirm, setAdminPasswordConfirm] = useState('');

  // Patient registration fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAge, setRegAge] = useState('');
  const [regGender, setRegGender] = useState('Male');
  const [regBloodGroup, setRegBloodGroup] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConsent, setRegConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSetupStatus()
      .then(setSetupStatus)
      .catch(() => undefined)
      .finally(() => setLoadingSetup(false));
  }, []);

  useEffect(() => {
    if (['patient', 'doctor', 'admin'].includes(route.params.role)) {
      setRole(route.params.role as UserRole);
    }
    if (route.params.mode === 'register') setPatientMode('register');
  }, [route.params.role, route.params.mode]);

  const redirectToDashboard = (targetRole: UserRole) => {
    if (targetRole === 'admin') navigate('/portal/admin');
    else if (targetRole === 'doctor') navigate('/portal/doctor');
    else navigate('/portal/patient');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const signedIn = await login(role, email.trim(), password);
      redirectToDashboard(signedIn.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (adminPassword.length < 8) {
      setError('Administrator password must be at least 8 characters long.');
      return;
    }
    if (adminPassword !== adminPasswordConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.claimAdmin({
        fullName: adminName.trim() || 'Hospital Administrator',
        email: adminEmail.trim(),
        password: adminPassword,
      });
      setSession(res.token, res.user);
      navigate('/portal/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete administrator setup.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (regPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!regConsent) {
      setError('Please accept the privacy policy and data consent.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.registerPatient({
        fullName: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        age: Number(regAge),
        gender: regGender,
        bloodGroup: regBloodGroup,
        password: regPassword,
        consentAccepted: regConsent,
      });
      setSession(res.token, res.user);
      navigate('/portal/patient');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create patient account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-surface-50 py-14 lg:py-20">
      <PageMeta
        title="Hospital Portals — Sign In"
        description="Secure role-based access to the Patient Portal, Doctor Dashboard, and Hospital Admin Dashboard."
      />

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          {/* Left editorial intro */}
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-clinical-700">Secure Access</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">
              Niramaya Health Portals
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ink-600">
              Separate, role-verified workspaces for patients, physicians, and hospital administrators. Session tokens are stored strictly in browser memory and passwords are protected with salted scrypt hashing on the server.
            </p>

            {user && (
              <div className="mt-6 rounded-xl border border-sage-200 bg-sage-50 p-4 text-sm">
                <p className="font-medium text-sage-800">
                  Signed in as {user.fullName} ({user.role})
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => redirectToDashboard(user.role)}
                    className={BTN_PRIMARY}
                  >
                    Open Dashboard
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className={BTN_SECONDARY}
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            )}

            <dl className="mt-8 space-y-4 border-t border-line-200 pt-6 text-sm">
              <div>
                <dt className="font-semibold text-ink-900">Patient Portal</dt>
                <dd className="mt-0.5 text-xs leading-relaxed text-ink-600">
                  Register directly to manage your profile, track upcoming visits, cancel appointments, and view reports and prescriptions entered by your doctor.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink-900">Doctor Dashboard</dt>
                <dd className="mt-0.5 text-xs leading-relaxed text-ink-600">
                  Authorized physicians view only assigned appointments, add consultation notes, record reports and prescriptions, and update OPD availability.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-ink-900">Admin Dashboard</dt>
                <dd className="mt-0.5 text-xs leading-relaxed text-ink-600">
                  Manage doctors (including activating doctor portal passwords), departments, appointments, enquiries, AI operational summaries, and CSV exports.
                </dd>
              </div>
            </dl>
          </div>

          {/* Right auth card */}
          <div className="rounded-2xl border border-line-200 bg-white p-6 sm:p-8 lg:col-span-7">
            {/* Role tabs */}
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-100 p-1">
              {(['patient', 'doctor', 'admin'] as UserRole[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setRole(tab);
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-sm font-medium capitalize transition-colors ${
                    role === tab ? 'bg-white text-ink-900 shadow-xs' : 'text-ink-600 hover:text-ink-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {error && (
              <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* PATIENT TAB */}
            {role === 'patient' && (
              <div className="mt-6">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-xl font-bold text-ink-900">
                    {patientMode === 'login' ? 'Patient Sign In' : 'Create Patient Account'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setPatientMode((m) => (m === 'login' ? 'register' : 'login'));
                      setError(null);
                    }}
                    className="text-xs font-medium text-clinical-700 hover:underline whitespace-nowrap"
                  >
                    {patientMode === 'login' ? 'New patient? Register' : 'Already registered? Sign in'}
                  </button>
                </div>

                {patientMode === 'login' ? (
                  <form onSubmit={handleLogin} className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="pat-login-email" className={LABEL_CLASS}>Email Address</label>
                      <input id="pat-login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="pat-login-pw" className={LABEL_CLASS}>Password</label>
                      <input id="pat-login-pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT_CLASS} />
                    </div>
                    <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full`}>
                      <span>{submitting ? 'Signing in…' : 'Sign In to Patient Portal'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleRegister} className="mt-5 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label htmlFor="reg-name" className={LABEL_CLASS}>Full Name</label>
                        <input id="reg-name" type="text" required value={regName} onChange={(e) => setRegName(e.target.value)} className={INPUT_CLASS} />
                      </div>
                      <div>
                        <label htmlFor="reg-email" className={LABEL_CLASS}>Email Address</label>
                        <input id="reg-email" type="email" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} className={INPUT_CLASS} />
                      </div>
                      <div>
                        <label htmlFor="reg-phone" className={LABEL_CLASS}>Mobile Number</label>
                        <input id="reg-phone" type="tel" required value={regPhone} onChange={(e) => setRegPhone(e.target.value)} className={INPUT_CLASS} />
                      </div>
                      <div>
                        <label htmlFor="reg-age" className={LABEL_CLASS}>Age</label>
                        <input id="reg-age" type="number" min={0} max={120} required value={regAge} onChange={(e) => setRegAge(e.target.value)} className={INPUT_CLASS} />
                      </div>
                      <div>
                        <label htmlFor="reg-gender" className={LABEL_CLASS}>Gender</label>
                        <select id="reg-gender" value={regGender} onChange={(e) => setRegGender(e.target.value)} className={INPUT_CLASS}>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                          <option value="Prefer not to say">Prefer not to say</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-bg" className={LABEL_CLASS}>Blood Group (optional)</label>
                        <select id="reg-bg" value={regBloodGroup} onChange={(e) => setRegBloodGroup(e.target.value)} className={INPUT_CLASS}>
                          <option value="">Select</option>
                          {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                            <option key={bg} value={bg}>{bg}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="reg-pw" className={LABEL_CLASS}>Password (min 8 chars)</label>
                        <input id="reg-pw" type="password" required minLength={8} value={regPassword} onChange={(e) => setRegPassword(e.target.value)} className={INPUT_CLASS} />
                      </div>
                    </div>
                    <label className="flex items-start gap-2.5 text-xs text-ink-600">
                      <input type="checkbox" checked={regConsent} onChange={(e) => setRegConsent(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-line-200" />
                      <span>
                        I consent to creating my Patient Portal account and agree to the{' '}
                        <button type="button" onClick={() => navigate('/privacy')} className="text-clinical-700 underline">
                          Privacy Policy
                        </button>
                        .
                      </span>
                    </label>
                    <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full`}>
                      {submitting ? 'Creating account…' : 'Register Patient Account'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* DOCTOR TAB */}
            {role === 'doctor' && (
              <div className="mt-6">
                <h2 className="font-display text-xl font-bold text-ink-900">Doctor Portal Sign In</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
                  Use your registered hospital email (for example <span className="font-mono">tariq.rahman@niramayahospital.example</span>) and the password issued by your Hospital Administrator under <strong>Admin Dashboard &gt; Doctors</strong>.
                </p>
                <form onSubmit={handleLogin} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="doc-login-email" className={LABEL_CLASS}>Doctor Email</label>
                    <input id="doc-login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tariq.rahman@niramayahospital.example" className={INPUT_CLASS} />
                  </div>
                  <div>
                    <label htmlFor="doc-login-pw" className={LABEL_CLASS}>Password</label>
                    <input id="doc-login-pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT_CLASS} />
                  </div>
                  <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full`}>
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>{submitting ? 'Verifying…' : 'Sign In to Doctor Dashboard'}</span>
                  </button>
                </form>
              </div>
            )}

            {/* ADMIN TAB */}
            {role === 'admin' && (
              <div className="mt-6">
                {loadingSetup ? (
                  <p className="text-sm text-ink-500">Checking administrator setup status…</p>
                ) : setupStatus?.adminClaimRequired ? (
                  <div>
                    <div className="flex items-start gap-2.5 rounded-xl border border-clinical-200 bg-clinical-50 p-4 text-xs text-ink-700">
                      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-clinical-700" aria-hidden="true" />
                      <div>
                        <p className="font-semibold text-ink-900">First-Run Administrator Setup</p>
                        <p className="mt-1 leading-relaxed">
                          No administrator password is set yet. Create the initial administrator account below. Once claimed, this setup form locks automatically. Before deploying to production, you can also configure <span className="font-mono">ADMIN_EMAIL</span> and <span className="font-mono">ADMIN_PASSWORD</span> in server secrets.
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleClaimAdmin} className="mt-5 space-y-4">
                      <div>
                        <label htmlFor="adm-name" className={LABEL_CLASS}>Administrator Name</label>
                        <input id="adm-name" type="text" required value={adminName} onChange={(e) => setAdminName(e.target.value)} className={INPUT_CLASS} />
                      </div>
                      <div>
                        <label htmlFor="adm-email" className={LABEL_CLASS}>Administrator Email</label>
                        <input id="adm-email" type="email" required value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} className={INPUT_CLASS} />
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="adm-pw" className={LABEL_CLASS}>Choose Password (min 8 chars)</label>
                          <input id="adm-pw" type="password" required minLength={8} value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} className={INPUT_CLASS} />
                        </div>
                        <div>
                          <label htmlFor="adm-pw2" className={LABEL_CLASS}>Confirm Password</label>
                          <input id="adm-pw2" type="password" required minLength={8} value={adminPasswordConfirm} onChange={(e) => setAdminPasswordConfirm(e.target.value)} className={INPUT_CLASS} />
                        </div>
                      </div>
                      <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full`}>
                        {submitting ? 'Setting up…' : 'Create Administrator & Sign In'}
                      </button>
                    </form>
                  </div>
                ) : (
                  <div>
                    <h2 className="font-display text-xl font-bold text-ink-900">Administrator Sign In</h2>
                    <p className="mt-1.5 text-xs text-ink-600">
                      Sign in with your configured hospital administrator credentials.
                    </p>
                    <form onSubmit={handleLogin} className="mt-5 space-y-4">
                      <div>
                        <label htmlFor="adm-login-email" className={LABEL_CLASS}>Admin Email</label>
                        <input id="adm-login-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLASS} />
                      </div>
                      <div>
                        <label htmlFor="adm-login-pw" className={LABEL_CLASS}>Password</label>
                        <input id="adm-login-pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={INPUT_CLASS} />
                      </div>
                      <button type="submit" disabled={submitting} className={`${BTN_PRIMARY} w-full`}>
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        <span>{submitting ? 'Verifying…' : 'Sign In to Admin Dashboard'}</span>
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
