import type React from 'react';

const REMOTE_DRAWABLE_BASE =
  'https://raw.githubusercontent.com/ricrug/AstroBloom/main/app/src/main/res/drawable';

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

/**
 * Restituisce un URL di fallback remoto sul repository originale AstroBloom
 * qualora il file statico locale non sia raggiungibile.
 */
export function assetFallbackUrl(assetPath: string): string | undefined {
  if (!assetPath) {
    return undefined;
  }
  const filename = assetPath.split('/').pop();
  if (!filename || !/\.(png|webp|jpe?g|svg)$/i.test(filename)) {
    return undefined;
  }
  return `${REMOTE_DRAWABLE_BASE}/${filename}`;
}

/**
 * Gestore `onError` per tag `<img>` che prova in sequenza eventuali URL di fallback
 * (repository asset originale e/o URL ufficiale NASA/ESA) evitando immagini rotte.
 */
export function handleAssetImageError(
  event: React.SyntheticEvent<HTMLImageElement>,
  assetPath?: string,
  secondaryFallbackUrl?: string,
): void {
  const img = event.currentTarget;
  const stage = Number(img.dataset.fallbackStage || '0');

  const candidates = [
    assetPath ? assetFallbackUrl(assetPath) : undefined,
    secondaryFallbackUrl,
  ].filter((url): url is string => Boolean(url && url !== img.src));

  if (stage < candidates.length) {
    img.dataset.fallbackStage = String(stage + 1);
    img.src = candidates[stage];
  }
}
