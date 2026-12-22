'use client';

import { KeyRound, Loader2 } from 'lucide-react';
import { Redirect } from '@/lib/nav';
import { useRouter } from 'next/navigation';
import { homeFor, useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PasswordForm } from '@/components/PasswordForm';

/** First sign-in: replace the temporary password before anything else. */
const ChangePassword = () => {
  const { user, isLoading, logout } = useAuth();
  const { settings } = useSettings();
  const router = useRouter();

  if (isLoading) {
    return (
      <div className="grid min-h-screen place-items-center" role="status" aria-label="Loading">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!user) return <Redirect to="/login" />;
  if (!user.mustChangePassword) return <Redirect to={homeFor(user)} />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm shadow-luxury">
        <CardHeader className="space-y-2 text-center">
          <KeyRound className="mx-auto h-10 w-10 text-primary" aria-hidden />
          <CardTitle className="font-display text-2xl">Choose your password</CardTitle>
          <CardDescription>
            Welcome to {settings?.name ?? 'the hotel'}, {user.name.split(' ')[0]}. For your security, replace the temporary password
            you were given with one only you know.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <PasswordForm currentLabel="Temporary password" onDone={(u) => router.replace(homeFor(u))} />
          <Button variant="ghost" size="sm" className="w-full" onClick={() => void logout()}>
            Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default ChangePassword;
