// Stubquill zero-dependency vector %PDF-1.7 writer
// Standard Helvetica & Helvetica-Bold Type1 fonts with WinAnsiEncoding.
// Supports US Letter (612 x 792 pt) & A4 (595.28 x 841.89 pt), multi-page pagination,
// PNG (with alpha SMask) & JPG (DCTDecode) logo embedding, and zero watermarks.

import { calculateDocument, formatMoney, DOC_TYPES } from "./calc.js";

export const PAGE_SIZES = {
  letter: { width: 612, height: 792, label: "US Letter" },
  a4: { width: 595.28, height: 841.89, label: "A4" },
};

// CP1252 / WinAnsi mapping for U+0080..U+FFFF characters that map to 0x80..0x9F
const WINANSI_EXTRA = new Map([
  [0x20AC, 0x80], // €
  [0x201A, 0x82], // ‚
  [0x0192, 0x83], // ƒ
  [0x201E, 0x84], // „
  [0x2026, 0x85], // …
  [0x2020, 0x86], // †
  [0x2021, 0x87], // ‡
  [0x02C6, 0x88], // ˆ
  [0x2030, 0x89], // ‰
  [0x0160, 0x8A], // Š
  [0x2039, 0x8B], // ‹
  [0x0152, 0x8C], // Œ
  [0x017D, 0x8E], // Ž
  [0x2018, 0x91], // ‘
  [0x2019, 0x92], // ’
  [0x201C, 0x93], // “
  [0x201D, 0x94], // ”
  [0x2022, 0x95], // •
  [0x2013, 0x96], // –
  [0x2014, 0x97], // —
  [0x02DC, 0x98], // ˜
  [0x2122, 0x99], // ™
  [0x0161, 0x9A], // š
  [0x203A, 0x9B], // ›
  [0x0153, 0x9C], // œ
  [0x017E, 0x9E], // ž
  [0x0178, 0x9F], // Ÿ
]);

export function findUnsupportedWinAnsiChars(text) {
  const unsupported = new Set();
  const str = String(text ?? "");
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    if (cp === 0x0A || cp === 0x0D || cp === 0x09 || cp === 0x202F || cp === 0x00A0) continue;
    if (cp >= 0x20 && cp <= 0x7E) continue;
    if (cp >= 0xA0 && cp <= 0xFF) continue;
    if (WINANSI_EXTRA.has(cp)) continue;
    unsupported.add(ch);
  }
  return Array.from(unsupported);
}

export function collectUnsupportedChars(doc) {
  const parts = [
    doc.docTitle,
    doc.invoiceNumber,
    doc.fromName,
    doc.fromAddress,
    doc.regLabel,
    doc.regNumber,
    doc.billToName,
    doc.billToAddress,
    doc.taxLabel,
    doc.paymentDetails,
    doc.notes,
    ...(doc.items || []).map((it) => it.description),
  ];
  return findUnsupportedWinAnsiChars(parts.join(" "));
}

function encodeWinAnsiString(text) {
  const str = String(text ?? "").replace(/[\u00A0\u202F]/g, " ").replace(/\r\n?/g, "\n");
  let out = "(";
  for (const ch of str) {
    const cp = ch.codePointAt(0);
    let b;
    if (cp >= 0x20 && cp <= 0x7E) {
      b = cp;
    } else if (cp >= 0xA0 && cp <= 0xFF) {
      b = cp;
    } else if (WINANSI_EXTRA.has(cp)) {
      b = WINANSI_EXTRA.get(cp);
    } else {
      b = 0x3F; // '?'
    }
    if (b === 0x28 || b === 0x29 || b === 0x5C) {
      out += "\\" + String.fromCharCode(b);
    } else if (b >= 0x20 && b <= 0x7E) {
      out += String.fromCharCode(b);
    } else {
      out += "\\" + b.toString(8).padStart(3, "0");
    }
  }
  return out + ")";
}

