import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, X } from 'lucide-react';
import { AuthError, getAuthService } from '../lib/auth';
import type { DemoIdentity } from '../types/admin';
import { ADMIN_PAGE_PATHS, navigateAdmin } from '../lib/router';
import type { AdminSession } from '../types/admin';
import { Button, Card, Field, InlineAlert, inputClass } from '../components/ui';
import { BRAND_ASSETS } from '../../data/catalog';

export function LoginPage({ onSignedIn }: { onSignedIn: (session: AdminSession) => void }) {
  const auth = getAuthService();
  const live = auth.mode === 'SERVER';

  const [view, setView] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [claimable, setClaimable] = useState(false);
  const [demoIdentities, setDemoIdentities] = useState<DemoIdentity[]>([]);

  useEffect(() => {
    if (live) return;
    let active = true;
    import('../data/demoData').then((m) => {
      if (active) setDemoIdentities(m.DEMO_IDENTITIES);
    }).catch(() => {});
    return () => { active = false; };
  }, [live]);

  useEffect(() => {
    if (!live) return;
    let active = true;
    auth.canClaimFirstOwner().then((available) => {
      if (active) setClaimable(available);
    }).catch(() => {});
    return () => { active = false; };
  }, [auth, live]);

  const done = (session: AdminSession) => {
    onSignedIn(session);
    navigateAdmin(ADMIN_PAGE_PATHS.dashboard, true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const session = await auth.signIn(email, password);
      done(session);
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Gagal masuk. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const session = await auth.registerFirstOwner(email, password, name);
      done(session);
    } catch (err) {
      const message = err instanceof AuthError ? err.message : 'Gagal membuat akun. Coba lagi.';
      if (message.startsWith('Akun dibuat')) {
        setView('login');
        setNotice(message);
        setPassword('');
      } else {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async () => {
    if (!email.trim()) {
      setError('Isi email dulu, lalu klik "Lupa kata sandi?".');
      return;
    }
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await auth.resetPassword(email);
      setNotice('Tautan reset kata sandi dikirim ke email kamu.');
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Gagal mengirim reset. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'facebook') => {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await auth.signInWithOAuth(provider);
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'Gagal masuk dengan akun sosial.');
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-black/55 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="relative rounded-2xl bg-card p-7 shadow-xl">
          <button
            type="button"
            onClick={() => { window.location.href = '/'; }}
            aria-label="Tutup"
            className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink"
          >
            <X size={18} aria-hidden="true" />
          </button>

          <div className="mb-5 flex items-center gap-2">
            <img
              src={BRAND_ASSETS.logo}
              alt=""
              aria-hidden="true"
              className="brand-mark h-9 w-9 object-contain"
            />
            <p className="brand-wordmark text-3xl text-ink">Locapola</p>
          </div>
          <p className="text-xs uppercase tracking-[0.22em] text-muted">Pengelolaan Toko</p>
          <h1 className="mt-2 font-editorial text-2xl font-semibold text-ink">
            {view === 'register' ? 'Buat Akun Owner Pertama' : 'Masuk Pengelolaan Toko'}
          </h1>

          {notice && <div className="mt-4"><InlineAlert success={notice} /></div>}
          <div className="mt-3"><InlineAlert error={error} /></div>

          {live && view === 'login' && (
            <>
              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email akun admin"
                    autoComplete="username"
                    required
                    className={inputClass}
                  />
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Kata sandi"
                      autoComplete="current-password"
                      required
                      className={inputClass + ' pr-10'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                    >
                      {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  </div>

                  <div className="flex justify-end">
            <button
              type="button"
              onClick={handleForgot}
              disabled={submitting}
              className="text-xs text-muted hover:text-ink"
            >
              Lupa kata sandi?
            </button>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex min-h-11 w-full items-center justify-center rounded-xl bg-ink px-4 text-sm font-semibold text-on-ink transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    <Lock size={14} aria-hidden="true" className="mr-2" />
                    {submitting ? 'Memeriksa…' : 'Masuk'}
                  </button>
                </form>

              {claimable && (
                <button
                  type="button"
                  onClick={() => { setView('register'); setError(null); setNotice(null); }}
                  className="mt-4 min-h-11 w-full rounded-xl border border-line bg-card px-3 text-xs font-medium text-ink hover:bg-surface"
                >
                  Belum ada akun admin? Buat akun Owner pertama
                </button>
              )}

              <div className="mt-5">
                <p className="text-center text-xs text-muted">Atau masuk dengan</p>
                <div className="mt-3 flex gap-3">
                  <button
                    type="button"
                    onClick={() => handleOAuth('google')}
                    disabled={submitting}
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink hover:bg-surface disabled:opacity-60"
                  >
                    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
                      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.5 29.3 4.5 24 4.5 12.7 4.5 3.5 13.7 3.5 25S12.7 45.5 24 45.5 44.5 36.3 44.5 25c0-1.5-.2-3-.9-4.5z"/>
                      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16.1 18.9 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.5 29.3 4.5 24 4.5 16.2 4.5 9.4 8.7 6.3 14.7z"/>
                      <path fill="#4CAF50" d="M24 45.5c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 36.8 26.7 37.8 24 37.8c-5.2 0-9.6-3.3-11.2-8l-6.5 5C9.4 41.3 16.2 45.5 24 45.5z"/>
                      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.3 5.6l6.2 5.2C41.2 35.3 44.5 30.6 44.5 25c0-1.5-.2-3-.9-4.5z"/>
                    </svg>
                    Google
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOAuth('facebook')}
                    disabled={submitting}
                    className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink hover:bg-surface disabled:opacity-60"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="12" fill="#1877F2" />
                      <path fill="#fff" d="M13.3 19v-6.2h2.1l.3-2.4h-2.4V8.9c0-.7.2-1.2 1.2-1.2h1.3V5.5c-.2 0-1-.1-1.9-.1-1.9 0-3.2 1.2-3.2 3.3v1.8H8.6v2.4h2.1V19h2.6z"/>
                    </svg>
                    Facebook
                  </button>
                </div>
              </div>
            </>
          )}

          {live && view === 'register' && (
            <form onSubmit={handleRegister} className="mt-5 space-y-4">
              <Field label="Nama kamu">
                <input
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Rani"
                  className={inputClass}
                />
              </Field>
              <Field label="Email">
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className={inputClass}
                />
              </Field>
              <Field label="Kata sandi" hint="Minimal 6 karakter.">
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Button type="submit" disabled={submitting} className="min-h-11 w-full">
                <Lock size={14} aria-hidden="true" /> {submitting ? 'Membuat akun…' : 'Buat akun Owner'}
              </Button>
              <button
                type="button"
                onClick={() => { setView('login'); setError(null); }}
                className="min-h-11 w-full text-xs text-muted underline hover:text-ink"
              >
                Sudah punya akun? Masuk di sini
              </button>
            </form>
          )}

          {!live && (
            <>
              <div className="my-5 grid gap-2">
                {demoIdentities.map((identity) => (
                  <button
                    key={identity.id}
                    type="button"
                    onClick={() => {
                      setEmail(identity.email);
                      setPassword(identity.password);
                      setError(null);
                    }}
                    className="min-h-11 rounded-xl border border-line bg-card px-3.5 py-2.5 text-left transition-colors hover:border-ink"
                  >
                    <p className="text-xs font-semibold text-ink">{identity.label.replace(' (DEMO)', '')}</p>
                    <p className="text-[11px] text-muted">{identity.description}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {identity.email} / {identity.password}
                    </p>
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className={inputClass}
                />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Kata sandi"
                  className={inputClass}
                />
                <Button type="submit" disabled={submitting} className="min-h-11 w-full">
                  <Lock size={14} aria-hidden="true" /> {submitting ? 'Memeriksa…' : 'Masuk'}
                </Button>
              </form>
            </>
          )}

          {live && view === 'login' && (
            <p className="mt-4 text-[11px] leading-relaxed text-muted">
              Tidak bisa masuk? Pastikan email kamu sudah terdaftar sebagai admin aktif. Minta Owner menambahkan akun kamu.
            </p>
          )}
        </div>

        <a href="/" className="mt-4 block text-center text-xs text-muted hover:text-ink">
          <ArrowLeft size={12} className="mr-1 inline" aria-hidden="true" /> Kembali ke situs publik
        </a>
      </div>
    </div>
  );
}