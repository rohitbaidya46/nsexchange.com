import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, LogOut, Monitor, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { ApiPermission, CreateApiKeyResponse, NotificationSettings } from '@/api/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Field, Label } from '@/components/ui/field';
import { Alert, Badge, Switch } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CopyButton } from '@/components/ui/copy-button';
import { EmptyState, QueryState, LoadingRows } from '@/components/ui/states';
import { formatIstDate, formatIstDateTime } from '@/lib/ist';
import { maskEmail, maskPhone, shortAddress } from '@/lib/mask';
import { useDocumentMeta } from '@/lib/useDocumentMeta';
import { useLogout, useSession } from '@/features/auth/session';
import { ReauthDialog } from '@/features/auth/SecurityPrompts';
import { fieldErrors, newPasswordSchema, passwordRules } from '@/features/auth/schemas';
import { CheckRow } from '@/features/auth/SignupPage';
import { apiKeySchema, parseIpList } from './apiKeySchema';
import { BankUpiTab } from './BankUpiTab';

const TABS = [
  { v: 'profile', l: 'Profile' },
  { v: 'security', l: 'Security' },
  { v: 'bank-upi', l: 'Bank & UPI' },
  { v: 'api-keys', l: 'API keys' },
  { v: 'notifications', l: 'Notifications' },
  { v: 'close', l: 'Close account' },
] as const;

const KYC_BADGE = {
  not_started: ['Not started', 'warning'],
  in_progress: ['In progress', 'warning'],
  pending: ['Under review', 'info'],
  approved: ['Verified', 'success'],
  rejected: ['Rejected', 'danger'],
  re_kyc_due: ['Re-KYC due', 'warning'],
} as const;

const errMsg = (e: unknown, f: string) => (isApiError(e) ? e.message : f);

