import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import type { AdminRole, AdminSession, AdminUser, DemoIdentity } from '../types/admin';

// Lazy-load demo data only in development to keep it out of production bundles.
let demoIdentitiesPromise: Promise<DemoIdentity[]> | null = null;
function loadDemoIdentities(): Promise<DemoIdentity[]> {
  if (!demoIdentitiesPromise) {
    demoIdentitiesPromise = import('../data/demoData').then((m) => m.DEMO_IDENTITIES);
  }
  return demoIdentitiesPromise;
}

export interface AuthService {
  readonly mode: 'DEMO' | 'SERVER';
  getSession(): Promise<AdminSession | null>;
  signIn(email: string, password: string): Promise<AdminSession>;
  signInWithOAuth(provider: 'google' | 'facebook'): Promise<void>;
  signInWithOtp(email: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
  /** True only while no admin account exists yet. */
  canClaimFirstOwner(): Promise<boolean>;
  /** Create the very first owner account (email + password). */
  registerFirstOwner(email: string, password: string, name: string): Promise<AdminSession>;
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

function toRole(role: string): AdminRole {
  if (role === 'owner') return 'Owner';
  if (role === 'admin') return 'Admin';
  return 'Staff';
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) return 'Email atau kata sandi salah.';
  if (lower.includes('email not confirmed')) return 'Email belum dikonfirmasi. Buka tautan konfirmasi di kotak masuk email kamu, lalu coba masuk lagi.';
  if (lower.includes('user already registered')) return 'Email ini sudah terdaftar. Silakan masuk.';
  if (lower.includes('password should be at least')) return 'Kata sandi terlalu pendek (minimal 6 karakter).';
  if (lower.includes('rate limit') || lower.includes('over_email_send_rate_limit')) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  return message;
}

/**
 * Live adapter: Supabase Auth (email + password). The admin role is read from
 * public.admin_users through RLS; it is never taken from user_metadata or the form.
 */
class SupabaseAuthService implements AuthService {
  readonly mode = 'SERVER' as const;

  private async loadAdminSession(): Promise<AdminSession | null> {
    if (!supabase) return null;
    const { data: sessionData } = await supabase.auth.getSession();
    const authUser = sessionData.session?.user;
    if (!authUser) return null;
    const { data: row, error } = await supabase
      .from('admin_users')
      .select('display_name, role, is_active')
      .eq('user_id', authUser.id)
      .maybeSingle();
    if (error || !row || !row.is_active) {
      if (await this.canClaimFirstOwner()) {
        const name =
          (authUser.user_metadata?.full_name as string | undefined) ??
          (authUser.user_metadata?.name as string | undefined) ??
          authUser.email?.split('@')[0] ??
          'Owner';
        const { error: claimError } = await supabase.rpc('claim_first_owner', { p_display_name: name });
        if (!claimError) {
          const { data: row2 } = await supabase
            .from('admin_users')
            .select('display_name, role, is_active')
            .eq('user_id', authUser.id)
            .maybeSingle();
          if (row2 && row2.is_active) {
            const user: AdminUser = {
              id: authUser.id,
              name: row2.display_name,
              email: authUser.email ?? '',
              role: toRole(row2.role),
              status: 'Active',
              lastLoginAt: new Date().toISOString(),
            };
            return { user, mode: 'SERVER', signedInAt: new Date().toISOString() };
          }
        }
      }
      return null;
    }
    const user: AdminUser = {
      id: authUser.id,
      name: row.display_name,
      email: authUser.email ?? '',
      role: toRole(row.role),
      status: 'Active',
      lastLoginAt: new Date().toISOString(),
    };
    return {
      user,
      mode: 'SERVER',
      signedInAt: new Date().toISOString(),
    };
  }

  async getSession(): Promise<AdminSession | null> {
    return this.loadAdminSession();
  }

  async canClaimFirstOwner(): Promise<boolean> {
    if (!supabase) return false;
    const { data, error } = await supabase.rpc('first_owner_available');
    return !error && data === true;
  }

