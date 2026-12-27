import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { calculateDocument, formatMoney, COUNTRY_PRESETS } from "../js/calc.js";
import { buildInvoicePdf, collectUnsupportedChars } from "../js/pdf.js";

// 1. Calculation tests from blueprint §5.1
{
  const r1 = calculateDocument({ items: [{ description: "A", qty: "3", rate: "0.10" }], taxRate: "0" });
  assert.equal(r1.subtotalCents, 30, "3 x 0.10 = 0.30");

  const r2 = calculateDocument({ items: [{ description: "B", qty: "3", rate: "19.99" }], taxRate: "0" });
  assert.equal(r2.subtotalCents, 5997, "19.99 x 3 = 59.97");

  const sampleItems = [
    { description: "Logo sketches", qty: "3", rate: "120.00" },
    { description: "Menu board design", qty: "1", rate: "260.00" },
    { description: "Print-ready files", qty: "2", rate: "45.00" },
  ];
  const rUk = calculateDocument({ items: sampleItems, taxRate: "20" });
  assert.equal(rUk.subtotalCents, 71000);
  assert.equal(rUk.taxCents, 14200, "20% VAT on 710.00 = 142.00");
  assert.equal(rUk.totalCents, 85200);

  const rAu = calculateDocument({ items: sampleItems, taxRate: "10" });
  assert.equal(rAu.taxCents, 7100, "10% GST on 710.00 = 71.00");
  assert.equal(rAu.totalCents, 78100);

  const rCa = calculateDocument({ items: sampleItems, taxRate: "5" });
  assert.equal(rCa.taxCents, 3550, "5% GST on 710.00 = 35.50");
  assert.equal(rCa.totalCents, 74550);

  // Prices include tax (AU 10% inclusive on 110.00 -> tax = 10.00)
  const rInc = calculateDocument({ items: [{ description: "Service", qty: "1", rate: "110.00" }], taxRate: "10", pricesIncludeTax: true });
  assert.equal(rInc.taxCents, 1000);
  assert.equal(rInc.totalCents, 11000);

  // Discount before tax + amount paid
  const rDisc = calculateDocument({
    items: [{ description: "Work", qty: "1", rate: "200.00" }],
    discountType: "percent",
    discountValue: "10",
    taxRate: "20",
    amountPaid: "50.00",
  });
  assert.equal(rDisc.discountCents, 2000);
  assert.equal(rDisc.taxableCents, 18000);
  assert.equal(rDisc.taxCents, 3600);
  assert.equal(rDisc.totalCents, 21600);
  assert.equal(rDisc.balanceDueCents, 16600);

  // Negative rejected inline & blank skipped
  const rNeg = calculateDocument({
    items: [
      { description: "", qty: "", rate: "" },
      { description: "Bad", qty: "-2", rate: "10" },
    ],
    taxRate: "0",
  });
  assert.equal(rNeg.activeLines.length, 1);
  assert.equal(rNeg.hasErrors, true);
  assert.ok(rNeg.errors.item_1.qty);
}

// 2. WinAnsi unsupported char detection
{
  const bad = collectUnsupportedChars({ fromName: "Café Studio £100 🚀 日本" });
  assert.deepEqual(bad, ["🚀", "日", "本"]);
}

// 3. PDF generation tests (Letter, A4 UK VAT with £ and é, 30-item multi-page, transparent PNG logo)
fs.mkdirSync("test-pdfs", { recursive: true });

const baseDoc = {
  docType: "invoice",
  docTitle: "Invoice",
  invoiceNumber: "0042",
  fromName: "North & Pine Studio",
  fromAddress: "18 Alder Street\nPortland, OR 97204",
  billToName: "Harbour Lane Café",
  billToAddress: "42 Pier Road\nBrighton BN1 1AA",
  issueDate: "2026-12-27",
  dueDate: "2027-01-10",
  currency: "USD",
  paper: "letter",
  layout: "classic",
  taxLabel: "Sales tax",
  taxRate: "0",
  items: [
    { description: "Logo sketches", qty: "3", rate: "120.00" },
    { description: "Menu board design", qty: "1", rate: "260.00" },
    { description: "Print-ready files", qty: "2", rate: "45.00" },
  ],
  notes: "Thank you for your business.",
};