export default function AccountPage() {
  useDocumentMeta({ title: 'Account & security – NS Exchange' });
  const { tab = 'profile' } = useParams();
  const navigate = useNavigate();
  const active = TABS.some((t) => t.v === tab) ? tab : 'profile';
  return (
    <div className="container max-w-4xl py-8">
      <h1 className="text-3xl font-bold">Account</h1>
      <Tabs value={active} onValueChange={(v) => navigate(`/account/${v}`)} className="mt-6">
        <TabsList className="flex h-auto flex-wrap justify-start" aria-label="Account sections">
          {TABS.map((t) => (
            <TabsTrigger controls="account-panel" key={t.v} value={t.v}>
              {t.l}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div id="account-panel" role="tabpanel" aria-label="Account section" className="mt-6 space-y-6">
        {active === 'profile' && <ProfileTab />}
        {active === 'security' && <SecurityTab />}
        {active === 'bank-upi' && <BankUpiTab />}
        {active === 'api-keys' && <ApiKeysTab />}
        {active === 'notifications' && <NotificationsTab />}
        {active === 'close' && <CloseTab />}
      </div>
    </div>
  );
}

function ProfileTab() {
  const { data: user } = useSession();
  const profile = useQuery({ queryKey: qk.profile, queryFn: api.account.profile });
  const kyc = user ? KYC_BADGE[user.kycStatus] : null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile</CardTitle>
        <CardDescription>To change your name or PAN, contact support: they come from your verified KYC.</CardDescription>
      </CardHeader>
      <CardContent>
        <QueryState query={profile} loading={<LoadingRows rows={4} />}>
          {(p) => (
            <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-[180px_1fr]">
              <dt className="text-muted-foreground">Name</dt>
              <dd>{p.name || '—'}</dd>
              <dt className="text-muted-foreground">Email</dt>
              <dd>{p.email ? maskEmail(p.email) : '—'}</dd>
              <dt className="text-muted-foreground">Mobile</dt>
              <dd>{p.mobile ? maskPhone(p.mobile) : '—'}</dd>
              <dt className="text-muted-foreground">PAN</dt>
              <dd className="font-mono">{p.panLast4 ? `••••••${p.panLast4}` : '—'}</dd>
              <dt className="text-muted-foreground">KYC status</dt>
              <dd className="flex items-center gap-3">
                {kyc && <Badge variant={kyc[1]}>{kyc[0]}</Badge>}
                {user?.kycStatus !== 'approved' && (
                  <Link to="/kyc" className="text-primary underline">
                    {user?.kycStatus === 'pending' ? 'View status' : 'Complete KYC'}
                  </Link>
                )}
              </dd>
              <dt className="text-muted-foreground">Member since</dt>
              <dd>{formatIstDate(Date.parse(p.createdAt))}</dd>
            </dl>
          )}
        </QueryState>
      </CardContent>
    </Card>
  );
}

function SecurityTab() {
  const qc = useQueryClient();
  const sessions = useQuery({ queryKey: qk.sessions, queryFn: api.account.sessions });
  const events = useQuery({ queryKey: qk.securityEvents, queryFn: api.account.securityEvents });
  const whitelist = useQuery({ queryKey: qk.whitelist, queryFn: api.wallet.whitelist });
  const revoke = useMutation({ mutationFn: api.account.revokeSession, onSuccess: () => qc.invalidateQueries({ queryKey: qk.sessions }) });
  const [removeId, setRemoveId] = useState<string | null>(null);
  const { data: user } = useSession();

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Two-factor authentication</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-up" aria-hidden />
          <div className="flex-1 text-sm">
            <p className="font-medium">Authenticator app {user?.twoFactorEnabled ? 'enabled' : 'not set up'}</p>
            <p className="text-muted-foreground">2FA is required for every login, withdrawal and API key. To move to a new phone, contact support with your backup codes.</p>
          </div>
        </CardContent>
      </Card>

      <ChangePassword />

      <Card>
        <CardHeader>
          <CardTitle>Active sessions and devices</CardTitle>
          <CardDescription>We email and SMS you whenever a new device logs in.</CardDescription>
        </CardHeader>
        <CardContent>
          <QueryState query={sessions} isEmpty={(d) => d.length === 0}>
            {(list) => (
              <ul className="divide-y">
                {list.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                    {/phone|ios|android/i.test(s.device + s.browser) ? <Smartphone className="h-5 w-5 text-muted-foreground" aria-hidden /> : <Monitor className="h-5 w-5 text-muted-foreground" aria-hidden />}
                    <div className="flex-1">
                      <p className="font-medium">
                        {s.device} · {s.browser} {s.current && <Badge variant="success">This device</Badge>}
                      </p>
                      <p className="text-muted-foreground">
                        {s.location} · IP {s.ip} · Last active {formatIstDateTime(s.lastActiveAt)}
                      </p>
                    </div>
                    {!s.current && (
                      <Button size="sm" variant="outline" loading={revoke.isPending && revoke.variables === s.id} onClick={() => revoke.mutate(s.id)}>
                        <LogOut className="h-4 w-4" aria-hidden /> Log out
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent security activity</CardTitle>
        </CardHeader>
        <CardContent>
          <QueryState query={events} isEmpty={(d) => d.length === 0}>
            {(list) => (
              <ul className="divide-y text-sm">
                {list.map((e) => (
                  <li key={e.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span>
                      {e.type === 'new_device' && <Badge variant="warning" className="mr-2">New device</Badge>}
                      {e.description}
                    </span>
                    <span className="text-muted-foreground">
                      {e.location} · {formatIstDateTime(e.ts)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
          <p className="mt-3 text-xs text-muted-foreground">Don't recognise something? Change your password and log out other sessions, then contact support.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Withdrawal address whitelist</CardTitle>
          <CardDescription>Add addresses when you withdraw. Removing one needs 2FA.</CardDescription>
        </CardHeader>
        <CardContent>
          <QueryState query={whitelist} isEmpty={(d) => d.length === 0} empty={<EmptyState title="No saved addresses" description="Tick 'Save this address' when confirming a crypto withdrawal." />}>
            {(list) => (
              <ul className="divide-y text-sm">
                {list.map((w) => (
                  <li key={w.id} className="flex items-center gap-3 py-2">
                    <div className="flex-1">
                      <p className="font-medium">
                        {w.label} <span className="text-muted-foreground">· {w.asset} · {w.network}</span>
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">{shortAddress(w.address, 10, 8)}</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => setRemoveId(w.id)} aria-label={`Remove ${w.label}`}>
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
        </CardContent>
      </Card>
      <ReauthDialog
        open={!!removeId}
        onOpenChange={(o) => !o && setRemoveId(null)}
        purpose="whitelist_remove"
        title="Remove whitelisted address"
        requirePassword={false}
        onConfirmed={async (token) => {
          await api.wallet.removeWhitelist(removeId!, token);
          await qc.invalidateQueries({ queryKey: qk.whitelist });
        }}
      />
    </>
  );
}

function ChangePassword() {
  const [v, setV] = useState({ currentPassword: '', newPassword: '', confirm: '', totp: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({ mutationFn: api.account.changePassword, onSuccess: () => setV({ currentPassword: '', newPassword: '', confirm: '', totp: '' }) });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Change password</CardTitle>
        <CardDescription>Crypto withdrawals are paused for 24 hours after a password change.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const errs: Record<string, string> = {};
            if (!v.currentPassword) errs.currentPassword = 'Enter your current password.';
            const np = newPasswordSchema.safeParse(v.newPassword);
            if (!np.success) errs.newPassword = `${np.error.issues[0].message} ${passwordRules.map((r) => r.label).join(', ')}.`;
            if (v.newPassword !== v.confirm) errs.confirm = 'Passwords do not match.';
            if (!/^\d{6}$/.test(v.totp)) errs.totp = 'Enter your 6-digit authenticator code.';
            setErrors(errs);
            if (!Object.keys(errs).length) m.mutate({ currentPassword: v.currentPassword, newPassword: v.newPassword, totp: v.totp });
          }}
        >
          <Field id="cp-current" label="Current password" error={errors.currentPassword} className="sm:col-span-2">
            {(a) => <Input {...a} type="password" autoComplete="current-password" value={v.currentPassword} onChange={(e) => setV((s) => ({ ...s, currentPassword: e.target.value }))} />}
          </Field>
          <Field id="cp-new" label="New password" error={errors.newPassword}>
            {(a) => <Input {...a} type="password" autoComplete="new-password" value={v.newPassword} onChange={(e) => setV((s) => ({ ...s, newPassword: e.target.value }))} />}
          </Field>
          <Field id="cp-confirm" label="Confirm new password" error={errors.confirm}>
            {(a) => <Input {...a} type="password" autoComplete="new-password" value={v.confirm} onChange={(e) => setV((s) => ({ ...s, confirm: e.target.value }))} />}
          </Field>
          <Field id="cp-totp" label="Authenticator code" error={errors.totp}>
            {(a) => <Input {...a} inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={v.totp} onChange={(e) => setV((s) => ({ ...s, totp: e.target.value.replace(/\D/g, '') }))} />}
          </Field>
          <div className="sm:col-span-2">
            {m.isSuccess && <Alert variant="success" className="mb-3">Password changed. Other sessions have been logged out.</Alert>}
            {m.isError && <Alert variant="danger" className="mb-3">{errMsg(m.error, 'Could not change password.')}</Alert>}
            <Button type="submit" loading={m.isPending}>
              Change password
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function ApiKeysTab() {
  const qc = useQueryClient();
  const keys = useQuery({ queryKey: qk.apiKeys, queryFn: api.account.apiKeys });
  const del = useMutation({ mutationFn: api.account.deleteApiKey, onSuccess: () => qc.invalidateQueries({ queryKey: qk.apiKeys }) });
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ label: '', permissions: ['read'] as ApiPermission[], ips: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reauth, setReauth] = useState(false);
  const [created, setCreated] = useState<CreateApiKeyResponse | null>(null);

  const togglePerm = (p: ApiPermission, on: boolean) => setForm((f) => ({ ...f, permissions: on ? [...f.permissions, p] : f.permissions.filter((x) => x !== p) }));
  const validated = () => apiKeySchema.safeParse({ label: form.label, permissions: form.permissions, ipAllowlist: parseIpList(form.ips) });

  return (
    <>
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-4">
          <div>
            <CardTitle>API keys</CardTitle>
            <CardDescription>
              Use keys with our REST and WebSocket APIs. See the{' '}
              <Link to="/api" className="underline">
                API overview
              </Link>
              .
            </CardDescription>
          </div>
          <Button onClick={() => { setCreating(true); setErrors({}); }}>
            <KeyRound className="h-4 w-4" aria-hidden /> Create key
          </Button>
        </CardHeader>
        <CardContent>
          <QueryState query={keys} isEmpty={(d) => d.length === 0} empty={<EmptyState title="No API keys" description="Create a key to connect a trading bot or portfolio tracker." />}>
            {(list) => (
              <ul className="divide-y text-sm">
                {list.map((k) => (
                  <li key={k.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="flex-1">
                      <p className="font-medium">{k.label}</p>
                      <p className="font-mono text-xs text-muted-foreground">{k.keyPrefix}••••••••</p>
                      <p className="mt-1 flex flex-wrap gap-1">
                        {k.permissions.map((p) => (
                          <Badge key={p} variant={p === 'withdraw' ? 'warning' : 'default'}>
                            {p}
                          </Badge>
                        ))}
                        <span className="text-xs text-muted-foreground">IPs: {k.ipAllowlist.length ? k.ipAllowlist.join(', ') : 'any'}</span>
                      </p>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Created {formatIstDate(Date.parse(k.createdAt))}
                      <br />
                      {k.lastUsedAt ? `Last used ${formatIstDateTime(k.lastUsedAt)}` : 'Never used'}
                    </p>
                    <Button size="sm" variant="outline" loading={del.isPending && del.variables === k.id} onClick={() => del.mutate(k.id)}>
                      Delete
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
        </CardContent>
      </Card>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogTitle>Create API key</DialogTitle>
          <DialogDescription>Give keys the least access they need.</DialogDescription>
          <form
            noValidate
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const r = validated();
              if (!r.success) return setErrors(fieldErrors(r.error));
              setErrors({});
              setReauth(true);
            }}
          >
            <Field id="ak-label" label="Key name" error={errors.label}>
              {(a) => <Input {...a} maxLength={40} value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} />}
            </Field>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Permissions</legend>
              <CheckRow id="perm-read" checked disabled onChange={() => {}}>
                Read (balances, orders, history) - always on
              </CheckRow>
              <CheckRow id="perm-trade" checked={form.permissions.includes('trade')} onChange={(c) => togglePerm('trade', c)}>
                Trade (place and cancel orders)
              </CheckRow>
              <CheckRow id="perm-withdraw" checked={form.permissions.includes('withdraw')} onChange={(c) => togglePerm('withdraw', c)}>
                Withdraw (only to whitelisted addresses)
              </CheckRow>
            </fieldset>
            <Field id="ak-ips" label="IP allowlist" error={errors.ipAllowlist} hint="One per line or comma-separated. IPv4, IPv6 or CIDR. Required for trade/withdraw keys.">
              {(a) => <Textarea {...a} rows={3} className="font-mono text-xs" placeholder="203.0.113.10" value={form.ips} onChange={(e) => setForm((f) => ({ ...f, ips: e.target.value }))} />}
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreating(false)}>
                Cancel
              </Button>
              <Button type="submit">Continue</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ReauthDialog
        open={reauth}
        onOpenChange={setReauth}
        purpose="api_key_create"
        title="Confirm API key creation"
        onConfirmed={async (token) => {
          const r = validated();
          if (!r.success) return;
          const res = await api.account.createApiKey({ label: r.data.label, permissions: r.data.permissions, ipAllowlist: r.data.ipAllowlist }, token);
          setCreating(false);
          setForm({ label: '', permissions: ['read'], ips: '' });
          setCreated(res);
          void qc.invalidateQueries({ queryKey: qk.apiKeys });
        }}
      />

      <Dialog open={!!created} onOpenChange={(o) => !o && setCreated(null)}>
        <DialogContent onPointerDownOutside={(e) => e.preventDefault()}>
          <DialogTitle>Save your API secret now</DialogTitle>
          <DialogDescription>This is the only time the secret is shown. Store it in a password manager or secrets vault.</DialogDescription>
          {created && (
            <div className="mt-4 space-y-3 text-sm">
              <div>
                <Label>API key</Label>
                <div className="mt-1 flex gap-2">
                  <code className="flex-1 break-all rounded bg-muted px-2 py-1.5 font-mono text-xs">{created.apiKey}</code>
                  <CopyButton value={created.apiKey} />
                </div>
              </div>
              <div>
                <Label>API secret</Label>
                <div className="mt-1 flex gap-2">
                  <code className="flex-1 break-all rounded bg-muted px-2 py-1.5 font-mono text-xs">{created.apiSecret}</code>
                  <CopyButton value={created.apiSecret} />
                </div>
              </div>
              <Alert variant="warning">Never share your secret. NS Exchange staff will never ask for it.</Alert>
              <Button className="w-full" onClick={() => setCreated(null)}>
                I've saved it
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

const NOTIF_ROWS: { key: keyof NotificationSettings; label: string; channels: string[] }[] = [
  { key: 'loginAlerts', label: 'Every login', channels: ['email', 'sms'] },
  { key: 'newDeviceAlerts', label: 'Login from a new device', channels: ['email', 'sms'] },
  { key: 'depositWithdrawal', label: 'Deposits and withdrawals', channels: ['email', 'sms'] },
  { key: 'orderFills', label: 'Order fills', channels: ['email', 'push'] },
  { key: 'productUpdates', label: 'Product news and announcements', channels: ['email'] },
];

function NotificationsTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: qk.notifications, queryFn: api.account.notifications });
  const [draft, setDraft] = useState<NotificationSettings | null>(null);
  useEffect(() => {
    if (q.data) setDraft(q.data);
  }, [q.data]);
  const m = useMutation({ mutationFn: api.account.updateNotifications, onSuccess: (d) => qc.setQueryData(qk.notifications, d) });
  const securityLocked = (key: string, ch: string) => key === 'newDeviceAlerts' && ch === 'email';
  return (
    <Card>
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <CardDescription>New-device email alerts can't be turned off.</CardDescription>
      </CardHeader>
      <CardContent>
        <QueryState query={q} loading={<LoadingRows rows={5} />}>
          {() =>
            draft && (
              <>
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-2 font-medium">Alert</th>
                      {['email', 'sms', 'push'].map((c) => (
                        <th key={c} scope="col" className="py-2 text-center font-medium uppercase">
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {NOTIF_ROWS.map((r) => (
                      <tr key={r.key} className="border-t">
                        <td className="py-3">{r.label}</td>
                        {['email', 'sms', 'push'].map((ch) => (
                          <td key={ch} className="py-3 text-center">
                            {r.channels.includes(ch) ? (
                              <Switch
                                aria-label={`${r.label} by ${ch}`}
                                checked={(draft[r.key] as Record<string, boolean>)[ch]}
                                disabled={securityLocked(r.key, ch)}
                                onCheckedChange={(c) => setDraft((d) => d && { ...d, [r.key]: { ...(d[r.key] as object), [ch]: c } })}
                              />
                            ) : (
                              <span className="text-muted-foreground" aria-label="Not available">—</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {m.isSuccess && <Alert variant="success" className="mt-3">Preferences saved.</Alert>}
                {m.isError && <Alert variant="danger" className="mt-3">{errMsg(m.error, 'Could not save.')}</Alert>}
                <Button className="mt-4" loading={m.isPending} onClick={() => m.mutate(draft)}>
                  Save preferences
                </Button>
              </>
            )
          }
        </QueryState>
      </CardContent>
    </Card>
  );
}

function CloseTab() {
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reauth, setReauth] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const logout = useLogout();
  const navigate = useNavigate();
  if (done) {
    return (
      <Card className="p-6">
        <h2 className="text-xl font-bold">Closure request received</h2>
        <p className="mt-2 text-muted-foreground">Reference {done}. We'll email you within 3 working days. Records are kept for the period required under the PMLA.</p>
        <Button className="mt-4" variant="outline" onClick={async () => { await logout(); navigate('/'); }}>
          Log out
        </Button>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Request account closure</CardTitle>
        <CardDescription>Withdraw all funds and cancel open orders first. By law we must keep KYC and transaction records for at least 5 years after closure.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const errs: Record<string, string> = {};
            if (!reason) errs.reason = 'Select a reason.';
            if (!confirm) errs.confirm = 'Please confirm.';
            setErrors(errs);
            if (!Object.keys(errs).length) setReauth(true);
          }}
        >
          <Field id="close-reason" label="Reason" error={errors.reason}>
            {(a) => (
              <Select {...a} value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="">Select…</option>
                <option>I no longer trade crypto</option>
                <option>Fees are too high</option>
                <option>Missing features or coins</option>
                <option>Security or privacy concerns</option>
                <option>Other</option>
              </Select>
            )}
          </Field>
          <CheckRow id="close-confirm" checked={confirm} onChange={setConfirm} error={errors.confirm}>
            I understand closure is permanent and I have withdrawn all my funds.
          </CheckRow>
          <Button type="submit" variant="destructive">
            Request closure
          </Button>
        </form>
      </CardContent>
      <ReauthDialog
        open={reauth}
        onOpenChange={setReauth}
        purpose="account_closure"
        title="Confirm account closure"
        onConfirmed={async (token) => setDone((await api.account.requestClosure({ reason, reauthToken: token })).requestId)}
      />
    </Card>
  );
}