// Approximate Helvetica glyph widths (in 1/1000 em) for accurate alignment & wrapping
const HELV_WIDTHS = {
  " ": 278, "!": 278, '"': 355, "#": 556, "$": 556, "%": 889, "&": 667, "'": 191,
  "(": 333, ")": 333, "*": 389, "+": 584, ",": 278, "-": 333, ".": 278, "/": 278,
  "0": 556, "1": 556, "2": 556, "3": 556, "4": 556, "5": 556, "6": 556, "7": 556,
  "8": 556, "9": 556, ":": 278, ";": 278, "<": 584, "=": 584, ">": 584, "?": 556,
  "@": 1015, "A": 667, "B": 667, "C": 722, "D": 722, "E": 667, "F": 611, "G": 778,
  "H": 722, "I": 278, "J": 500, "K": 667, "L": 556, "M": 833, "N": 722, "O": 778,
  "P": 667, "Q": 778, "R": 722, "S": 667, "T": 611, "U": 722, "V": 667, "W": 944,
  "X": 667, "Y": 667, "Z": 611, "[": 278, "\\": 278, "]": 278, "^": 469, "_": 556,
  "a": 556, "b": 556, "c": 500, "d": 556, "e": 556, "f": 278, "g": 556, "h": 556,
  "i": 222, "j": 222, "k": 500, "l": 222, "m": 833, "n": 556, "o": 556, "p": 556,
  "q": 556, "r": 333, "s": 500, "t": 278, "u": 556, "v": 500, "w": 722, "x": 500,
  "y": 500, "z": 500, "£": 556, "€": 556, "–": 556, "—": 1000, "é": 556,
};

function measureText(text, size, bold = false) {
  const s = String(text ?? "");
  let sum = 0;
  for (const ch of s) {
    sum += HELV_WIDTHS[ch] ?? 556;
  }
  const factor = bold ? 1.04 : 1.0;
  return (sum / 1000) * size * factor;
}

function wrapText(text, maxWidth, size, bold = false) {
  const rawLines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  for (const rawLine of rawLines) {
    if (rawLine.trim() === "") {
      out.push("");
      continue;
    }
    const words = rawLine.split(/\s+/);
    let current = "";
    for (const word of words) {
      const candidate = current ? current + " " + word : word;
      if (measureText(candidate, size, bold) <= maxWidth) {
        current = candidate;
      } else {
        if (current) out.push(current);
        // Break very long words if needed
        if (measureText(word, size, bold) > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (measureText(chunk + ch, size, bold) > maxWidth && chunk) {
              out.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) out.push(current);
  }
  return out;
}

function fmt(n) {
  return Number(n).toFixed(2).replace(/\.00$/, "");
}

function rgbColor(hex) {
  const h = hex.replace("#", "");
  const r = (parseInt(h.slice(0, 2), 16) / 255).toFixed(3);
  const g = (parseInt(h.slice(2, 4), 16) / 255).toFixed(3);
  const b = (parseInt(h.slice(4, 6), 16) / 255).toFixed(3);
  return `${r} ${g} ${b}`;
}

// Parse JPEG dimensions & components from bytes
export function parseJpegHeader(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xFF || bytes[1] !== 0xD8) return null;
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xFF) break;
    while (bytes[i] === 0xFF) i++;
    const marker = bytes[i++];
    if (marker === 0xD9 || marker === 0xDA) break;
    const len = (bytes[i] << 8) | bytes[i + 1];
    if (marker >= 0xC0 && marker <= 0xC3 && marker !== 0xC4) {
      const height = (bytes[i + 3] << 8) | bytes[i + 4];
      const width = (bytes[i + 5] << 8) | bytes[i + 6];
      const components = bytes[i + 7];
      return { width, height, components };
    }
    i += len;
  }
  return null;
}

