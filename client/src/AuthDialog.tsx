import { useState, type FormEvent } from 'react';
import { ArrowRight, X } from 'lucide-react';

type AuthUser = { id: string; name: string; email: string; phone: string };
type AuthResponse = { data?: { token?: string; user?: AuthUser }; error?: { message?: string } };

type AuthDialogProps = {
  onClose: () => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
};

export function AuthDialog({ onClose, onAuthenticated }: AuthDialogProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode === 'login' ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'login' ? { email, password } : { name, email, password, phone }),
      });
      const result = await response.json() as AuthResponse;
      if (!response.ok || !result.data?.token || !result.data.user) {
        throw new Error(result.error?.message ?? 'We could not complete that request. Please try again.');
      }
      onAuthenticated(result.data.token, result.data.user);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The account service is unavailable right now.');
    } finally {
      setBusy(false);
    }
  };

  return <div className="auth-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
      <button className="auth-close" onClick={onClose} aria-label="Close account dialog"><X size={19} /></button>
      <div className="auth-brand">morrow<span>.</span></div>
      <div className="eyebrow">A GOOD PLACE TO COME BACK TO</div>
      <h2 id="auth-title">{mode === 'login' ? 'Welcome back.' : 'Let’s make it yours.'}</h2>
      <p className="auth-intro">{mode === 'login' ? 'Sign in to find your saved things and order updates.' : 'Create an account for saved finds and a smoother checkout.'}</p>
      <div className="auth-mode-tabs"><button className={mode === 'login' ? 'auth-mode-active' : ''} onClick={() => { setMode('login'); setError(''); }}>Sign in</button><button className={mode === 'register' ? 'auth-mode-active' : ''} onClick={() => { setMode('register'); setError(''); }}>Create account</button></div>
      <form className="auth-form" onSubmit={submit}>
        {mode === 'register' && <label className="form-field">Your name<input required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="How should we greet you?" /></label>}
        <label className="form-field">Email address<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        {mode === 'register' && <label className="form-field">Mobile number <span className="optional-label">Optional</span><input type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={phone} onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10-digit Indian mobile" /></label>}
        <label className="form-field">Password<input required type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'register' ? 10 : 1} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'register' ? 'At least 10 characters' : 'Your password'} /></label>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create account'} {!busy && <ArrowRight size={16} />}</button>
      </form>
      <small className="auth-security-note">Your password is sent over the local API connection and is never saved by this page.</small>
    </section>
  </div>;
}
