import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type {
  NormalizedOnlineEvent,
  NormalizedPosLine,
  RawOnlineEventInput,
  RevenueCalculatorServiceInterface,
  StoreReference,
  StoreTimezone,
} from '../../domain/services/revenue-calculator.service.interface.js';
import { parseCsvContent } from '../../domain/utils/csv-parser.js';

export function resolveDataDir(): string {
  if (process.env.DATA_DIR && existsSync(process.env.DATA_DIR)) {
    return resolve(process.env.DATA_DIR);
  }
  const candidates = [
    resolve(process.cwd(), '../../candidate/data'),
    resolve(process.cwd(), 'candidate/data'),
    resolve('/app/candidate/data'),
  ];
  for (const dir of candidates) {
    if (existsSync(dir)) return dir;
  }
  throw new Error(
    `Could not locate candidate/data folder. Set DATA_DIR env var. Checked: ${candidates.join(', ')}`,
  );
}

export function loadStoresFromCsv(dataDir: string): Map<string, StoreReference> {
  const csvPath = join(dataDir, 'reference', 'stores.csv');
  const { header, rows } = parseCsvContent(readFileSync(csvPath, 'utf-8'));
  const idx = Object.fromEntries(header.map((h, i) => [h.trim(), i]));
  const map = new Map<string, StoreReference>();

  for (const row of rows) {
    const store: StoreReference = {
      storeId: row[idx['store_id']].trim(),
      storeName: row[idx['store_name']].trim(),
      city: row[idx['city']].trim(),
      timezone: row[idx['timezone']].trim() as StoreTimezone,
      status: row[idx['status']].trim(),
      openedDate: row[idx['opened_date']].trim(),
    };
    map.set(store.storeId, store);
  }
  return map;
}

export function loadAllNormalizedData(
  dataDir: string,
  calculator: RevenueCalculatorServiceInterface,
): {
  stores: Map<string, StoreReference>;
  posLines: NormalizedPosLine[];
  onlineEvents: NormalizedOnlineEvent[];
  posFilesCount: number;
  skippedUnlistedStorePos: number;
  skippedUnlistedStoreEvents: number;
} {
  const stores = loadStoresFromCsv(dataDir);
  const posDir = join(dataDir, 'pos_batch');
  const posLines: NormalizedPosLine[] = [];
  let posFilesCount = 0;
  let skippedUnlistedStorePos = 0;

  for (const folder of readdirSync(posDir).sort()) {
    const folderPath = join(posDir, folder);
    let files: string[];
    try {
      files = readdirSync(folderPath).sort();
    } catch {
      continue;
    }
    for (const file of files) {
      if (!file.endsWith('.csv')) continue;
      posFilesCount++;
      const { header, rows } = parseCsvContent(
        readFileSync(join(folderPath, file), 'utf-8'),
      );
      for (const row of rows) {
        const normalized = calculator.normalizePosRow(
          header,
          row,
          folder,
          stores,
        );
        if (normalized) {
          posLines.push(normalized);
        } else {
          skippedUnlistedStorePos++;
        }
      }
    }
  }

  const eventsPath = join(dataDir, 'events', 'orders_stream.jsonl');
  const onlineEvents: NormalizedOnlineEvent[] = [];
  let skippedUnlistedStoreEvents = 0;
  const rawEventLines = readFileSync(eventsPath, 'utf-8').split('\n');
  for (const line of rawEventLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const raw = JSON.parse(trimmed) as RawOnlineEventInput;
    const normalized = calculator.normalizeOnlineEvent(raw, stores);
    if (normalized) {
      onlineEvents.push(normalized);
    } else {
      skippedUnlistedStoreEvents++;
    }
  }

  return {
    stores,
    posLines,
    onlineEvents,
    posFilesCount,
    skippedUnlistedStorePos,
    skippedUnlistedStoreEvents,
  };
}
