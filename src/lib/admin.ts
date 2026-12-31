import { supabase } from '@/lib/supabase';

export type Permission = 'flights' | 'bookings' | 'team' | 'security';
export type AdminRole = 'super' | 'sub';

export type AdminProfile = {
  user_id: string;
  email: string;
  full_name: string | null;
  admin_role: AdminRole;
  title: string;
  permissions: Permission[];
  totp_enabled: boolean;
  active: boolean;
  created_at?: string;
};

export const PERMISSIONS: { id: Permission; label: string; hint: string }[] = [
  { id: 'flights', label: 'Flight inventory', hint: 'Add, edit, approve and remove routes' },
  { id: 'bookings', label: 'Bookings and travellers', hint: 'Status changes, manifests, e-tickets' },
  { id: 'team', label: 'Team management', hint: 'Invite and manage other administrators' },
  { id: 'security', label: 'Security', hint: 'Password and two-factor settings' },
];

export const ADMIN_TITLES = [
  'Super Admin',
  'Operations Manager',
  'Flight Inventory Officer',
  'Bookings Officer',
  'Support Supervisor',
  'Finance Officer',
];

export async function fetchAdminProfile(userId: string): Promise<AdminProfile | null> {
  const { data, error } = await supabase
    .from('admin_users')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !data) return null;
  const profile = data as AdminProfile;
  return profile.active ? profile : null;
}

export function can(profile: AdminProfile | null, permission: Permission) {
  if (!profile) return false;
  return profile.admin_role === 'super' || profile.permissions.includes(permission);
}

export function isSuper(profile: AdminProfile | null) {
  return profile?.admin_role === 'super';
}

export async function startTotpEnrolment(forceNew = false): Promise<string | null> {
  const { data, error } = await supabase.rpc('create_admin_totp', { force_new: forceNew });
  if (error) return null;
  return typeof data === 'string' ? data : null;
}

export async function checkTotpCode(code: string): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await supabase.rpc('verify_admin_totp', { code });
  if (error) return { ok: false, error: error.message };
  return { ok: data === true };
}

export function otpauthUrl(secret: string, email: string) {
  const label = encodeURIComponent(`Flyero:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=Flyero&algorithm=SHA1&digits=6&period=30`;
}

export async function listAdmins(): Promise<AdminProfile[]> {
  const { data } = await supabase
    .from('admin_users')
    .select('*')
    .order('created_at', { ascending: true });
  return (data as AdminProfile[]) ?? [];
}

export async function findTravellerAccount(email: string) {
  const { data } = await supabase
    .from('profiles')
    .select('id, email, full_name')
    .ilike('email', email.trim())
    .maybeSingle();
  return (data as { id: string; email: string; full_name: string | null } | null) ?? null;
}

export async function saveAdmin(input: {
  user_id: string;
  email: string;
  full_name?: string | null;
  admin_role: AdminRole;
  title: string;
  permissions: Permission[];
  active?: boolean;
}) {
  const { error } = await supabase.from('admin_users').upsert(
    {
      ...input,
      active: input.active ?? true,
      permissions: input.permissions,
    },
    { onConflict: 'user_id' },
  );
  return error?.message ?? null;
}

export async function setAdminActive(userId: string, active: boolean) {
  const { error } = await supabase.from('admin_users').update({ active }).eq('user_id', userId);
  return error?.message ?? null;
}

export async function removeAdmin(userId: string) {
  const { error } = await supabase.from('admin_users').delete().eq('user_id', userId);
  return error?.message ?? null;
}
