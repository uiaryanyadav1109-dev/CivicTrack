import zlib from 'zlib';

/**
 * Sanitizes text for PDF 1.4 Type1 Helvetica streams while preserving readable ASCII
 * and safely transliterating/replacing unsupported non-Latin codepoints so PDF byte
 * streams remain valid and never throw or corrupt.
 */
export function sanitizePdfText(raw: unknown, maxLen = 2000): string {
  const str = String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);

  // Replace non-ASCII characters (e.g. Hindi/Bengali scripts in Type1 Helvetica) with safe ASCII tag
  let out = '';
  for (const ch of str) {
    const code = ch.codePointAt(0) ?? 32;
    if (code >= 32 && code <= 126) {
      if (ch === '\\' || ch === '(' || ch === ')') {
        out += `\\${ch}`;
      } else {
        out += ch;
      }
    } else if (code === 8211 || code === 8212) {
      out += '-';
    } else if (code === 8216 || code === 8217) {
      out += "'";
    } else if (code === 8220 || code === 8221) {
      out += '"';
    } else if (code === 8377) {
      out += 'INR ';
    } else if (code === 183 || code === 8226) {
      out += '*';
    } else {
      // Preserve space marker for non-Latin glyphs
      out += ' ';
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = text.trim();
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (w.length > maxChars) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < w.length; i += maxChars) {
        lines.push(w.slice(i, i + maxChars));
      }
      continue;
    }
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface PdfSectionBlock {
  heading: string;
  rows?: Array<{ label: string; value: string }>;
  paragraphs?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface PdfDocumentInput {
  reportId: string;
  title: string;
  subtitle: string;
  generatedAtIst: string;
  sections: PdfSectionBlock[];
}

/**
 * Generates a genuine multi-page PDF 1.4 binary Buffer with CivicTrack India
 * Indian Tricolour header accents (Saffron #FF9933, White, India Green #138808,
 * Ashoka Navy #000080), wrapped text, tables, margins, and page numbers.
 */
export function buildCivicPdfDocument(input: PdfDocumentInput): Buffer {
  const pageWidth = 595.28; // A4 pt
  const pageHeight = 841.89;
  const marginX = 44;
  const contentWidth = pageWidth - marginX * 2;
  const topStartY = 740;
  const bottomLimitY = 56;

  const pageStreams: string[] = [];
  let cmds: string[] = [];
  let y = topStartY;

  const drawHeader = (isFirstPage: boolean) => {
    // Ivory/white clean page header accent (Saffron, White, India Green hairline)
    cmds.push('0.969 0.961 0.937 rg'); // Warm ivory header band
    cmds.push(`0 ${pageHeight - 78} ${pageWidth} 78 re f`);
    // Tricolour top accent strip (3pt)
    cmds.push('1 0.600 0.200 rg'); // Saffron #FF9933
    cmds.push(`0 ${pageHeight - 4} ${pageWidth / 3} 4 re f`);
    cmds.push('1 1 1 rg'); // White
    cmds.push(`${pageWidth / 3} ${pageHeight - 4} ${pageWidth / 3} 4 re f`);
    cmds.push('0.075 0.533 0.031 rg'); // India Green #138808
    cmds.push(`${(pageWidth / 3) * 2} ${pageHeight - 4} ${pageWidth / 3} 4 re f`);

    // Branding + Report Title
    cmds.push('0 0 0.502 rg'); // Ashoka Navy #000080
    cmds.push(`BT /F2 13 Tf ${marginX} ${pageHeight - 28} Td (CivicTrack India | Report. Track. Resolve.) Tj ET`);
    cmds.push('0.090 0.125 0.200 rg'); // Charcoal #172033
    cmds.push(
      `BT /F2 ${isFirstPage ? 15 : 11} Tf ${marginX} ${pageHeight - 48} Td (${sanitizePdfText(
        input.title,
        90
      )}) Tj ET`
    );
    cmds.push('0.392 0.455 0.545 rg'); // Slate #64748B
    cmds.push(
      `BT /F1 8.5 Tf ${marginX} ${pageHeight - 64} Td (${sanitizePdfText(
        `${input.subtitle} | Report ID: ${input.reportId} | ${input.generatedAtIst}`,
        110
      )}) Tj ET`
    );
    // Subtle bottom rule
    cmds.push('0.886 0.867 0.824 RG 0.8 w');
    cmds.push(`${marginX} ${pageHeight - 78} m ${pageWidth - marginX} ${pageHeight - 78} l S`);
  };

  const newPage = (isFirstPage: boolean) => {
    if (cmds.length > 0) pageStreams.push(cmds.join('\n'));
    cmds = [];
    drawHeader(isFirstPage);
    y = topStartY;
  };

  const ensureSpace = (neededPt: number) => {
    if (y - neededPt < bottomLimitY) {
      newPage(false);
    }
  };

  newPage(true);

  for (const section of input.sections) {
    ensureSpace(34);
    // Section Heading
    cmds.push('0 0 0.502 rg');
    cmds.push(`BT /F2 11 Tf ${marginX} ${y} Td (${sanitizePdfText(section.heading, 90)}) Tj ET`);
    y -= 6;
    cmds.push('1 0.600 0.200 RG 1 w');
    cmds.push(`${marginX} ${y} m ${marginX + 80} ${y} l S`);
    cmds.push('0.886 0.910 0.941 RG 0.6 w');
    cmds.push(`${marginX + 82} ${y} m ${pageWidth - marginX} ${y} l S`);
    y -= 14;

    if (section.rows) {
      for (const row of section.rows) {
        const valLines = wrapText(sanitizePdfText(row.value, 600), 68);
        ensureSpace(valLines.length * 13 + 6);
        cmds.push('0.392 0.455 0.545 rg');
        cmds.push(`BT /F2 9 Tf ${marginX} ${y} Td (${sanitizePdfText(row.label, 30)}:) Tj ET`);
        cmds.push('0.090 0.125 0.200 rg');
        valLines.forEach((line, i) => {
          cmds.push(`BT /F1 9.5 Tf ${marginX + 140} ${y - i * 13} Td (${line}) Tj ET`);
        });
        y -= valLines.length * 13 + 4;
      }
      y -= 4;
    }

    if (section.paragraphs) {
      for (const p of section.paragraphs) {
        const lines = wrapText(sanitizePdfText(p, 2000), 92);
        for (const line of lines) {
          ensureSpace(14);
          cmds.push('0.090 0.125 0.200 rg');
          cmds.push(`BT /F1 9.5 Tf ${marginX} ${y} Td (${line}) Tj ET`);
          y -= 13;
        }
        y -= 5;
      }
    }

    if (section.table && section.table.rows.length > 0) {
      const colCount = Math.max(1, section.table.headers.length);
      const colWidth = contentWidth / colCount;
      const charPerCol = Math.max(12, Math.floor(colWidth / 5.2));

      ensureSpace(24);
      cmds.push('0.937 0.925 0.890 rg');
      cmds.push(`${marginX} ${y - 4} ${contentWidth} 16 re f`);
      cmds.push('0 0 0.502 rg');
      section.table.headers.forEach((h, cIdx) => {
        cmds.push(
          `BT /F2 8.5 Tf ${marginX + cIdx * colWidth + 4} ${y} Td (${sanitizePdfText(
            h,
            charPerCol
          )}) Tj ET`
        );
      });
      y -= 18;

      for (const row of section.table.rows) {
        const wrappedCells = row.map((cell) => wrapText(sanitizePdfText(cell, 240), charPerCol));
        const maxLines = Math.max(1, ...wrappedCells.map((c) => c.length));
        ensureSpace(maxLines * 11 + 8);
        cmds.push('0.090 0.125 0.200 rg');
        for (let lineIdx = 0; lineIdx < maxLines; lineIdx++) {
          wrappedCells.forEach((lines, cIdx) => {
            const txt = lines[lineIdx];
            if (txt) {
              cmds.push(
                `BT /F1 8.5 Tf ${marginX + cIdx * colWidth + 4} ${
                  y - lineIdx * 11
                } Td (${txt}) Tj ET`
              );
            }
          });
        }
        y -= maxLines * 11 + 5;
        cmds.push('0.886 0.910 0.941 RG 0.4 w');
        cmds.push(`${marginX} ${y + 2} m ${pageWidth - marginX} ${y + 2} l S`);
        y -= 4;
      }
      y -= 6;
    }
  }

  if (cmds.length > 0) pageStreams.push(cmds.join('\n'));

  // Add footer with page numbers to every page
  const totalPages = pageStreams.length;
  const finalizedStreams = pageStreams.map((stream, idx) => {
    const footer = [
      '0.886 0.910 0.941 RG 0.6 w',
      `${marginX} 38 m ${pageWidth - marginX} 38 l S`,
      '0.392 0.455 0.545 rg',
      `BT /F1 8 Tf ${marginX} 24 Td (CivicTrack India Official Export | Privacy-Filtered | Report ID: ${sanitizePdfText(
        input.reportId,
        40
      )}) Tj ET`,
      `BT /F2 8 Tf ${pageWidth - marginX - 58} 24 Td (Page ${idx + 1} of ${totalPages}) Tj ET`,
    ].join('\n');
    return `${stream}\n${footer}`;
  });

  // Assemble PDF 1.4 objects
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold
  const pageObjNums: number[] = [];
  const nextObjStart = 5;

  finalizedStreams.forEach((_, idx) => {
    const pageObjNum = nextObjStart + idx * 2;
    pageObjNums.push(pageObjNum);
  });

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums
      .map((n) => `${n} 0 R`)
      .join(' ')}] /Count ${totalPages} >>\nendobj\n`
  );
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

  finalizedStreams.forEach((stream, idx) => {
    const pageObjNum = nextObjStart + idx * 2;
    const contentObjNum = pageObjNum + 1;
    const streamLen = Buffer.byteLength(stream, 'latin1');
    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${streamLen} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  });

  const chunks: Buffer[] = [Buffer.from('%PDF-1.4\n', 'ascii')];
  const offsets: number[] = [0];
  let byteOffset = chunks[0].length;

  for (const obj of objects) {
    offsets.push(byteOffset);
    const buf = Buffer.from(obj, 'latin1');
    chunks.push(buf);
    byteOffset += buf.length;
  }

  const xrefStart = byteOffset;
  const xrefLines = [
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`,
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n \n`),
  ];
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  chunks.push(Buffer.from(xrefLines.join('') + trailer, 'ascii'));

  return Buffer.concat(chunks);
}

/**
 * Protects against spreadsheet formula injection (=, +, -, @, tab, CR)
 */
export function escapeSpreadsheetCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return str;
}

export function buildSafeCsvBuffer(headers: string[], rows: unknown[][]): Buffer {
  const encode = (cell: unknown) => {
    const safe = escapeSpreadsheetCell(cell);
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const lines = [
    headers.map(encode).join(','),
    ...rows.map((r) => r.map(encode).join(',')),
  ];
  // UTF-8 BOM ensures Excel opens Devanagari/Bengali characters cleanly
  return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
}

function xmlEscape(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colLetter(indexZeroBased: number): string {
  let n = indexZeroBased + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipArchive(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const compressed = zlib.deflateRawSync(entry.data);
    const crc = crc32(entry.data);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(entry.data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

export interface XlsxSheetInput {
  name: string;
  headers: string[];
  rows: unknown[][];
}

/**
 * Generates a genuine OOXML .xlsx spreadsheet Buffer with formula-injection protection,
 * named sheets, and styled header cells.
 */
export function buildXlsxWorkbook(sheets: XlsxSheetInput[]): Buffer {
  const safeSheets = sheets.map((s, idx) => ({
    name: xmlEscape((s.name || `Sheet${idx + 1}`).replace(/[\\/*?:[\]]/g, '').slice(0, 31)),
    headers: s.headers,
    rows: s.rows,
  }));

  const entries: Array<{ name: string; data: Buffer }> = [];

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${safeSheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`;
  entries.push({ name: '[Content_Types].xml', data: Buffer.from(contentTypes, 'utf8') });

  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
  entries.push({ name: '_rels/.rels', data: Buffer.from(rootRels, 'utf8') });

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${safeSheets
      .map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('\n    ')}
  </sheets>
