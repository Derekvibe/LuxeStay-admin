'use client';

import { useState } from 'react';
import { Redirect, safeReturnPath } from '@/lib/nav';
import { useRouter, useSearchParams } from 'next/navigation';
import { homeFor, useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, ShieldCheck } from 'lucide-react';
import { useSettings } from '@/contexts/SettingsContext';

/** One sign-in for everyone who works at the hotel; each role lands on its own dashboard. */
const Login = () => {
  const { user, login } = useAuth();
  const { settings } = useSettings();
  const router = useRouter();
  const from = safeReturnPath(useSearchParams().get('from'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (user) return <Redirect to={homeFor(user)} />;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const result = await login(email, password);
    setLoading(false);
    if ('error' in result) return setError(result.error);
    const home = homeFor(result.user);
    // Only return to the page they came from if it belongs to their area.
    const staffArea = (p?: string) => !!p && p.startsWith('/staff');
    const target =
      from && !result.user.mustChangePassword && staffArea(from) === (result.user.role === 'STAFF') ? from : home;
    router.replace(target);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm shadow-luxury">
        <CardHeader className="space-y-2 text-center">
          {settings?.logoUrl ? (
            <img src={settings.logoUrl} alt="" className="mx-auto h-12 w-12 rounded-md object-contain" />
          ) : (
            <ShieldCheck className="mx-auto h-10 w-10 text-primary" aria-hidden />
          )}
          <CardTitle className="font-display text-2xl">{settings?.name ?? 'Hotel'} console</CardTitle>
          <CardDescription>For hotel staff, managers and the owner.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full gap-2" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              New here? Use the temporary password your manager gave you. You’ll choose your own next.
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default Login;
