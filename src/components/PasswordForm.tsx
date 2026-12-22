'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { errorMessage } from '@/lib/errors';
import type { User } from '@/lib/types';

/** Change-password form, used for the forced first-time change and on the account page. */
export function PasswordForm({ onDone, currentLabel = 'Current password' }: { onDone: (user: User) => void; currentLabel?: string }) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const rules = [
    { ok: next.length >= 8, label: 'At least 8 characters' },
    { ok: /[A-Za-z]/.test(next) && /\d/.test(next), label: 'Letters and numbers' },
    { ok: !!next && next === confirm, label: 'Both entries match' },
  ];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!rules.every((r) => r.ok)) return setError('Your new password does not meet the rules yet.');
    setSaving(true);
    try {
      onDone(await changePassword(current, next));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="space-y-2">
        <Label htmlFor="current-password">{currentLabel}</Label>
        <Input id="current-password" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="new-password">New password</Label>
        <Input id="new-password" type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm-password">Repeat new password</Label>
        <Input id="confirm-password" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      <ul className="space-y-1 text-xs" aria-label="Password rules">
        {rules.map((r) => (
          <li key={r.label} className={r.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'}>
            {r.ok ? '✓' : '•'} {r.label}
          </li>
        ))}
      </ul>
      <Button type="submit" className="w-full gap-2" disabled={saving}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save new password
      </Button>
    </form>
  );
}
