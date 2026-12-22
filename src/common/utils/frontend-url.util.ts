/** FRONTEND_URL admite varias URL separadas por comas; la primera es la pública. */
export function getPrimaryFrontendUrl(): string {
  const first = (process.env.FRONTEND_URL ?? '')
    .split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .find(Boolean);
  return first ?? 'http://localhost:5173';
}
