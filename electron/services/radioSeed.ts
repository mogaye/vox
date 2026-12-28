import {
  CURRENT_SEED_VERSION,
  VERIFIED_RADIO_STATIONS,
  type VerifiedSeedEntry,
} from '../../src/data/verifiedRadios.js';
import type { RadioDatabase } from './radioDatabase.js';

export { CURRENT_SEED_VERSION, VERIFIED_RADIO_STATIONS };
export type { VerifiedSeedEntry };

/**
 * Insère de manière idempotente les stations vérifiées dans resono-radio.sqlite.
 * Met à niveau une seule fois par version de catalogue (radio_meta.seed_version) :
 * les doublons de flux sont ignorés, et les suppressions ultérieures de l'administrateur
 * ne sont jamais réécrites aux redémarrages suivants.
 */
export function seedVerifiedRadios(radioDb: RadioDatabase): { inserted: number; skipped: number } {
  const currentVersion = radioDb.getMeta('seed_version');
  if (currentVersion === CURRENT_SEED_VERSION) {
    return { inserted: 0, skipped: VERIFIED_RADIO_STATIONS.length };
  }

  let inserted = 0;
  let skipped = 0;
  const checkedAt = Date.now();

  for (const entry of VERIFIED_RADIO_STATIONS) {
    try {
      const station = radioDb.createStation({
        name: entry.name,
        country: entry.country,
        city: entry.city,
        continent: entry.continent,
        language: entry.language,
        category: entry.category,
        genre: entry.genre,
        logoUrl: entry.logoUrl ?? null,
        streamUrl: entry.streamUrl,
        websiteUrl: entry.websiteUrl ?? null,
        description: entry.description,
        status: 'active',
      });
      radioDb.recordStreamCheck(station.id, {
        ok: true,
        httpCode: 200,
        message: `Flux vérifié (${entry.verifiedFormat}).`,
        checkedAt,
      });
      inserted++;
    } catch {
      skipped++;
    }
  }

  radioDb.setMeta('seed_version', CURRENT_SEED_VERSION);
  return { inserted, skipped };
}
