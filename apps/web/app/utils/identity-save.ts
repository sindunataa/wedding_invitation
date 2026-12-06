import { apiErrorList, apiErrorMessage, apiFieldErrors, apiStatus } from './api-errors';

/**
 * Saves couple or events of a paid wedding (Kunci nama/tanggal). When the API answers 409 because
 * the change would use an identity correction, the owner is asked first and the save is sent again
 * with ?useCorrection=true. Returns null when the owner says no.
 */
export async function saveWithCorrection<T>(send: (useCorrection: boolean) => Promise<T>): Promise<T | null> {
  try {
    return await send(false);
  } catch (err) {
    if (apiStatus(err) !== 409 || !('identityCorrection' in apiFieldErrors(err))) throw err;
    const question = [apiErrorMessage(err), '', ...apiErrorList(err).map((c) => `• ${c}`), '', 'Simpan perubahan ini?'];
    if (!confirm(question.join('\n'))) return null;
    return send(true);
  }
}

/** The 402 for locked names/dates with no correction left. */
export function isIdentityLocked(err: unknown): boolean {
  return apiStatus(err) === 402 && 'identity' in apiFieldErrors(err);
}
