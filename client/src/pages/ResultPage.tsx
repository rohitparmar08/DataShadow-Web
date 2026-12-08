import { formatInr } from '@datashadow/shared';
import { CircleCheck, CircleAlert, Info, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Card, PageHeader } from '../components/ui';
import { useApplication } from '../stores/application';
import { useLocalResults } from '../stores/localResults';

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

export function ResultPage() {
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

  const { response } = result;
  const { offer } = response;

  return (
    <div aria-live="polite">
      <PageHeader title="Your offer">
        Pre-check for {result.applicantName} · reference{' '}
        <span className="font-mono">{response.publicId}</span>
      </PageHeader>

      {response.blocklistStatus === 'REVIEW' && (
        <div
          className="mb-4 flex items-start gap-3 rounded-card border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-warning"
          role="status"
        >
          <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            <strong className="font-semibold">Needs manual review.</strong> Your PAN matched an
            entry the lender checks by hand. The offer below is still indicative.
          </p>
        </div>
      )}

      {!offer.eligible ? (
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
      ) : (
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
        </Card>
      )}

      {response.verifiedIncome !== null && response.verifiedIncome !== result.declaredIncome && (
        <Card className="mt-4 p-4">
          <div className="flex items-start gap-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <p className="text-slate-700">
              You declared {formatInr(result.declaredIncome)} a month; your statement shows{' '}
              {formatInr(response.verifiedIncome)}.{' '}
              {response.incomeMismatch
                ? 'That gap is more than 20%, so the verified figure was used.'
                : 'The verified figure was used.'}
              {statement.state === 'done' &&
                ` (${statement.analysis.monthsCovered} months of transactions.)`}
            </p>
          </div>
        </Card>
      )}

      <div className="mt-6 flex gap-3">
        <Link
          to="/"
          className="inline-flex h-10 items-center rounded-[8px] border border-slate-300 bg-white px-4 font-medium text-slate-800 transition-colors duration-150 hover:bg-slate-50"
        >
          Edit answers
        </Link>
      </div>
    </div>
  );
}
