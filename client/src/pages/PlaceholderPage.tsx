import { Card, PageHeader } from '../components/ui';

export function PlaceholderPage({ title, text }: { title: string; text: string }) {
  return (
    <>
      <PageHeader title={title}>{text}</PageHeader>
      <Card className="p-6 text-slate-600">This page isn’t ready yet.</Card>
    </>
  );
}
