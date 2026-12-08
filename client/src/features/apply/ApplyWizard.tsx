import { FORM_STEPS } from '@datashadow/shared';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../../components/ui';
import { ApiError, api, NetworkUnavailableError, PiiBlockedError } from '../../lib/api';
import { useApplication } from '../../stores/application';
import { useClassification } from '../../stores/classification';
import { useDevice } from '../../stores/device';
import { useModeStore } from '../../stores/mode';
import { isEffectivelyOnline } from '../../stores/network';
import { PreCheckError, runPreCheck } from '../precheck/runPreCheck';
import { CoverStep } from './CoverStep';
import { IdentityStep } from './IdentityStep';
import { IncomeStep } from './IncomeStep';
import { LoanStep } from './LoanStep';
import { Progress } from './Progress';
import {
  buildProfile,
  type CoverValues,
  type IdentityValues,
  type IncomeValues,
  type LoanValues,
} from './schemas';

export function ApplyWizard() {
  const app = useApplication();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = FORM_STEPS.find((s) => s.step === app.step)?.title ?? '';

  const submit = async (cover: CoverValues) => {
    app.saveCover(cover);
    setError(null);
    let profile;
    try {
      profile = buildProfile(
        app.identity as IdentityValues,
        app.income as IncomeValues,
        app.loan as LoanValues,
        cover,
      );
    } catch {
      setError('Some earlier answers are missing. Go back and check each step.');
      return;
    }
    setBusy(true);
    const mode = useModeStore.getState().mode;
    const statementText = app.statement?.text ?? null;
    try {
      if (mode === 'TRADITIONAL') {
        const response = await api.traditionalPrecheck(profile, statementText);
        app.setResult({
          mode,
          response,
          declaredIncome: profile.monthlyIncome,
          applicantName: profile.fullName,
        });
      } else {
        const ds = await runPreCheck({
          mode,
          profile,
          statementText,
          classifications: useClassification.getState().fields,
          online: isEffectivelyOnline(),
          lowEnd: useDevice.getState().lowEnd,
        });
        app.setResult({
          mode,
          ds,
          declaredIncome: profile.monthlyIncome,
          applicantName: profile.fullName,
          submittedId: null,
          submitQueued: false,
        });
      }
      navigate('/result');
    } catch (err) {
      if (
        err instanceof NetworkUnavailableError ||
        err instanceof ApiError ||
        err instanceof PiiBlockedError ||
        err instanceof PreCheckError
      ) {
        setError(err.message);
      } else setError('Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <Progress current={app.step} />
      <h2 className="mb-4 text-lg font-semibold text-slate-900">{title}</h2>
      <div key={`${app.formKey}-${app.step}`}>
        {app.step === 1 && (
          <IdentityStep
            defaults={app.identity}
            onNext={(v) => {
              app.saveIdentity(v);
              app.setStep(2);
            }}
          />
        )}
        {app.step === 2 && (
          <IncomeStep
            defaults={app.income}
            onBack={() => app.setStep(1)}
            onNext={(v) => {
              app.saveIncome(v);
              app.setStep(3);
            }}
          />
        )}
        {app.step === 3 && (
          <LoanStep
            defaults={app.loan}
            onBack={() => app.setStep(2)}
            onNext={(v) => {
              app.saveLoan(v);
              app.setStep(4);
            }}
          />
        )}
        {app.step === 4 && (
          <CoverStep
            defaults={app.cover}
            busy={busy}
            onBack={() => app.setStep(3)}
            onSubmit={(v) => void submit(v)}
          />
        )}
      </div>
      {error && (
        <p
          className="mt-4 flex items-center gap-2 rounded-[8px] bg-danger-soft px-3 py-2 text-sm text-danger"
          role="alert"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </Card>
  );
}