  async registerFirstOwner(email: string, password: string, name: string): Promise<AdminSession> {
    if (!supabase) throw new AuthError('Supabase belum dikonfigurasi.');
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim() || cleanEmail.split('@')[0];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new AuthError('Format email tidak valid.');
    if (password.length < 6) throw new AuthError('Kata sandi minimal 6 karakter.');
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { full_name: cleanName } },
    });
    if (error) throw new AuthError(translateAuthError(error.message));
    if (!data.session) {
      throw new AuthError('Akun dibuat. Cek email kamu, klik tautan konfirmasi, lalu masuk di sini.');
    }
    const { error: claimError } = await supabase.rpc('claim_first_owner', { p_display_name: cleanName });
    if (claimError) {
      await supabase.auth.signOut();
      throw new AuthError(`Gagal mengaktifkan owner pertama: ${claimError.message}`);
    }
    const session = await this.loadAdminSession();
    if (!session) throw new AuthError('Akun dibuat. Silakan masuk.');
    return session;
  }

  async signIn(email: string, password: string): Promise<AdminSession> {
    if (!supabase) throw new AuthError('Supabase belum dikonfigurasi.');
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (error || !data.session) {
      throw new AuthError(translateAuthError(error?.message ?? 'Gagal masuk. Coba lagi.'));
    }
    let session = await this.loadAdminSession();
    if (!session && (await this.canClaimFirstOwner())) {
      const name = (data.session.user.user_metadata?.full_name as string | undefined) ?? cleanEmail.split('@')[0];
      const { error: claimError } = await supabase.rpc('claim_first_owner', { p_display_name: name });
      if (!claimError) session = await this.loadAdminSession();
    }
    if (!session) {
      await supabase.auth.signOut();
      throw new AuthError('Akun ini belum terdaftar sebagai admin aktif. Minta Owner menambahkan akun kamu.');
    }
    return session;
  }

  async signInWithOAuth(provider: 'google' | 'facebook'): Promise<void> {
    if (!supabase) throw new AuthError('Supabase belum dikonfigurasi.');
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin + '/admin/login' },
    });
    if (error) throw new AuthError(translateAuthError(error.message));
  }

  async signInWithOtp(email: string): Promise<void> {
    if (!supabase) throw new AuthError('Supabase belum dikonfigurasi.');
    const cleanEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: { emailRedirectTo: window.location.origin + '/admin/login' },
    });
    if (error) throw new AuthError(translateAuthError(error.message));
  }

  async resetPassword(email: string): Promise<void> {
    if (!supabase) throw new AuthError('Supabase belum dikonfigurasi.');
    const cleanEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: window.location.origin + '/admin/login',
    });
    if (error) throw new AuthError(translateAuthError(error.message));
  }

  async signOut(): Promise<void> {
    if (supabase) await supabase.auth.signOut();
  }
}

/**
 * Adapter DEMO: sesi hanya disimpan di memori (hanya dipakai saat Supabase belum dikonfigurasi).
 * Peran berasal dari direktori identitas DEMO, bukan dari input peran pengguna.
 */
class DemoAuthService implements AuthService {
  readonly mode = 'DEMO' as const;
  private session: AdminSession | null = null;

  async getSession(): Promise<AdminSession | null> {
    return this.session;
  }

  async canClaimFirstOwner(): Promise<boolean> {
    return false;
  }

  async registerFirstOwner(): Promise<AdminSession> {
    throw new AuthError('Pendaftaran owner memerlukan koneksi Supabase.');
  }

  async signIn(email: string, password: string): Promise<AdminSession> {
    const DEMO_IDENTITIES = await loadDemoIdentities();
    const normalizedEmail = email.trim().toLowerCase();
    const identity = DEMO_IDENTITIES.find((item) => item.email === normalizedEmail);
    if (!identity || identity.password !== password) {
      throw new AuthError('Email atau kata sandi tidak sesuai.');
    }
    const user: AdminUser = {
      id: identity.id,
      name: identity.label.replace(' (DEMO)', ''),
      email: identity.email,
      role: identity.id === 'demo-owner' ? 'Owner' : identity.id === 'demo-admin' ? 'Admin' : 'Staff',
      status: 'Active',
      lastLoginAt: new Date().toISOString(),
    };
    this.session = {
      user,
      mode: 'DEMO',
      signedInAt: new Date().toISOString(),
    };
    return this.session;
  }

  async signInWithOAuth(): Promise<void> {
    throw new AuthError('Login sosial memerlukan koneksi Supabase.');
  }

  async signInWithOtp(): Promise<void> {
    throw new AuthError('Login email memerlukan koneksi Supabase.');
  }

  async resetPassword(): Promise<void> {
    throw new AuthError('Reset kata sandi memerlukan koneksi Supabase.');
  }

  async signOut(): Promise<void> {
    this.session = null;
  }
}

const supabaseAuthService = new SupabaseAuthService();
const demoAuthService = new DemoAuthService();

export function isLiveAuthEnabled(): boolean {
  // Demo mode is only available in development. In production, Supabase must be configured.
  if (import.meta.env.PROD && !isSupabaseConfigured) return false;
  return isSupabaseConfigured && Boolean(supabase);
}

export function getAuthService(): AuthService {
  if (import.meta.env.PROD && !isSupabaseConfigured) {
    // In production without Supabase, return a service that always fails.
    return {
      mode: 'SERVER' as const,
      getSession: async () => null,
      signIn: async () => { throw new AuthError('Supabase belum dikonfigurasi. Hubungi administrator.'); },
      signInWithOAuth: async () => { throw new AuthError('Supabase belum dikonfigurasi. Hubungi administrator.'); },
      signInWithOtp: async () => { throw new AuthError('Supabase belum dikonfigurasi. Hubungi administrator.'); },
      resetPassword: async () => { throw new AuthError('Supabase belum dikonfigurasi. Hubungi administrator.'); },
      signOut: async () => {},
      canClaimFirstOwner: async () => false,
      registerFirstOwner: async () => { throw new AuthError('Supabase belum dikonfigurasi. Hubungi administrator.'); },
    };
  }
  return isLiveAuthEnabled() ? supabaseAuthService : demoAuthService;
}
