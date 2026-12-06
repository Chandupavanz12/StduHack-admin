// Pure-JS multi-page PDF 1.4 generator (zero external dependencies)
// Produces a valid binary PDF base64 string for direct download on Web, Android, and iOS.

function sanitizePdfText(str) {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ' ') // keep printable ASCII for Helvetica Type1 font
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function padRight(str, len) {
  const s = sanitizePdfText(str);
  if (s.length >= len) return s.slice(0, Math.max(0, len - 1)) + ' ';
  return s + ' '.repeat(len - s.length);
}

/**
 * Generates a clean multi-page PDF document as a base64 string.
 * @param {{ title: string, subtitle: string, kpis: Array<{label: string, value: string|number}>, sections: Array<{heading: string, columns: Array<{label: string, width: number}>, rows: Array<Array<string|number>>}> }} doc
 * @returns {{ base64: string, bytes: Uint8Array }}
 */
export function generateResultsPdf({ title, subtitle, kpis = [], sections = [] }) {
  // Build flat list of lines with styling metadata
  const lines = [];
  lines.push({ text: sanitizePdfText(title), size: 15, bold: true });
  lines.push({ text: sanitizePdfText(subtitle), size: 9, bold: false });
  if (kpis.length > 0) {
    const kpiStr = kpis.map((k) => `${k.label}: ${k.value}`).join('   |   ');
    lines.push({ text: sanitizePdfText(kpiStr), size: 9.5, bold: true });
  }
  lines.push({ text: '-'.repeat(98), size: 8.5, bold: false });

  for (const sec of sections) {
    lines.push({ text: '', size: 8, bold: false });
    lines.push({ text: sanitizePdfText(sec.heading), size: 11.5, bold: true });
    const headerLine = sec.columns.map((c) => padRight(c.label, c.width)).join('');
    lines.push({ text: headerLine, size: 8, bold: true, mono: true });
    lines.push({ text: '-'.repeat(98), size: 8, bold: false, mono: true });

    if (!sec.rows || sec.rows.length === 0) {
      lines.push({ text: 'No records match the current filter.', size: 8.5, bold: false });
    } else {
      for (const row of sec.rows) {
        const rowLine = sec.columns.map((c, idx) => padRight(row[idx] ?? '', c.width)).join('');
        lines.push({ text: rowLine, size: 8, bold: false, mono: true });
      }
    }
  }

  // Paginate lines (A4: 595 x 842 pt, margins 36pt)
  const pageHeight = 842;
  const topY = 800;
  const bottomY = 42;
  const pages = [];
  let currentOps = [];
  let y = topY;

  for (const line of lines) {
    const step = line.size <= 8.5 ? 12 : line.size <= 11.5 ? 16 : 20;
    if (y - step < bottomY) {
      pages.push(currentOps.join('\n'));
      currentOps = [];
      y = topY;
    }
    if (line.text) {
      const fontRef = line.mono ? (line.bold ? '/F4' : '/F3') : (line.bold ? '/F2' : '/F1');
      currentOps.push(`BT ${fontRef} ${line.size} Tf 36 ${y} Td (${line.text}) Tj ET`);
    }
    y -= step;
  }
  if (currentOps.length > 0 || pages.length === 0) {
    pages.push(currentOps.join('\n'));
  }

  // Assemble PDF objects
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length; // 1-based object number
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj(''); // placeholder 2
  const font1Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const font2Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const font3Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');
  const font4Id = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>');

  const pageIds = [];
  for (const contentStr of pages) {
    const contentId = addObj(`<< /Length ${contentStr.length} >>\nstream\n${contentStr}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 ${pageHeight}] /Resources << /Font << /F1 ${font1Id} 0 R /F2 ${font2Id} 0 R /F3 ${font3Id} 0 R /F4 ${font4Id} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }

  // Convert to base64 without Node Buffer
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let base64 = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    base64 += chars[b1 >> 2];
    base64 += chars[((b1 & 3) << 4) | (b2 >> 4)];
    base64 += i + 1 < bytes.length ? chars[((b2 & 15) << 2) | (b3 >> 6)] : '=';
    base64 += i + 2 < bytes.length ? chars[b3 & 63] : '=';
  }

  return { base64, bytes };
}
