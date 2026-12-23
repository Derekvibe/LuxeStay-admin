'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, json } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { useToast } from '@/hooks/use-toast';
import { TempPasswordNotice } from '@/components/team/shared';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type Person = { id: string; name: string; role: string };

/** Everything that shows team members: refresh after someone is removed or restored. */
function useRefreshTeam() {
  const qc = useQueryClient();
  return (id: string) => {
    for (const key of ['admin-users', 'admin-directory', 'admin-on-duty', 'admin-performance', 'stats']) {
      qc.invalidateQueries({ queryKey: [key] });
    }
    qc.invalidateQueries({ queryKey: ['admin-user', id] });
  };
}

/**
 * "This person no longer works here." Nothing is deleted: their shifts,
 * orders and activity stay on record and they can be restored later.
 */
export function RemovePersonDialog({ person, onClose, onRemoved }: { person: Person; onClose: () => void; onRemoved?: () => void }) {
  const { toast } = useToast();
  const refresh = useRefreshTeam();
  const [reason, setReason] = useState('');
  const first = person.name.split(' ')[0];

  const remove = useMutation({
    mutationFn: () =>
      api<{ ordersReleased: number; ordersOnTheWay: number }>(`/api/admin/users/${person.id}/remove`, {
        method: 'POST',
        ...json({ reason: reason.trim() || undefined }),
      }),
    onSuccess: (r) => {
      const notes = [
        r.ordersReleased ? `${r.ordersReleased} order${r.ordersReleased === 1 ? '' : 's'} they had taken went back to the queue.` : '',
        r.ordersOnTheWay ? `${r.ordersOnTheWay} order${r.ordersOnTheWay === 1 ? ' is' : 's are'} still on the way with them: reassign from Orders.` : '',
      ].filter(Boolean);
      toast({ title: `${person.name} was removed from the team`, description: notes.join(' ') || undefined });
      refresh(person.id);
      onRemoved?.();
      onClose();
    },
    onError: (e) => toast({ title: 'Could not remove', description: errorMessage(e), variant: 'destructive' }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove {person.name}?</DialogTitle>
          <DialogDescription>
            Use this when {first} no longer works here. They are signed out at once, can’t sign in, and drop out of the team
            lists and headcounts. Their shifts, orders and activity stay on record, and you can restore them later from
            Former staff.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="remove-reason">
            Reason <span className="font-normal text-muted-foreground">(optional, kept on record)</span>
          </Label>
          <Textarea
            id="remove-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={200}
            rows={2}
            placeholder="Resigned, contract ended, moved away…"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={remove.isPending}>Cancel</Button>
          <Button variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending}>
            {remove.isPending ? 'Removing…' : `Remove ${first}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Bring a former team member back (e.g. rehired). They get a new temporary password. */
export function RestorePersonDialog({ person, onClose }: { person: Person; onClose: () => void }) {
  const { toast } = useToast();
  const refresh = useRefreshTeam();
  const [password, setPassword] = useState<string | null>(null);
  const first = person.name.split(' ')[0];

  const restore = useMutation({
    mutationFn: () => api<{ temporaryPassword: string }>(`/api/admin/users/${person.id}/restore`, { method: 'POST', ...json({}) }),
    onSuccess: (r) => {
      setPassword(r.temporaryPassword);
      refresh(person.id);
    },
    onError: (e) => toast({ title: 'Could not restore', description: errorMessage(e), variant: 'destructive' }),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {password ? (
          <>
            <DialogHeader>
              <DialogTitle>{person.name} is back on the team</DialogTitle>
              <DialogDescription>Their old password no longer works. They sign in with the one below and then choose their own.</DialogDescription>
            </DialogHeader>
            <TempPasswordNotice name={first} password={password} />
            <DialogFooter>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Restore {person.name}?</DialogTitle>
              <DialogDescription>
                {first} can sign in again with the same duties and branch as before. A new temporary password is created and
                shown once on the next screen.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={onClose} disabled={restore.isPending}>Cancel</Button>
              <Button onClick={() => restore.mutate()} disabled={restore.isPending}>
                {restore.isPending ? 'Restoring…' : `Restore ${first}`}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
