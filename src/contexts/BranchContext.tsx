'use client';

/**
 * Which branch the console is looking at.
 *  - Owner: picks a branch, or "All branches" (remembered on this device).
 *  - Manager / staff: always their own branch.
 * The choice is sent to the API as X-Branch-Id; the server enforces scope.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, setBranchScope, setCurrency } from '@/lib/api';
import type { Branch } from '@/lib/types';
import { useAuth } from './AuthContext';

const STORAGE_KEY = 'console-branch';

interface BranchContextType {
  branches: Branch[];
  /** null = all branches (owner only). */
  branchId: string | null;
  branch: Branch | null;
  setBranchId: (id: string | null) => void;
  /** Owner looking at every branch at once. */
  allBranches: boolean;
  isLoading: boolean;
}

const BranchContext = createContext<BranchContextType | undefined>(undefined);

export const branchesQueryKey = ['admin', 'branches'];

export const BranchProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isManagement, isOwner } = useAuth();
  const queryClient = useQueryClient();
  // Read in the browser only (the console is never personalised on the server).
  const [ownerChoice, setOwnerChoice] = useState<string | null>(() =>
    typeof window === 'undefined' ? null : localStorage.getItem(STORAGE_KEY),
  );

  const { data: branches = [], isLoading } = useQuery({
    queryKey: branchesQueryKey,
    enabled: !!user && isManagement && !user.mustChangePassword,
    staleTime: 60_000,
    queryFn: () => api<{ branches: Branch[] }>('/api/admin/branches').then((r) => r.branches),
  });

  const branchId = isOwner
    ? ownerChoice && branches.some((b) => b.id === ownerChoice)
      ? ownerChoice
      : branches.length === 1
        ? branches[0].id
        : null
    : (user?.branchId ?? null);
  const branch = branches.find((b) => b.id === branchId) ?? null;

  // Keep the API client in step before any query runs with the new scope.
  setBranchScope(isOwner ? branchId : null);

  useEffect(() => {
    if (branch) setCurrency(branch.currency);
  }, [branch]);

  const setBranchId = useCallback(
    (id: string | null) => {
      if (id) localStorage.setItem(STORAGE_KEY, id);
      else localStorage.removeItem(STORAGE_KEY);
      setOwnerChoice(id);
      setBranchScope(id);
      // Everything on screen belongs to the old scope: refetch it.
      void queryClient.resetQueries({
        predicate: (q) => q.queryKey[0] !== 'settings' && !(q.queryKey[0] === 'admin' && q.queryKey[1] === 'branches'),
      });
    },
    [queryClient],
  );

  const value = useMemo(
    () => ({ branches, branchId, branch, setBranchId, allBranches: isOwner && !branchId, isLoading }),
    [branches, branchId, branch, setBranchId, isOwner, isLoading],
  );
  return <BranchContext.Provider value={value}>{children}</BranchContext.Provider>;
};

export function useBranch() {
  const ctx = useContext(BranchContext);
  if (!ctx) throw new Error('useBranch must be used within BranchProvider');
  return ctx;
}
