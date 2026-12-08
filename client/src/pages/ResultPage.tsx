import { formatInr, MODE_LABELS, type Offer } from '@datashadow/shared';
import {
  ArrowRightLeft,
  CircleAlert,
  CircleCheck,
  Clock,
  Hash,
  Info,
  Lock,
  RefreshCw,
  Scale,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, PageHeader } from '../components/ui';
import { submitToLender, type DsResult } from '../features/precheck/runPreCheck';
import { ApiError, NetworkUnavailableError, PiiBlockedError } from '../lib/api';
import { ageLabel } from '../lib/rateCard';
import { useApplication } from '../stores/application';
import { useClassification } from '../stores/classification';
import { useDevice } from '../stores/device';
import { useLocalResults } from '../stores/localResults';
import { isEffectivelyOnline } from '../stores/network';
import { usePageTitle } from '../lib/usePageTitle';

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="text-slate-600">{label}</dt>
      <dd
        className={
          strong ? 'text-lg font-semibold text-slate-900 tabular-nums' : 'font-medium tabular-nums'
        }
      >
        {value}
      </dd>
    </div>
  );
}

function ReviewBanner() {
  return (
    <div
      className="mb-4 flex items-start gap-3 rounded-card border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning"
      role="status"
    >
      <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        <strong className="font-semibold">Needs manual review.</strong> Your PAN matched an entry
        the lender checks by hand. The offer below is still indicative.
      </p>
    </div>
  );
}