// 3a. US Letter
const pdfUs = await buildInvoicePdf(baseDoc);
assert.equal(new TextDecoder().decode(pdfUs.slice(0, 8)), "%PDF-1.7");
fs.writeFileSync("test-pdfs/us-letter.pdf", pdfUs);
const infoUs = execFileSync("pdfinfo", ["test-pdfs/us-letter.pdf"], { encoding: "utf8" });
const textUs = execFileSync("pdftotext", ["test-pdfs/us-letter.pdf", "-"], { encoding: "utf8" });
assert.match(infoUs, /612 x 792 pts/);
assert.match(textUs, /\$710\.00/);
assert.match(textUs, /Harbour Lane Café/);
assert.doesNotMatch(textUs, /SAMPLE/);

// 3b. UK VAT A4 with transparent PNG logo & £
const rgb = new Uint8Array(40 * 20 * 3);
const alpha = new Uint8Array(40 * 20);
for (let i = 0; i < 40 * 20; i++) {
  rgb[i * 3] = 67; rgb[i * 3 + 1] = 56; rgb[i * 3 + 2] = 168;
  alpha[i] = i % 40 < 20 ? 255 : 128;
}
const pdfUk = await buildInvoicePdf(
  { ...baseDoc, paper: "a4", currency: "GBP", docTitle: "VAT Invoice", taxLabel: "VAT", taxRate: "20", regLabel: "VAT number", regNumber: "GB 123 4567 89" },
  { logoData: { kind: "rgba", width: 40, height: 20, rgb, alpha } }
);
fs.writeFileSync("test-pdfs/uk-a4.pdf", pdfUk);
const infoUk = execFileSync("pdfinfo", ["test-pdfs/uk-a4.pdf"], { encoding: "utf8" });
const textUk = execFileSync("pdftotext", ["test-pdfs/uk-a4.pdf", "-"], { encoding: "utf8" });
assert.match(infoUk, /595\.28 x 841\.89 pts/);
assert.match(textUk, /£142\.00/);
assert.match(textUk, /£852\.00/);
assert.match(textUk, /GB 123 4567 89/);
assert.doesNotMatch(textUk, /SAMPLE/);

// 3c. 30-item multi-page test
const items30 = Array.from({ length: 30 }, (_, i) => ({
  description: `Design deliverable #${i + 1}`,
  qty: "1",
  rate: "25.00",
}));
const pdfMulti = await buildInvoicePdf({ ...baseDoc, items: items30 });
fs.writeFileSync("test-pdfs/multi-30.pdf", pdfMulti);
const infoMulti = execFileSync("pdfinfo", ["test-pdfs/multi-30.pdf"], { encoding: "utf8" });
const textMulti = execFileSync("pdftotext", ["test-pdfs/multi-30.pdf", "-"], { encoding: "utf8" });
assert.match(infoMulti, /Pages:\s+2/);
assert.match(textMulti, /Page 1 of 2/);
assert.match(textMulti, /Page 2 of 2/);
assert.match(textMulti, /\$750\.00/);

console.log("ALL ENGINE & PDF TESTS PASSED!");
console.log("US Letter pdfinfo:", infoUs.split("\n").filter(l => /Page size|Pages|Title/.test(l)).join(" | "));
console.log("UK A4 pdfinfo:", infoUk.split("\n").filter(l => /Page size|Pages|Title/.test(l)).join(" | "));
console.log("Multi-30 pdfinfo:", infoMulti.split("\n").filter(l => /Page size|Pages/.test(l)).join(" | "));
