// A screen with unsaved work registers here, so that actions of the frame around it, such as sign out, ask first.
// `warning` replaces the usual explanation when leaving this way loses more than usual.
export type LeaveGuard = (proceed: () => void, warning?: string) => boolean;

let current: LeaveGuard | null = null;

export function setLeaveGuard(guard: LeaveGuard): () => void {
  current = guard;
  return () => {
    if (current === guard) current = null;
  };
}

// Runs the action now, unless a screen takes it over to ask the user.
export function leaveOr(proceed: () => void, warning?: string): void {
  if (current?.(proceed, warning) !== true) proceed();
}
