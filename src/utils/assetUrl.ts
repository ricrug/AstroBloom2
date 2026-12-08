/**
 * Risolve percorsi di asset statici in `public/` rispettando il `BASE_URL` di Vite.
 * Funziona sia su deploy alla root (`/`, Capacitor, preview locale)
 * sia su subpath GitHub Pages (es. `/AstroBloom2/`).
 */
export function assetUrl(assetPath: string): string {
  if (!assetPath) {
    return assetPath;
  }
  if (/^(https?:|data:|blob:)/i.test(assetPath)) {
    return assetPath;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = assetPath.replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}
