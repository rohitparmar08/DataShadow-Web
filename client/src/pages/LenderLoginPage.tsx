import { zodResolver } from '@hookform/resolvers/zod';
import { LockKeyhole } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button, Card, FieldShell, TextInput } from '../components/ui';
import { ApiError, api } from '../lib/api';
import { useLender } from '../stores/lender';
import { usePageTitle } from '../lib/usePageTitle';

const schema = z.object({
  email: z.string().email('Enter your work email'),
  password: z.string().min(1, 'Enter your password'),
});
type Values = z.infer<typeof schema>;

export function LenderLoginPage() {
  usePageTitle('Lender sign in');
  const token = useLender((s) => s.token);
  const signIn = useLender((s) => s.signIn);
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  if (token) return <Navigate to="/lender" replace />;

  const onSubmit = async (v: Values) => {
    setError(null);
    try {
      const res = await api.lenderLogin(v.email, v.password);
      signIn(res.token, res.lender.name);
      navigate('/lender');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reach the server.');
    }
  };

  return (
    <div className="mx-auto max-w-sm pt-8">
      <Card className="p-6">
        <div className="mb-5 flex items-center gap-2">
          <LockKeyhole className="size-5 text-primary" aria-hidden />
          <h1 className="text-xl font-semibold text-primary">Lender sign in</h1>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <FieldShell id="lender-email" label="Email" error={errors.email?.message}>
            <TextInput
              id="lender-email"
              type="email"
              autoComplete="username"
              aria-invalid={errors.email ? true : undefined}
              {...register('email')}
            />
          </FieldShell>
          <FieldShell id="lender-password" label="Password" error={errors.password?.message}>
            <TextInput
              id="lender-password"
              type="password"
              autoComplete="current-password"
              aria-invalid={errors.password ? true : undefined}
              {...register('password')}
            />
          </FieldShell>
          {error && (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
