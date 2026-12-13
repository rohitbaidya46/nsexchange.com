import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, FileUp, MapPin, ShieldCheck } from 'lucide-react';
import { api } from '@/api';
import { isApiError } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { IncomeRange, KycState, LocationConsentResponse, Occupation, PanVerifyResponse, PennyDropResponse, SecondIdType } from '@/api/types';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert, RadioCard, RadioGroup } from '@/components/ui/misc';
import { maskLast4 } from '@/lib/mask';
import { fieldErrors } from '@/features/auth/schemas';
import { CheckRow } from '@/features/auth/SignupPage';
import { bankSchema, INCOME_RANGES, OCCUPATIONS, PASSPORT_RE, panSchema, validateUpload, VOTER_RE } from './schemas';
import { runLivenessSdk } from './vendor';

const errMsg = (e: unknown, fallback: string) => (isApiError(e) ? e.message : fallback);

function useRefreshKyc() {
  const qc = useQueryClient();
  return (state?: KycState) => {
    if (state) qc.setQueryData(qk.kyc, state);
    void qc.invalidateQueries({ queryKey: qk.kyc });
    void qc.invalidateQueries({ queryKey: qk.me });
  };
}

export function StepShell({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby="kyc-step-title" className="space-y-4">
      <div>
        <h2 id="kyc-step-title" className="text-xl font-semibold">
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/* ---------------------------------- PAN ---------------------------------- */
export function PanStep() {
  const refresh = useRefreshKyc();
  const [v, setV] = useState({ pan: '', name: '', dob: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PanVerifyResponse | null>(null);
  const m = useMutation({ mutationFn: api.kyc.verifyPan, onSuccess: setResult });
  return (
    <StepShell title="Verify your PAN" description="PAN is mandatory for every account. We verify it with the Income Tax Department.">
      {result ? (
        <div className="space-y-4">
          <Alert variant="success" title="PAN verified">
            <p>
              Name on PAN: <strong>{result.nameOnPan}</strong>
            </p>
            <p>PAN: {maskLast4(v.pan.toUpperCase())}</p>
          </Alert>
          <Button onClick={() => refresh()}>Continue</Button>
        </div>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const r = panSchema.safeParse(v);
            if (!r.success) return setErrors(fieldErrors(r.error));
            setErrors({});
            m.mutate(r.data);
          }}
        >
          <Field id="pan" label="PAN" error={errors.pan} hint="10 characters, e.g. ABCDE1234F">
            {(a) => <Input {...a} autoComplete="off" maxLength={10} className="font-mono uppercase" value={v.pan} onChange={(e) => setV((s) => ({ ...s, pan: e.target.value.toUpperCase() }))} />}
          </Field>
          <Field id="pan-name" label="Full name as on PAN" error={errors.name}>
            {(a) => <Input {...a} autoComplete="name" value={v.name} onChange={(e) => setV((s) => ({ ...s, name: e.target.value }))} />}
          </Field>
          <Field id="pan-dob" label="Date of birth" error={errors.dob}>
            {(a) => <Input {...a} type="date" autoComplete="bday" max={new Date().toISOString().slice(0, 10)} value={v.dob} onChange={(e) => setV((s) => ({ ...s, dob: e.target.value }))} />}
          </Field>
          {m.isError && <Alert variant="danger">{errMsg(m.error, 'Could not verify PAN.')}</Alert>}
          <Button type="submit" loading={m.isPending}>
            Verify PAN
          </Button>
        </form>
      )}
    </StepShell>
  );
}

/* ------------------------------- Second ID -------------------------------- */
function FilePicker({ id, label, file, onFile, error }: { id: string; label: string; file: File | null; onFile: (f: File | null) => void; error?: string }) {
  return (
    <Field id={id} label={label} error={error} hint="JPG, PNG or PDF, up to 5 MB">
      {(a) => (
        <label htmlFor={id} className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-input p-3 text-sm hover:bg-muted">
          <FileUp className="h-5 w-5 text-muted-foreground" aria-hidden />
          <span className="truncate">{file ? file.name : 'Choose a file or take a photo'}</span>
          <input {...a} type="file" accept="image/jpeg,image/png,application/pdf" capture="environment" className="sr-only" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
        </label>
      )}
    </Field>
  );
}

export function SecondIdStep() {
  const refresh = useRefreshKyc();
  const [type, setType] = useState<SecondIdType>('aadhaar_digilocker');
  const [number, setNumber] = useState('');
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string>();

  const startDigiLocker = async () => {
    setBusy(true);
    setFormError(undefined);
    try {
      const { redirectUrl } = await api.kyc.digilockerStart();
      window.location.assign(redirectUrl);
    } catch (e) {
      setFormError(errMsg(e, 'Could not open DigiLocker.'));
      setBusy(false);
    }
  };

  const submitDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = number.trim().toUpperCase().replace(/\s/g, '');
    const errs: Record<string, string> = {};
    if (type === 'passport' && !PASSPORT_RE.test(n)) errs.number = 'Enter a valid passport number, e.g. A1234567.';
    if (type === 'voter_id' && !VOTER_RE.test(n)) errs.number = 'Enter a valid EPIC number, e.g. ABC1234567.';
    const fe = validateUpload(front);
    const be = validateUpload(back);
    if (fe) errs.front = fe;
    if (be) errs.back = be;
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setFormError(undefined);
    try {
      const [f, b] = await Promise.all([api.kyc.upload(front!, `${type}_front`), api.kyc.upload(back!, `${type}_back`)]);
      refresh(await api.kyc.submitSecondId({ type: type as 'passport' | 'voter_id', number: n, frontImageId: f.fileId, backImageId: b.fileId }));
    } catch (err) {
      setFormError(errMsg(err, 'Upload failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StepShell title="Add a second ID" description="Choose one. Aadhaar via DigiLocker is the fastest: we never see or store your full Aadhaar number.">
      <RadioGroup value={type} onValueChange={(v) => setType(v as SecondIdType)} aria-label="Second ID type" className="sm:grid-cols-3">
        <RadioCard value="aadhaar_digilocker" title="Aadhaar via DigiLocker" description="Recommended · instant" />
        <RadioCard value="passport" title="Passport" description="Upload front and back" />
        <RadioCard value="voter_id" title="Voter ID" description="Upload front and back" />
      </RadioGroup>
      {type === 'aadhaar_digilocker' ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">You'll be taken to DigiLocker to sign in and consent to share your Aadhaar (masked) with NS Exchange, then brought back here.</p>
          {formError && <Alert variant="danger">{formError}</Alert>}
          <Button onClick={startDigiLocker} loading={busy}>
            Continue with DigiLocker
          </Button>
        </div>
      ) : (
        <form noValidate onSubmit={submitDoc} className="space-y-4">
          <Field id="doc-number" label={type === 'passport' ? 'Passport number' : 'EPIC (Voter ID) number'} error={errors.number}>
            {(a) => <Input {...a} autoComplete="off" className="font-mono uppercase" maxLength={12} value={number} onChange={(e) => setNumber(e.target.value)} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <FilePicker id="doc-front" label="Front side" file={front} onFile={setFront} error={errors.front} />
            <FilePicker id="doc-back" label="Back side" file={back} onFile={setBack} error={errors.back} />
          </div>
          {formError && <Alert variant="danger">{formError}</Alert>}
          <Button type="submit" loading={busy}>
            Upload and continue
          </Button>
        </form>
      )}
    </StepShell>
  );
}

/* ------------------------------ Selfie/liveness ------------------------------ */
export function SelfieStep() {
  const refresh = useRefreshKyc();
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'idle' | 'running' | 'checking' | 'failed'>('idle');
  const [message, setMessage] = useState<string>();
  const start = async () => {
    setMessage(undefined);
    setState('running');
    try {
      const session = await api.kyc.livenessSession();
      const sdk = await runLivenessSdk({ container: box.current!, vendorToken: session.vendorToken });
      if (!sdk.completed) {
        setState('failed');
        setMessage('We could not access your camera. Allow camera access in your browser settings and try again.');
        return;
      }
      setState('checking');
      const result = await api.kyc.livenessResult(session.sessionId);
      if (result.passed) refresh();
      else {
        setState('failed');
        setMessage(result.reason ?? 'Liveness check failed. Make sure your face is well lit and fully visible.');
      }
    } catch (e) {
      setState('failed');
      setMessage(errMsg(e, 'Liveness check failed. Please try again.'));
    }
  };
  return (
    <StepShell title="Take a live selfie" description="A quick video check confirms it's really you. Remove glasses and caps, and face a light source.">
      <div ref={box} className="flex aspect-[4/3] w-full max-w-sm items-center justify-center overflow-hidden rounded-lg border bg-muted" aria-live="polite">
        {state === 'idle' && <Camera className="h-10 w-10 text-muted-foreground" aria-hidden />}
        {state === 'checking' && <p className="text-sm">Checking…</p>}
      </div>
      <p className="text-xs text-muted-foreground">Liveness is provided by our verification partner [KYC vendor]. Images are used only for identity verification.</p>
      {message && <Alert variant="danger">{message}</Alert>}
      <Button onClick={start} loading={state === 'running' || state === 'checking'}>
        {state === 'failed' ? 'Try again' : 'Start liveness check'}
      </Button>
    </StepShell>
  );
}

/* ----------------------------- Location & IP ----------------------------- */
function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('unsupported'));
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60_000 });
  });
}