async function deflateBytes(rawBytes) {
  if (typeof CompressionStream !== "undefined") {
    const cs = new CompressionStream("deflate");
    const writer = cs.writable.getWriter();
    writer.write(rawBytes);
    writer.close();
    const chunks = [];
    const reader = cs.readable.getReader();
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
    }
    const total = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Uint8Array(total);
    let off = 0;
    for (const c of chunks) {
      out.set(c, off);
      off += c.length;
    }
    return { bytes: out, compressed: true };
  }
  return { bytes: rawBytes, compressed: false };
}

/**
 * Prepare a browser File or data URL (PNG or JPG) into a PDF-ready logo descriptor.
 * - JPG: { kind: "jpeg", width, height, components, bytes }
 * - PNG: { kind: "rgba", width, height, rgb: Uint8Array, alpha: Uint8Array | null }
 */
export async function prepareLogoFromDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string") return null;
  const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  const mime = match[1];
  const binStr = atob(match[2]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);

  if (mime === "image/jpeg" || mime === "image/jpg") {
    const info = parseJpegHeader(bytes);
    if (!info) return null;
    return { kind: "jpeg", ...info, bytes };
  }

  // PNG -> decode via Image + Canvas to preserve exact alpha channel
  if (typeof document === "undefined") return null;
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode PNG logo"));
    el.src = dataUrl;
  });
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, width, height).data;
  const rgb = new Uint8Array(width * height * 3);
  const alpha = new Uint8Array(width * height);
  let hasAlpha = false;
  for (let p = 0; p < width * height; p++) {
    rgb[p * 3] = imgData[p * 4];
    rgb[p * 3 + 1] = imgData[p * 4 + 1];
    rgb[p * 3 + 2] = imgData[p * 4 + 2];
    const a = imgData[p * 4 + 3];
    alpha[p] = a;
    if (a < 255) hasAlpha = true;
  }
  return { kind: "rgba", width, height, rgb, alpha: hasAlpha ? alpha : null };
}

function fitBox(srcW, srcH, maxW, maxH) {
  const scale = Math.min(maxW / srcW, maxH / srcH, 1);
  return { w: srcW * scale, h: srcH * scale };
}

/**
 * Generate a complete %PDF-1.7 Uint8Array for the given document object.
 * Never prints any watermark or "SAMPLE" stamp.
 */
