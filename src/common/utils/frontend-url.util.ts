const LOCAL_URL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i;

function getConfiguredUrls(): string[] {
  return (process.env.FRONTEND_URL ?? '')
    .split(',')
    .map((url) => url.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/**
 * FRONTEND_URL admite varias URL separadas por comas; la primera que no sea
 * local es la pública.
 */
export function getPrimaryFrontendUrl(): string {
  const urls = getConfiguredUrls();
  return (
    urls.find((url) => !LOCAL_URL.test(url)) ??
    urls[0] ??
    'http://localhost:5173'
  );
}

/** En producción, un enlace local dejaría al cliente sin volver a la tienda. */
export function isFrontendUrlReady(): boolean {
  const isProduction =
    process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  return !isProduction || !LOCAL_URL.test(getPrimaryFrontendUrl());
}
