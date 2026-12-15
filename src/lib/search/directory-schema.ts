// During a rolling deployment, the core catalog can precede the optional
// vehicle directory. Propagate connectivity, permission and other errors.
export function missingDirectory(error:unknown): [] {
  if (error && typeof error === 'object' && 'code' in error && error.code === '42P01') return [];
  throw error;
}
