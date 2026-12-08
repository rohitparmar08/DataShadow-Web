import { PageHeader } from '../components/ui';
import { ApplyWizard } from '../features/apply/ApplyWizard';
import { usePageTitle } from '../lib/usePageTitle';

export function ApplyPage() {
  usePageTitle('Apply');
  return (
    <>
      <PageHeader title="Personal loan pre-check">
        See how much you can borrow, the rate and the EMI. Pick a persona from the Demo menu to fill
        the form.
      </PageHeader>
      <ApplyWizard />
    </>
  );
}
