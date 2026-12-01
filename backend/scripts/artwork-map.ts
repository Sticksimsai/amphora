/**
 * Write web/artworks.json: on-chain artworkId -> register id, from the ledger
 * that induct.ts keeps (series1/artwork_registry.csv). The site uses it to put
 * a title and image on a draw. Run after any induction, then deploy the site.
 *   npx tsx scripts/artwork-map.ts
 * If the ledger is in doubt, rebuild it from chain events first:
 *   npx tsx scripts/reconcile-ledger.ts
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(process.env.HOME!, 'amphora');
const LEDGER = path.join(ROOT, 'series1/artwork_registry.csv');
const OUT = path.join(ROOT, 'web/artworks.json');

export function writeArtworkMap(): number {
  if (!fs.existsSync(LEDGER)) { console.log('no ledger yet: nothing inducted'); return 0; }
  const map: Record<string, string> = {};
  for (const l of fs.readFileSync(LEDGER, 'utf8').trim().split('\n').slice(1)) {
    const [id, artworkId] = l.split(',');
    if (!id || !/^\d+$/.test(artworkId ?? '')) continue;
    if (map[artworkId] && map[artworkId] !== id) throw new Error(`artwork ${artworkId} is claimed by both ${map[artworkId]} and ${id}`);
    map[artworkId] = id;
  }
  fs.writeFileSync(OUT, JSON.stringify(map));
  console.log(`web/artworks.json: ${Object.keys(map).length} works`);
  return Object.keys(map).length;
}

if (process.argv[1]?.endsWith('artwork-map.ts')) writeArtworkMap();
