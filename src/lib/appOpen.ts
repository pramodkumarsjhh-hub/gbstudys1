import { normalizeExternalUrl } from './storage';
import type { AppItem } from './types';

const DIRECT_NEW_TAB_APP_IDS = new Set([
  '1f702afe-11de-499b-8546-eead6f908732', // DISHA ONLINE CLASSES
  '2db68b9f-5f18-404e-9201-6af54ba2051c', // TARGET BOARD
]);

export function shouldOpenDirectlyInNewTab(
  app: Pick<AppItem, 'id' | 'name' | 'open_in_new_tab' | 'app_url' | 'app_url_2' | 'app_url_3' | 'app_url_4'>,
): boolean {
  const hasUrl = Boolean(getDirectAppUrl(app));
  if (!hasUrl) return false;
  if (app.open_in_new_tab === true) return true;
  if (DIRECT_NEW_TAB_APP_IDS.has(app.id)) return true;
  const cleanName = app.name.trim().toLowerCase();
  return cleanName.includes('disha online') || cleanName.includes('target board');
}

export function getDirectAppUrl(
  app: Pick<AppItem, 'app_url' | 'app_url_2' | 'app_url_3' | 'app_url_4'>,
): string | null {
  for (const raw of [app.app_url, app.app_url_2, app.app_url_3, app.app_url_4]) {
    const normalized = normalizeExternalUrl(raw);
    if (normalized) return normalized;
  }
  return null;
}
