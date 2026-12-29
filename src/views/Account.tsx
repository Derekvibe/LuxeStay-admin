'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { titleCase } from '@/lib/format';
import { DUTY_LABELS, type User } from '@/lib/types';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { PasswordForm } from '@/components/PasswordForm';
import { NotificationSettings } from '@/components/NotificationSettings';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Your own profile and password. Shared by the management console and the staff dashboard. */
export function AccountPanel() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [passwordKey, setPasswordKey] = useState(0);

  const save = useMutation({
    mutationFn: () => api<{ user: User }>('/api/auth/me', { method: 'PATCH', ...json({ name: name.trim(), phone: phone.trim() || null }) }),
    onSuccess: (r) => {
      setUser(r.user);
      toast({ title: 'Profile saved' });
    },
    onError: (e) => toast({ title: 'Could not save', description: errorMessage(e), variant: 'destructive' }),
  });

  if (!user) return null;
  const role = user.role === 'STAFF' ? user.jobTitle ?? user.duties.map((d) => DUTY_LABELS[d]).join(', ') : titleCase(user.role);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Profile</CardTitle>
          <CardDescription>
            {role}
            {user.branch ? ` · ${user.branch.name}` : user.role === 'OWNER' ? ' · all branches' : ''}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
            <div className="grid gap-2"><Label htmlFor="a-name">Name</Label><Input id="a-name" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required /></div>
            <div className="grid gap-2"><Label htmlFor="a-email">Email</Label><Input id="a-email" value={user.email} disabled /><p className="text-xs text-muted-foreground">Ask {user.role === 'STAFF' ? 'your manager' : 'the owner'} to change your email or duties.</p></div>
            <div className="grid gap-2"><Label htmlFor="a-phone">Phone</Label><Input id="a-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} /></div>
            <Button type="submit" className="justify-self-start" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save profile'}</Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Password</CardTitle>
          <CardDescription>Changing it signs you out on your other devices.</CardDescription>
        </CardHeader>
        <CardContent>
          <PasswordForm
            key={passwordKey}
            onDone={() => {
              toast({ title: 'Password changed' });
              setPasswordKey((k) => k + 1);
            }}
          />
        </CardContent>
      </Card>
      <NotificationSettings />
    </div>
  );
}

const Account = () => (
  <>
    <div className="mb-6">
      <h1 className="text-2xl font-semibold md:text-3xl">Your account</h1>
    </div>
    <AccountPanel />
  </>
);

export default Account;
