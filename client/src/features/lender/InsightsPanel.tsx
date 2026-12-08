import {
  bandLabel,
  INCOME_BANDS,
  INCOME_BANDS_COARSE,
  STATES,
  ZONES,
  type StateCode,
  type Zone,
} from '@datashadow/shared';
import { Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SimpleBarChart, type BarDatum } from '../../components/SimpleBarChart';
import { Card } from '../../components/ui';
import { api, type LenderInsights, type RateEstimate } from '../../lib/api';

const INCOME_ORDER = [...INCOME_BANDS, ...INCOME_BANDS_COARSE].map((b) => b.id as string);

const pct = (x: number) => `${Math.round(x * 100)}%`;

function toData(counts: Record<string, number>, label: (k: string) => string, order?: string[]) {
  const keys = order ? order.filter((k) => k in counts) : Object.keys(counts).sort();
  return keys.map<BarDatum>((k) => ({ label: label(k), value: counts[k] ?? 0 }));
}

function regionLabel(code: string): string {
  if (code in STATES) return code;
  if (code in ZONES) return ZONES[code as Zone];
  return code === 'none' ? 'Unknown' : code;
}

function EstimateCard({ title, est }: { title: string; est: RateEstimate }) {
  return (
    <Card className="p-4">
      <h3 className="font-semibold text-slate-900">{title}</h3>
      {est.n === 0 ? (
        <p className="mt-2 text-sm text-slate-500">No answers yet.</p>
      ) : (
        <>
          <p className="mt-2 text-3xl font-semibold text-primary tabular-nums">
            {pct(est.estimate)}
          </p>
          <p className="text-sm text-slate-600 tabular-nums">
            95% range {pct(est.low)} to {pct(est.high)} · n = {est.n.toLocaleString('en-IN')}
          </p>
        </>
      )}
      <p className="mt-3 flex items-start gap-2 text-sm text-slate-600">
        <Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
        Estimated from randomized answers. No single applicant&rsquo;s answer is known.
      </p>
    </Card>
  );
}

function ChartCard({ title, data }: { title: string; data: BarDatum[] }) {
  return (
    <Card className="p-4">
      <h3 className="mb-2 font-semibold text-slate-900">{title}</h3>
      {data.length === 0 ? (
        <p className="text-sm text-slate-500">No applications yet.</p>
      ) : (
        <SimpleBarChart
          data={data}
          ariaLabel={`${title}: ${data.map((d) => `${d.label} ${d.value}`).join(', ')}`}
        />
      )}
    </Card>
  );
}

export function InsightsPanel({
  token,
  onError,
}: {
  token: string;
  onError: (err: unknown) => void;
}) {
  const [data, setData] = useState<LenderInsights | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .lenderInsights(token)
      .then((res) => !cancelled && setData(res))
      .catch((err: unknown) => !cancelled && onError(err));
    return () => {
      cancelled = true;
    };
  }, [token, onError]);

  if (!data) {
    return (
      <p className="text-sm text-slate-500" role="status">
        Loading insights…
      </p>
    );
  }

  const stateOrder = Object.keys(STATES) as StateCode[];
  return (
    <div className="space-y-4" aria-live="polite">
      <p className="text-sm text-slate-600">
        Across {data.total.toLocaleString('en-IN')} applications. Counts come from bands only.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        <EstimateCard title="Applicants who use tobacco" est={data.smokers} />
        <EstimateCard title="Applicants with existing loans" est={data.existingLoans} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Applications by income band"
          data={toData(data.byIncomeBand, bandLabel, INCOME_ORDER)}
        />
        <ChartCard
          title="Applications by region"
          data={toData(data.byRegion, regionLabel, [...stateOrder, ...Object.keys(ZONES), 'none'])}
        />
        <ChartCard
          title="Applications by cover risk tier"
          data={toData(data.byRiskTier, (k) => (k === 'none' ? 'No cover' : `Tier ${k}`))}
        />
        <ChartCard
          title="Applications by repayment record"
          data={toData(
            data.byRepayment,
            (k) => ({ clean: 'Clean', minor: 'Minor', major: 'Major' })[k] ?? k,
            ['clean', 'minor', 'major'],
          )}
        />
      </div>
    </div>
  );
}