</workbook>`;
  entries.push({ name: 'xl/workbook.xml', data: Buffer.from(workbookXml, 'utf8') });

  const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${safeSheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ')}
  <Relationship Id="rId${safeSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;
  entries.push({ name: 'xl/_rels/workbook.xml.rels', data: Buffer.from(wbRels, 'utf8') });

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF000080"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;
  entries.push({ name: 'xl/styles.xml', data: Buffer.from(stylesXml, 'utf8') });

  safeSheets.forEach((sheet, i) => {
    const allRows = [sheet.headers, ...sheet.rows];
    const sheetRowsXml = allRows
      .map((row, rIdx) => {
        const rowNum = rIdx + 1;
        const styleAttr = rIdx === 0 ? ' s="1"' : '';
        const cellsXml = row
          .map((cell, cIdx) => {
            const ref = `${colLetter(cIdx)}${rowNum}`;
            if (typeof cell === 'number' && Number.isFinite(cell) && rIdx > 0) {
              return `<c r="${ref}"><v>${cell}</v></c>`;
            }
            const safeVal = xmlEscape(escapeSpreadsheetCell(cell));
            return `<c r="${ref}" t="inlineStr"${styleAttr}><is><t>${safeVal}</t></is></c>`;
          })
          .join('');
        return `<row r="${rowNum}">${cellsXml}</row>`;
      })
      .join('\n    ');

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${sheetRowsXml}
  </sheetData>
</worksheet>`;
    entries.push({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: Buffer.from(sheetXml, 'utf8'),
    });
  });

  return buildZipArchive(entries);
}