export async function buildInvoicePdf(doc, { logoData = null } = {}) {
  const size = PAGE_SIZES[doc.paper] || PAGE_SIZES.letter;
  const W = size.width;
  const H = size.height;
  const M = 40;
  const contentW = W - M * 2;
  const calc = calculateDocument(doc);
  const currency = doc.currency || "USD";
  const docTypeInfo = DOC_TYPES[doc.docType] || DOC_TYPES.invoice;
  const titleText = (doc.docTitle || docTypeInfo.defaultTitle || "Invoice").trim();
  const invNum = (doc.invoiceNumber || "0042").trim();
  const isClassic = (doc.layout || "classic") === "classic";

  const INK = rgbColor("#1C2430");
  const MUTED = rgbColor("#4B4660");
  const INDIGO = rgbColor("#4338A8");
  const RULE = rgbColor("#C8C2D6");
  const STUB_BG = rgbColor("#F3F0FA");
  const BOX_BG = rgbColor("#F7F5FB");
  const FOOTER_GRAY = rgbColor("#6B6480");

  // Multi-page builder
  const pages = [];
  let cmds = [];
  let y = H - M;

  const pushPage = () => {
    pages.push(cmds);
    cmds = [];
    y = H - M;
  };

  const drawText = (text, x, baselineY, fontSize, { bold = false, color = INK, align = "left" } = {}) => {
    const str = String(text ?? "");
    if (!str) return;
    let drawX = x;
    if (align === "right") {
      drawX = x - measureText(str, fontSize, bold);
    } else if (align === "center") {
      drawX = x - measureText(str, fontSize, bold) / 2;
    }
    cmds.push(`BT ${color} rg ${bold ? "/F2" : "/F1"} ${fmt(fontSize)} Tf ${fmt(drawX)} ${fmt(baselineY)} Td ${encodeWinAnsiString(str)} Tj ET`);
  };

  const drawLine = (x1, y1, x2, y2, { width = 0.75, color = RULE, dash = null } = {}) => {
    cmds.push("q");
    cmds.push(`${fmt(width)} w ${color} RG`);
    if (dash) cmds.push(`[${dash}] 0 d`);
    cmds.push(`${fmt(x1)} ${fmt(y1)} m ${fmt(x2)} ${fmt(y2)} l S`);
    cmds.push("Q");
  };

  const drawRect = (x, rectY, w, h, { fill = null, stroke = null, lineWidth = 0.75 } = {}) => {
    cmds.push("q");
    if (fill) cmds.push(`${fill} rg`);
    if (stroke) cmds.push(`${fmt(lineWidth)} w ${stroke} RG`);
    cmds.push(`${fmt(x)} ${fmt(rectY)} ${fmt(w)} ${fmt(h)} re ${fill && stroke ? "B" : fill ? "f" : "S"}`);
    cmds.push("Q");
  };

  // Column geometry for line items table
  const colDescX = M + 6;
  const colQtyX = W - M - 185;
  const colRateX = W - M - 95;
  const colAmtX = W - M - 6;
  const descMaxW = colQtyX - colDescX - 38;

  const drawTableHeader = (topY) => {
    drawRect(M, topY - 22, contentW, 22, { fill: BOX_BG });
    drawLine(M, topY - 22, W - M, topY - 22, { width: 1, color: INDIGO });
    drawText("DESCRIPTION", colDescX, topY - 14.5, 8.5, { bold: true, color: MUTED });
    drawText("QTY", colQtyX, topY - 14.5, 8.5, { bold: true, color: MUTED, align: "right" });
    drawText("RATE", colRateX, topY - 14.5, 8.5, { bold: true, color: MUTED, align: "right" });
    drawText("AMOUNT", colAmtX, topY - 14.5, 8.5, { bold: true, color: MUTED, align: "right" });
    return topY - 26;
  };

  // === PAGE 1 HEADER ===
  if (isClassic) {
    // Stub band at top of sheet
    const stubH = 54;
    drawRect(M, y - stubH, contentW, stubH, { fill: STUB_BG });
    drawText(titleText.toUpperCase(), M + 14, y - 34, 20, { bold: true, color: INDIGO });
    drawText(`No. ${invNum}`, W - M - 14, y - 32, 13, { bold: true, color: INK, align: "right" });
    y -= stubH;
    // Dashed perforation line
    drawLine(M, y, W - M, y, { width: 0.9, color: RULE, dash: "4 3" });
    y -= 20;
  } else {
    // Clean header
    drawText(titleText, M, y - 22, 22, { bold: true, color: INK });
    drawText(`No. ${invNum}`, W - M, y - 20, 12, { bold: true, color: MUTED, align: "right" });
    y -= 34;
    drawLine(M, y, W - M, y, { width: 1.5, color: INDIGO });
    y -= 18;
  }

  // Logo + Dates row / From + Bill To block
  const topBlockY = y;
  let leftY = topBlockY;
  if (logoData) {
    const fitted = fitBox(logoData.width, logoData.height, 180, 70);
    cmds.push(`q ${fmt(fitted.w)} 0 0 ${fmt(fitted.h)} ${fmt(M)} ${fmt(leftY - fitted.h)} cm /Im1 Do Q`);
    leftY -= fitted.h + 12;
  }

  // From block (left column)
  const colW = (contentW - 24) / 2;
  drawText("FROM", M, leftY - 9, 8.5, { bold: true, color: MUTED });
  leftY -= 24;
  if (doc.fromName) {
    for (const ln of wrapText(doc.fromName, colW, 11, true)) {
      drawText(ln, M, leftY, 11, { bold: true, color: INK });
      leftY -= 14;
    }
  }
  if (doc.fromAddress) {
    for (const ln of wrapText(doc.fromAddress, colW, 9.5, false)) {
      drawText(ln, M, leftY, 9.5, { color: MUTED });
      leftY -= 13;
    }
  }
  if (doc.regNumber && doc.regNumber.trim()) {
    const regLbl = (doc.regLabel || "Tax ID").replace(/\s*\(optional\)/i, "");
    drawText(`${regLbl}: ${doc.regNumber.trim()}`, M, leftY - 2, 9.5, { bold: true, color: INK });
    leftY -= 15;
  }

  // Right column: Dates + Bill To
  let rightY = topBlockY;
  const rightX = M + colW + 24;
  const metaRows = [];
  if (doc.issueDate) metaRows.push(["Issue date", doc.issueDate]);
  if (docTypeInfo.showValidUntil) {
    if (doc.validUntil) metaRows.push(["Valid until", doc.validUntil]);
  } else if (doc.dueDate) {
    metaRows.push(["Due date", doc.dueDate]);
  }
  for (const [k, v] of metaRows) {
    drawText(k, rightX, rightY - 9, 9, { color: MUTED });
    drawText(v, W - M, rightY - 9, 9.5, { bold: true, color: INK, align: "right" });
    rightY -= 15;
  }
  rightY -= 6;
  drawText("BILL TO", rightX, rightY - 9, 8.5, { bold: true, color: MUTED });
  rightY -= 24;
  if (doc.billToName) {
    for (const ln of wrapText(doc.billToName, colW, 11, true)) {
      drawText(ln, rightX, rightY, 11, { bold: true, color: INK });
      rightY -= 14;
    }
  }
  if (doc.billToAddress) {
    for (const ln of wrapText(doc.billToAddress, colW, 9.5, false)) {
      drawText(ln, rightX, rightY, 9.5, { color: MUTED });
      rightY -= 13;
    }
  }

  y = Math.min(leftY, rightY) - 18;

  // === LINE ITEMS TABLE ===
  y = drawTableHeader(y);
  const bottomLimit = M + 42;

  for (const line of calc.activeLines) {
    const wrappedDesc = wrapText(line.description, descMaxW, 10, false);
    const rowH = Math.max(24, wrappedDesc.length * 13 + 11);

    if (y - rowH < bottomLimit) {
      pushPage();
      drawText(`${titleText} — No. ${invNum} (continued)`, M, y - 10, 9.5, { bold: true, color: MUTED });
      y -= 24;
      y = drawTableHeader(y);
    }

    let textY = y - 14;
    for (const dl of wrappedDesc) {
      drawText(dl, colDescX, textY, 10, { color: INK });
      textY -= 13;
    }
    drawText(line.qty, colQtyX, y - 14, 10, { color: INK, align: "right" });
    drawText(formatMoney(line.rateCents || 0, currency, { forPdf: true }), colRateX, y - 14, 10, { color: INK, align: "right" });
    drawText(formatMoney(line.amountCents, currency, { forPdf: true }), colAmtX, y - 14, 10, { bold: true, color: INK, align: "right" });

    y -= rowH;
    drawLine(M, y, W - M, y, { width: 0.5, color: RULE });
  }

  // === TOTALS BLOCK ===
  const summaryRows = [];
  summaryRows.push({ label: "Subtotal", value: formatMoney(calc.subtotalCents, currency, { forPdf: true }) });
  if (calc.discountCents > 0) {
    const dLabel = doc.discountType === "percent" ? `Discount (${doc.discountValue}%)` : "Discount";
    summaryRows.push({ label: dLabel, value: "-" + formatMoney(calc.discountCents, currency, { forPdf: true }) });
  }
  const taxRateNum = Number(doc.taxRate || 0);
  const taxLabelText = (doc.taxLabel || "Tax").trim();
  const taxRowLabel = doc.pricesIncludeTax
    ? `${taxLabelText} (${taxRateNum}% included)`
    : `${taxLabelText} (${taxRateNum}%)`;
  summaryRows.push({ label: taxRowLabel, value: formatMoney(calc.taxCents, currency, { forPdf: true }) });
  summaryRows.push({ label: "Total", value: formatMoney(calc.totalCents, currency, { forPdf: true }), strong: true });

  if (docTypeInfo.showBalanceDue) {
    if (calc.amountPaidCents > 0) {
      summaryRows.push({ label: "Amount paid", value: "-" + formatMoney(calc.amountPaidCents, currency, { forPdf: true }) });
    }
    summaryRows.push({ label: "Balance due", value: formatMoney(calc.balanceDueCents, currency, { forPdf: true }), highlight: true });
  }

  const totalsH = summaryRows.length * 20 + 24;
  if (y - totalsH - 16 < bottomLimit) {
    pushPage();
  }

  y -= 14;
  const boxW = 240;
  const boxX = W - M - boxW;
  let ty = y;

  for (const row of summaryRows) {
    if (row.highlight) {
      drawRect(boxX, ty - 22, boxW, 24, { fill: BOX_BG });
      drawLine(boxX, ty + 2, boxX + boxW, ty + 2, { width: 1.2, color: INDIGO });
      drawText(row.label, boxX + 10, ty - 14, 11, { bold: true, color: INDIGO });
      drawText(row.value, boxX + boxW - 10, ty - 14, 11.5, { bold: true, color: INDIGO, align: "right" });
      ty -= 26;
    } else if (row.strong) {
      drawLine(boxX, ty + 2, boxX + boxW, ty + 2, { width: 0.75, color: RULE });
      drawText(row.label, boxX + 10, ty - 13, 10.5, { bold: true, color: INK });
      drawText(row.value, boxX + boxW - 10, ty - 13, 10.5, { bold: true, color: INK, align: "right" });
      ty -= 22;
    } else {
      drawText(row.label, boxX + 10, ty - 12, 9.5, { color: MUTED });
      drawText(row.value, boxX + boxW - 10, ty - 12, 9.5, { color: INK, align: "right" });
      ty -= 18;
    }
  }

  // Notes & Payment details (left of totals or below if tall)
  const noteBlocks = [];
  if (doc.paymentDetails && doc.paymentDetails.trim()) {
    noteBlocks.push({ heading: "PAYMENT DETAILS", body: doc.paymentDetails.trim() });
  }
  if (doc.notes && doc.notes.trim()) {
    noteBlocks.push({ heading: "NOTES", body: doc.notes.trim() });
  }

  if (noteBlocks.length > 0) {
    const notesMaxW = contentW - boxW - 24;
    let ny = y;
    for (const blk of noteBlocks) {
      const wrapped = wrapText(blk.body, notesMaxW, 9, false);
      const blkH = 16 + wrapped.length * 12 + 10;
      if (ny - blkH < bottomLimit) {
        pushPage();
        ny = y;
      }
      drawText(blk.heading, M, ny - 9, 8.5, { bold: true, color: MUTED });
      ny -= 21;
      for (const line of wrapped) {
        drawText(line, M, ny, 9, { color: INK });
        ny -= 12;
      }
      ny -= 10;
    }
  }

  pages.push(cmds);

  // Add footers to every page
  const totalPages = pages.length;
  for (let p = 0; p < totalPages; p++) {
    const footerY = 20;
    pages[p].push(`BT ${FOOTER_GRAY} rg /F1 8 Tf ${fmt(M)} ${fmt(footerY)} Td ${encodeWinAnsiString("Made with stubquill.vercel.app")} Tj ET`);
    if (totalPages > 1) {
      const pageLabel = `Page ${p + 1} of ${totalPages}`;
      const px = W - M - measureText(pageLabel, 8, false);
      pages[p].push(`BT ${FOOTER_GRAY} rg /F1 8 Tf ${fmt(px)} ${fmt(footerY)} Td ${encodeWinAnsiString(pageLabel)} Tj ET`);
    }
  }

  // === ASSEMBLE PDF OBJECTS ===
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(null); // 1
  const pagesId = addObj(null);   // 2
  const fontRegId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const fontBoldId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");

  let imageObjId = null;
  if (logoData) {
    if (logoData.kind === "jpeg") {
      const cs = logoData.components === 1 ? "/DeviceGray" : "/DeviceRGB";
      imageObjId = addObj({
        dict: `<< /Type /XObject /Subtype /Image /Width ${logoData.width} /Height ${logoData.height} /ColorSpace ${cs} /BitsPerComponent 8 /Filter /DCTDecode /Length ${logoData.bytes.length} >>`,
        stream: logoData.bytes,
      });
    } else if (logoData.kind === "rgba") {
      let smaskId = null;
      if (logoData.alpha) {
        const aDef = await deflateBytes(logoData.alpha);
        const filterStr = aDef.compressed ? "/Filter /FlateDecode " : "";
        smaskId = addObj({
          dict: `<< /Type /XObject /Subtype /Image /Width ${logoData.width} /Height ${logoData.height} /ColorSpace /DeviceGray /BitsPerComponent 8 ${filterStr}/Length ${aDef.bytes.length} >>`,
          stream: aDef.bytes,
        });
      }
      const rgbDef = await deflateBytes(logoData.rgb);
      const filterStr = rgbDef.compressed ? "/Filter /FlateDecode " : "";
      const smaskStr = smaskId ? `/SMask ${smaskId} 0 R ` : "";
      imageObjId = addObj({
        dict: `<< /Type /XObject /Subtype /Image /Width ${logoData.width} /Height ${logoData.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 ${smaskStr}${filterStr}/Length ${rgbDef.bytes.length} >>`,
        stream: rgbDef.bytes,
      });
    }
  }

  const encoder = new TextEncoder();
  const pageIds = [];
  for (const pageCmds of pages) {
    const streamStr = pageCmds.join("\n") + "\n";
    const streamBytes = encoder.encode(streamStr);
    const contentId = addObj({
      dict: `<< /Length ${streamBytes.length} >>`,
      stream: streamBytes,
    });
    const xobjRes = imageObjId ? ` /XObject << /Im1 ${imageObjId} 0 R >>` : "";
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${fmt(W)} ${fmt(H)}] /Resources << /Font << /F1 ${fontRegId} 0 R /F2 ${fontBoldId} 0 R >>${xobjRes} >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  const infoId = addObj(
    `<< /Title ${encodeWinAnsiString(`${titleText} ${invNum}`)} /Creator (Stubquill) /Producer (Stubquill PDF Engine) >>`
  );

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  // Serialize binary PDF 1.7
  const chunks = [];
  let offset = 0;
  const pushBytes = (u8) => {
    chunks.push(u8);
    offset += u8.length;
  };
  const pushStr = (s) => pushBytes(encoder.encode(s));

  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x37, 0x0A, 0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

  const xrefOffsets = [0];
  for (let i = 0; i < objects.length; i++) {
    xrefOffsets.push(offset);
    const obj = objects[i];
    pushStr(`${i + 1} 0 obj\n`);
    if (typeof obj === "string") {
      pushStr(obj + "\nendobj\n");
    } else {
      pushStr(obj.dict + "\nstream\n");
      pushBytes(obj.stream);
      pushStr("\nendstream\nendobj\n");
    }
  }

  const xrefStart = offset;
  pushStr(`xref\n0 ${objects.length + 1}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i <= objects.length; i++) {
    pushStr(String(xrefOffsets[i]).padStart(10, "0") + " 00000 n \n");
  }
  pushStr(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const finalPdf = new Uint8Array(offset);
  let pos = 0;
  for (const c of chunks) {
    finalPdf.set(c, pos);
    pos += c.length;
  }
  return finalPdf;
}

export function getPdfFilename(doc) {
  const info = DOC_TYPES[doc.docType] || DOC_TYPES.invoice;
  const safeNum = String(doc.invoiceNumber || "0042").trim().replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "0042";
  return `${info.filePrefix}-${safeNum}.pdf`;
}