function OfferCard({ offer, children }: { offer: Offer; children?: React.ReactNode }) {
  if (!offer.eligible) {
    return (
      <Card className="p-6">
        <div className="flex items-center gap-2 text-danger">
          <CircleAlert className="size-5" aria-hidden />
          <h2 className="text-lg font-semibold">Not eligible right now</h2>
        </div>
        <ul className="mt-3 list-disc pl-5 text-slate-700">
          {offer.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </Card>
    );
  }
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600">You can borrow</p>
          <p className="text-3xl font-semibold tracking-tight text-primary tabular-nums">
            {formatInr(offer.eligibleAmount)}
          </p>
        </div>
        {offer.fullyEligible ? (
          <Badge tone="success">
            <CircleCheck className="size-3.5" aria-hidden />
            Full amount eligible
          </Badge>
        ) : (
          <Badge tone="warning">You asked for {formatInr(offer.requestedAmount)}</Badge>
        )}
      </div>
      <dl className="mt-5 divide-y divide-slate-100 border-t border-slate-200">
        <Row label="Interest rate" value={`${offer.annualRatePct.toFixed(2)}% a year`} strong />
        <Row label="EMI" value={`${formatInr(offer.emi)} / month`} strong />
        <Row label="Tenure" value={`${offer.tenureMonths} months`} />
        <Row label="Processing fee" value={formatInr(offer.processingFee)} />
        {offer.coverPremium !== null && (
          <Row label="Loan cover premium (one time)" value={formatInr(offer.coverPremium)} />
        )}
        <Row label="Total payable" value={formatInr(offer.totalPayable)} />
      </dl>
      {offer.adjustmentsApplied.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-medium text-slate-700">Pricing adjustments</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {offer.adjustmentsApplied.map((a) => (
              <li key={`${a.kind}-${a.key}`}>
                <Badge tone={a.rateDeltaBps <= 0 ? 'success' : 'neutral'}>
                  {a.label} {a.rateDeltaBps > 0 ? '+' : ''}
                  {(a.rateDeltaBps / 100).toFixed(2)}%
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
      {children}
    </Card>
  );
}

function IncomeNote({
  declared,
  verified,
  mismatch,
  months,
}: {
  declared: number;
  verified: number | null;
  mismatch: boolean;
  months: number | null;
}) {
  if (verified === null || verified === declared) return null;
  return (
    <Card className="mt-4 p-4">
      <div className="flex items-start gap-3 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <p className="text-slate-700">
          You declared {formatInr(declared)} a month; your statement shows {formatInr(verified)}.{' '}
          {mismatch
            ? 'That gap is more than 20%, so the verified figure was used.'
            : 'The verified figure was used.'}
          {months !== null && ` (${months} months of transactions.)`}
        </p>
      </div>
    </Card>
  );
}

function ParityBadge({ ds }: { ds: DsResult }) {
  if (ds.mode === 'BALANCED') {
    return (
      <Badge tone="success" className="mt-4">
        <Scale className="size-3.5" aria-hidden />
        Same result as Traditional
      </Badge>
    );
  }
  return (
    <Badge tone="warning" className="mt-4">
      <Scale className="size-3.5" aria-hidden />
      Strict uses wider bands, so this offer may be a little more conservative
    </Badge>
  );
}

function HowWorkedOut({ ds }: { ds: DsResult }) {
  const ruleLine = ds.ruleId
    ? `The server sent rule ${shortRule(ds.ruleId)} for your bands, not your numbers.`
    : ds.pricing === 'INDICATIVE'
      ? 'Offline, so the cached public rate card was used. The live quote is queued with your bands.'
      : ds.pricing === 'NONE'
        ? 'Offline and no rate card cached yet, so pricing waits for the connection.'
        : 'Your bands fall outside the lending rules, so no rule was needed.';
  const lookupLine =
    ds.blocklistStatus === 'PENDING'
      ? "Blocklist check: pending, will check when you're back online."
      : `Blocklist checked by private lookup: ${
          ds.blocklistStatus === 'REVIEW' ? 'needs review' : 'clear'
        }.`;
  const lines = [
    { icon: ArrowRightLeft, text: ruleLine },
    { icon: Lock, text: 'Your browser applied your exact income and EMIs to that rule.' },
    { icon: Hash, text: lookupLine },
  ];
  return (
    <Card className="mt-4 p-4">
      <h2 className="mb-2 font-semibold text-slate-900">How this was worked out</h2>
      <ul className="space-y-1.5 text-sm text-slate-700">
        {lines.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2">
            <Icon className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            {text}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function shortRule(ruleId: string): string {
  return ruleId.split('|').slice(0, 5).join(' · ');
}

function TenureTable({
  tenure,
  current,
}: {
  tenure: NonNullable<DsResult['tenure']>;
  current: number;
}) {
  return (
    <Card className="mt-4 overflow-x-auto" as="div">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
        <h2 className="font-semibold text-slate-900">Compare tenures</h2>
        <Badge tone={tenure.approximate ? 'warning' : 'success'}>
          {tenure.approximate ? 'Approximate, worked out on the server' : 'Exact, worked out here'}
        </Badge>
      </div>
      <table className="mt-2 w-full text-left text-sm">
        <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
          <tr>
            <th className="px-4 py-2 font-medium">Tenure</th>
            <th className="px-4 py-2 text-right font-medium">EMI</th>
            <th className="px-4 py-2 text-right font-medium">Total of EMIs</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 tabular-nums">
          {tenure.rows.map((r) => (
            <tr key={r.tenureMonths} className={r.tenureMonths === current ? 'bg-accent/5' : ''}>
              <td className="px-4 py-2">
                {r.tenureMonths} months{r.tenureMonths === current ? ' (chosen)' : ''}
              </td>
              <td className="px-4 py-2 text-right">{formatInr(r.emi)}</td>
              <td className="px-4 py-2 text-right">{formatInr(r.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function SendToLender({
  ds,
  submittedId,
  submitQueued,
}: {
  ds: DsResult;
  submittedId: string | null;
  submitQueued: boolean;
}) {
  const setSubmitted = useApplication((s) => s.setSubmitted);
  const setSubmitQueued = useApplication((s) => s.setSubmitQueued);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!ds.offer?.eligible) return null;
  if (!ds.submit) {
    return (
      <Card className="mt-4 p-4">
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Clock className="size-4" aria-hidden />
          Sending to the lender opens once the live quote and the PAN check are in.
        </p>
      </Card>
    );
  }
  const submit = ds.submit;

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const out = await submitToLender(
        submit,
        {
          mode: ds.mode,
          classifications: useClassification.getState().fields,
          online: isEffectivelyOnline(),
          lowEnd: useDevice.getState().lowEnd,
        },
        ds.runId,
      );
      if ('publicId' in out) setSubmitted(out.publicId, ds.runId);
      else setSubmitQueued(ds.runId);
    } catch (err) {
      setError(
        err instanceof ApiError ||
          err instanceof NetworkUnavailableError ||
          err instanceof PiiBlockedError ||
          err instanceof Error
          ? err.message
          : 'Something went wrong.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="mt-4 p-4">
      {submittedId ? (
        <p className="flex items-center gap-2 text-sm text-success" role="status">
          <CircleCheck className="size-4" aria-hidden />
          Sent to the lender. Reference <span className="font-mono">{submittedId}</span>
        </p>
      ) : submitQueued ? (
        <p className="flex items-center gap-2 text-sm text-warning" role="status">
          <Clock className="size-4" aria-hidden />
          Queued with transformed data only. It sends when you're back online.
        </p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-700">
            The lender gets your bands, a random token for your PAN and this offer summary.
          </p>
          <Button onClick={() => void send()} disabled={busy}>
            <Send className="size-4" aria-hidden />
            {busy ? 'Sending…' : 'Send pre-check to lender'}
          </Button>
        </div>
      )}
      {error && (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </Card>
  );
}

export function ResultPage() {
  usePageTitle('Your offer');
  const result = useApplication((s) => s.result);
  const statement = useLocalResults((s) => s.statement);

  if (!result) {
    return (
      <>
        <PageHeader title="Your offer" />
        <Card className="p-6">
          <p className="text-slate-600">There’s no result yet. Fill in the application first.</p>
          <Link
            to="/"
            className="mt-3 inline-block font-medium text-primary underline underline-offset-2"
          >
            Go to the application
          </Link>
        </Card>
      </>
    );
  }

  const editLink = (
    <div className="mt-6 flex gap-3">
      <Link
        to="/"
        className="inline-flex h-10 items-center rounded-[8px] border border-slate-300 bg-white px-4 font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-50"
      >
        Edit answers
      </Link>
    </div>
  );

  if (result.mode === 'TRADITIONAL') {
    const { response } = result;
    return (
      <div aria-live="polite">
        <PageHeader title="Your offer">
          Pre-check for {result.applicantName} · reference{' '}
          <span className="font-mono">{response.publicId}</span>
        </PageHeader>
        {response.blocklistStatus === 'REVIEW' && <ReviewBanner />}
        <OfferCard offer={response.offer} />
        <IncomeNote
          declared={result.declaredIncome}
          verified={response.verifiedIncome}
          mismatch={response.incomeMismatch}
          months={statement.state === 'done' ? statement.analysis.monthsCovered : null}
        />
        {editLink}
      </div>
    );
  }

  const { ds } = result;
  return (
    <div aria-live="polite">
      <PageHeader title="Your offer">
        Pre-check for {result.applicantName} · {MODE_LABELS[ds.mode]} mode
      </PageHeader>
      {ds.blocklistStatus === 'REVIEW' && <ReviewBanner />}
      {ds.liveUpdate && <LiveUpdateNotice update={ds.liveUpdate} />}
      {ds.offer ? (
        <OfferCard offer={ds.offer}>
          {ds.pricing === 'INDICATIVE' && ds.rateCard ? (
            <Badge tone="warning" className="mt-4">
              <Clock className="size-3.5" aria-hidden />
              Indicative · offline · rate card v{ds.rateCard.version} from{' '}
              {ageLabel(ds.rateCard.fetchedAt)}
            </Badge>
          ) : (
            <ParityBadge ds={ds} />
          )}
        </OfferCard>
      ) : (
        <Card className="p-6">
          <div className="flex items-center gap-2 text-warning">
            <Clock className="size-5" aria-hidden />
            <h2 className="text-lg font-semibold">Pricing needs one online visit</h2>
          </div>
          <p className="mt-2 text-slate-700">
            No rate card is cached on this device yet, so an indicative offer isn't possible. Your
            local analysis still ran, and the live quote is queued for when you're back online.
          </p>
        </Card>
      )}
      <HowWorkedOut ds={ds} />
      <IncomeNote
        declared={result.declaredIncome}
        verified={ds.verifiedIncome}
        mismatch={ds.incomeMismatch}
        months={ds.monthsCovered}
      />
      {ds.tenure && ds.offer && <TenureTable tenure={ds.tenure} current={ds.offer.tenureMonths} />}
      <SendToLender ds={ds} submittedId={result.submittedId} submitQueued={result.submitQueued} />
      {editLink}
    </div>
  );
}

function LiveUpdateNotice({ update }: { update: NonNullable<DsResult['liveUpdate']> }) {
  const changed = update.previousRatePct !== null && update.previousRatePct !== update.newRatePct;
  return (
    <div
      className="mb-4 flex items-start gap-3 rounded-card border border-success/40 bg-success-soft px-4 py-3 text-sm text-success"
      role="status"
    >
      <RefreshCw className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        <strong className="font-semibold">Updated with the live quote.</strong>{' '}
        {changed
          ? `The rate moved from ${update.previousRatePct!.toFixed(2)}% to ${update.newRatePct.toFixed(2)}% once the server-only adjustments were applied.`
          : 'The rate matches the indicative one.'}
      </p>
    </div>
  );
}
