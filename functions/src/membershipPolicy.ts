export function nextActiveUserCount(
  currentCount: unknown,
  observedActiveUsers: number,
  maximumUsers: unknown,
): number {
  if (!Number.isSafeInteger(observedActiveUsers) || observedActiveUsers < 0) {
    throw new Error('Observed active user count is invalid.');
  }

  const baseCount = currentCount === undefined
    ? observedActiveUsers
    : currentCount;

  if (!Number.isSafeInteger(baseCount) || typeof baseCount !== 'number' || baseCount < 0) {
    throw new Error('Stored active user count is invalid.');
  }

  if (
    maximumUsers !== null
    && maximumUsers !== undefined
    && (
      typeof maximumUsers !== 'number'
      || !Number.isSafeInteger(maximumUsers)
      || maximumUsers < 1
    )
  ) {
    throw new Error('Licence maximum user count is invalid.');
  }

  return baseCount + 1;
}
