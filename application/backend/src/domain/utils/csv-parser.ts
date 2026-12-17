/**
 * Minimal, dependency-free RFC 4180 CSV line parser.
 * Properly handles quoted fields containing commas (e.g. Indonesian cashier notes)
 * and escaped double-quotes ("").
 */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
    } else if (ch === '\r') {
      // ignore CR in CRLF
    } else {
      current += ch;
    }
  }

  fields.push(current);
  return fields;
}

export function parseCsvContent(content: string): {
  header: string[];
  rows: string[][];
} {
  const rawLines = content.split('\n').filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) {
    return { header: [], rows: [] };
  }
  const header = parseCsvLine(rawLines[0]);
  const rows: string[][] = [];
  for (let i = 1; i < rawLines.length; i++) {
    rows.push(parseCsvLine(rawLines[i]));
  }
  return { header, rows };
}