export function LocationStep() {
  const refresh = useRefreshKyc();
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [captured, setCaptured] = useState<LocationConsentResponse | null>(null);
  const submit = async () => {
    if (!consent) return setError('Please give consent to continue.');
    setBusy(true);
    setError(undefined);
    let lat: number | null = null;
    let lng: number | null = null;
    let acc: number | null = null;
    let reason: string | undefined;
    try {
      const pos = await getPosition();
      lat = pos.coords.latitude;
      lng = pos.coords.longitude;
      acc = pos.coords.accuracy;
    } catch (e) {
      reason = (e as GeolocationPositionError)?.code === 1 ? 'permission_denied' : 'unavailable';
    }
    try {
      setCaptured(await api.kyc.location({ consent: true, latitude: lat, longitude: lng, accuracyM: acc, unavailableReason: reason }));
      if (reason) setError('We could not read your device location, so we recorded your IP-based location instead. Our team may ask for more details.');
    } catch (e) {
      setError(errMsg(e, 'Could not save your location.'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <StepShell title="Location and IP address" description="Indian AML rules require us to record where you are when you complete KYC.">
      {captured ? (
        <div className="space-y-3">
          <Alert variant="success" title="Location recorded">
            IP address {captured.ip}
            {captured.city ? ` · ${captured.city}, ${captured.country}` : ''}
          </Alert>
          {error && <Alert variant="warning">{error}</Alert>}
          <Button onClick={() => refresh()}>Continue</Button>
        </div>
      ) : (
        <>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li className="flex gap-2">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden /> Your device's approximate GPS location, captured once now.
            </li>
            <li className="flex gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden /> Your IP address, recorded by our servers.
            </li>
          </ul>
          <CheckRow id="loc-consent" checked={consent} onChange={(c) => { setConsent(c); setError(undefined); }} error={!captured ? error : undefined}>
            I consent to NS Exchange capturing my geolocation and IP address for KYC verification, as described in the Privacy Policy.
          </CheckRow>
          <Button onClick={submit} loading={busy}>
            Share location
          </Button>
        </>
      )}
    </StepShell>
  );
}

/* ------------------------------- Profile ------------------------------- */
export function ProfileStep() {
  const refresh = useRefreshKyc();
  const [occupation, setOccupation] = useState('');
  const [income, setIncome] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const m = useMutation({ mutationFn: api.kyc.profile, onSuccess: refresh });
  return (
    <StepShell title="Occupation and income" description="Required for risk profiling under the PMLA.">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const errs: Record<string, string> = {};
          if (!occupation) errs.occupation = 'Select your occupation.';
          if (!income) errs.income = 'Select your annual income range.';
          setErrors(errs);
          if (!Object.keys(errs).length) m.mutate({ occupation: occupation as Occupation, incomeRange: income as IncomeRange });
        }}
      >
        <Field id="occ" label="Occupation" error={errors.occupation}>
          {(a) => (
            <Select {...a} value={occupation} onChange={(e) => setOccupation(e.target.value)}>
              <option value="">Select…</option>
              {OCCUPATIONS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field id="income" label="Annual income" error={errors.income}>
          {(a) => (
            <Select {...a} value={income} onChange={(e) => setIncome(e.target.value)}>
              <option value="">Select…</option>
              {INCOME_RANGES.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {m.isError && <Alert variant="danger">{errMsg(m.error, 'Could not save.')}</Alert>}
        <Button type="submit" loading={m.isPending}>
          Save and continue
        </Button>
      </form>
    </StepShell>
  );
}

/* ------------------------------ Bank (penny drop) ------------------------------ */
export function BankStep() {
  const refresh = useRefreshKyc();
  const [v, setV] = useState({ accountNumber: '', confirmAccountNumber: '', ifsc: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<PennyDropResponse | null>(null);
  const m = useMutation({ mutationFn: api.kyc.pennyDrop, onSuccess: setResult });

  if (result) {
    return (
      <StepShell title="Bank account verification">
        <div className="space-y-3 rounded-lg border p-4 text-sm">
          <p>
            We sent ₹1 to <strong>{result.account.bankName}</strong> account {maskLast4(v.accountNumber)} ({result.account.ifsc}).
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted-foreground">Name at bank</dt>
            <dd className="font-semibold">{result.nameAtBank}</dd>
            <dt className="text-muted-foreground">Name on PAN</dt>
            <dd className="font-semibold">{result.nameOnPan}</dd>
            <dt className="text-muted-foreground">Name match</dt>
            <dd className={result.matched ? 'font-semibold text-up' : 'font-semibold text-down'}>
              {result.matched ? `Matched (${result.matchScore}%)` : `Not matched (${result.matchScore}%)`}
            </dd>
          </dl>
        </div>
        {result.matched ? (
          <Button onClick={() => refresh()}>
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Continue
          </Button>
        ) : (
          <>
            <Alert variant="danger" title="This account isn't in your name">
              Add a bank account held in the same name as your PAN. Joint accounts must have you as the primary holder.
            </Alert>
            <Button variant="outline" onClick={() => { setResult(null); setV({ accountNumber: '', confirmAccountNumber: '', ifsc: '' }); }}>
              Use a different account
            </Button>
          </>
        )}
      </StepShell>
    );
  }

  return (
    <StepShell title="Link your bank account" description="We'll deposit ₹1 to confirm the account is yours (penny drop). INR deposits and withdrawals are only allowed with this account.">
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          const r = bankSchema.safeParse(v);
          if (!r.success) return setErrors(fieldErrors(r.error));
          setErrors({});
          m.mutate({ accountNumber: r.data.accountNumber, ifsc: r.data.ifsc });
        }}
      >
        <Field id="acc" label="Account number" error={errors.accountNumber}>
          {(a) => <Input {...a} inputMode="numeric" autoComplete="off" type="password" value={v.accountNumber} onChange={(e) => setV((s) => ({ ...s, accountNumber: e.target.value.replace(/\D/g, '') }))} />}
        </Field>
        <Field id="acc2" label="Confirm account number" error={errors.confirmAccountNumber}>
          {(a) => <Input {...a} inputMode="numeric" autoComplete="off" value={v.confirmAccountNumber} onPaste={(e) => e.preventDefault()} onChange={(e) => setV((s) => ({ ...s, confirmAccountNumber: e.target.value.replace(/\D/g, '') }))} />}
        </Field>
        <Field id="ifsc" label="IFSC" error={errors.ifsc}>
          {(a) => <Input {...a} autoComplete="off" maxLength={11} className="font-mono uppercase" value={v.ifsc} onChange={(e) => setV((s) => ({ ...s, ifsc: e.target.value.toUpperCase() }))} />}
        </Field>
        {m.isError && <Alert variant="danger">{errMsg(m.error, 'Verification failed.')}</Alert>}
        <Button type="submit" loading={m.isPending}>
          Verify bank account
        </Button>
      </form>
    </StepShell>
  );
}

/* ------------------------------ Review ------------------------------ */
export function ReviewStep({ kyc }: { kyc: KycState }) {
  const refresh = useRefreshKyc();
  const [declare, setDeclare] = useState(false);
  const [err, setErr] = useState<string>();
  const m = useMutation({ mutationFn: api.kyc.submit, onSuccess: refresh });
  const idLabel = { aadhaar_digilocker: 'Aadhaar (DigiLocker)', passport: 'Passport', voter_id: 'Voter ID' };
  return (
    <StepShell title="Review and submit">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-lg border p-4 text-sm">
        <dt className="text-muted-foreground">PAN</dt>
        <dd>{kyc.pan ? `${'•'.repeat(6)}${kyc.pan.last4} · ${kyc.pan.nameOnPan}` : '—'}</dd>
        <dt className="text-muted-foreground">Second ID</dt>
        <dd>{kyc.secondId ? `${idLabel[kyc.secondId.type]} ending ${kyc.secondId.last4}` : '—'}</dd>
        <dt className="text-muted-foreground">Selfie</dt>
        <dd>Liveness passed</dd>
        <dt className="text-muted-foreground">Bank</dt>
        <dd>{kyc.bank ? `${kyc.bank.bankName} ••••${kyc.bank.accountLast4}` : '—'}</dd>
      </dl>
      <CheckRow id="declare" checked={declare} onChange={(c) => { setDeclare(c); setErr(undefined); }} error={err}>
        I declare that the information provided is true, that I am not acting on behalf of someone else, and that I am not a politically exposed person (or I have told NS Exchange if I am).
      </CheckRow>
      {m.isError && <Alert variant="danger">{errMsg(m.error, 'Could not submit.')}</Alert>}
      <Button onClick={() => (declare ? m.mutate() : setErr('Please confirm the declaration.'))} loading={m.isPending}>
        Submit for verification
      </Button>
    </StepShell>
  );
}
