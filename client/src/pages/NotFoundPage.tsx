import { Link } from 'react-router-dom';
import { Card, PageHeader } from '../components/ui';
import { usePageTitle } from '../lib/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <>
      <PageHeader title="Page not found">That link doesn’t go anywhere.</PageHeader>
      <Card className="p-6">
        <Link to="/" className="font-medium text-primary underline underline-offset-2">
          Back to the application
        </Link>
      </Card>
    </>
  );
}
