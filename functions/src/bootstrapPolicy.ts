export interface BootstrapLockState {
  uid?: unknown;
  status?: unknown;
}

export type BootstrapLockAction = 'create' | 'resume';

/**
 * Decide whether a first-admin bootstrap may start or resume.
 * A completed lock is terminal, including for the same administrator.
 * Legacy same-UID locks without a status remain resumable for safe recovery.
 */
export function getBootstrapLockAction(
  lock: BootstrapLockState | null,
  administratorUid: string,
): BootstrapLockAction {
  if (!administratorUid) {
    throw new Error('Administrator UID is required.');
  }

  if (lock === null) {
    return 'create';
  }

  if (lock.uid !== administratorUid) {
    throw new Error('Bootstrap is already reserved for another account.');
  }

  if (lock.status === 'completed') {
    throw new Error('Bootstrap has already been completed.');
  }

  if (lock.status === undefined || lock.status === 'provisioning') {
    return 'resume';
  }

  throw new Error('Bootstrap lock has an unsupported state.');
}
