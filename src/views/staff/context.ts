import { createContext, useContext } from 'react';
import type { Branch, Duty, Shift, StaffPerformance, User } from '@/lib/types';

export interface StaffMe {
  user: User;
  branch: Branch;
  shift: Shift | null;
  today: StaffPerformance | null;
}

export interface StaffContext {
  me: StaffMe;
  onShift: boolean;
  has: (...duties: Duty[]) => boolean;
}

export const staffMeKey = ['staff-me'];

/** Provided by the staff layout to every staff screen. */
export const StaffCtx = createContext<StaffContext | null>(null);

export const useStaff = () => {
  const ctx = useContext(StaffCtx);
  if (!ctx) throw new Error('useStaff must be used inside the staff layout');
  return ctx;
};
