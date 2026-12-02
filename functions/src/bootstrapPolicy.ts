export interface BootstrapLockState {
  uid?: unknown;
  status?: unknown;
}

export type BootstrapLockAction = 'create' | 'resume' | 'repair-claim';

/**
 * Decide whether the nominated administrator may start or recover bootstrap.
 * A completed lock is terminal once the custom claim is present. If the claim
 * write was interrupted after the database transaction, only that same UID
 * may repair the missing claim.
 */
export function getBootstrapLockAction(
  lock: BootstrapLockState | null,
  administratorUid: string,
  hasPlatformSuperAdminClaim = true,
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
    if (!hasPlatformSuperAdminClaim) {
      return 'repair-claim';
    }
    throw new Error('Bootstrap has already been completed.');
  }

  if (lock.status === undefined || lock.status === 'provisioning') {
    return 'resume';
  }

  throw new Error('Bootstrap lock has an unsupported state.');
}
