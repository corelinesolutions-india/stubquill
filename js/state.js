// Stubquill state, localStorage (stubquill:v1), and #s= share link handling
import { COUNTRY_PRESETS, DOC_TYPES } from "./calc.js";

export const STORAGE_KEY = "stubquill:v1";

function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayIso(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return formatLocalDate(d);
}

export const PAGE_PRESETS = {
  home: {
    pageKey: "home",
    country: "US",
    docType: "invoice",
    docTitle: "Invoice",
    currency: "USD",
    paper: "letter",
    layout: "classic",
    taxLabel: "Sales tax",
    taxRate: "0",
    pricesIncludeTax: false,
    showLayoutKeys: false,
    openPaymentDetails: false,
    notes: "",
    items: null,
  },
  "invoice-generator": {
    pageKey: "invoice-generator",
    country: "US",
    docType: "invoice",
    docTitle: "Invoice",
    currency: "USD",
    paper: "letter",
    layout: "classic",
    taxLabel: "Sales tax",
    taxRate: "0",
    pricesIncludeTax: false,
    showLayoutKeys: false,
    openPaymentDetails: false,
    notes: "",
    items: null,
  },
  "invoice-template": {
    pageKey: "invoice-template",
    country: "US",
    docType: "invoice",
    docTitle: "Invoice",
    currency: "USD",
    paper: "letter",
    layout: "classic",
    taxLabel: "Sales tax",
    taxRate: "0",
    pricesIncludeTax: false,
    showLayoutKeys: true,
    openPaymentDetails: false,
    notes: "",
    items: null,
  },
  "vat-invoice-uk": {
    pageKey: "vat-invoice-uk",
    country: "UK",
    docType: "invoice",
    docTitle: "VAT Invoice",
    currency: "GBP",
    paper: "a4",
    layout: "classic",
    taxLabel: "VAT",
    taxRate: "20",
    pricesIncludeTax: false,
    showLayoutKeys: false,
    openPaymentDetails: false,
    notes: "",
    items: null,
  },
  "gst-invoice-canada": {
    pageKey: "gst-invoice-canada",
    country: "CA",
    docType: "invoice",
    docTitle: "Invoice",
    currency: "CAD",
    paper: "letter",
    layout: "classic",
    taxLabel: "GST/HST",
    taxRate: "5",
    pricesIncludeTax: false,
    showLayoutKeys: false,
    openPaymentDetails: false,
    notes: "",
    items: null,
  },
  "tax-invoice-australia": {
    pageKey: "tax-invoice-australia",
    country: "AU",
    docType: "invoice",
    docTitle: "Tax Invoice",
    currency: "AUD",
    paper: "a4",
    layout: "classic",
    taxLabel: "GST",
    taxRate: "10",
    pricesIncludeTax: false,
    showLayoutKeys: false,
    openPaymentDetails: false,
    notes: "",
    items: null,
  },
  "quote-generator": {
    pageKey: "quote-generator",
    country: "US",
    docType: "quote",
    docTitle: "Quote",
    currency: "USD",
    paper: "letter",
    layout: "classic",
    taxLabel: "Sales tax",
    taxRate: "0",
    pricesIncludeTax: false,
    showLayoutKeys: false,
    openPaymentDetails: false,
    notes: "Quote valid for 30 days from issue date.",
    items: null,
  },
  "estimate-template": {
    pageKey: "estimate-template",
    country: "US",
    docType: "estimate",
    docTitle: "Estimate",
    currency: "USD",
    paper: "letter",
    layout: "classic",
    taxLabel: "Sales tax",
    taxRate: "0",
    pricesIncludeTax: false,
    showLayoutKeys: false,
    openPaymentDetails: false,
    notes: "Prices are approximate.",
    items: null,
  },
  "freelance-invoice": {
    pageKey: "freelance-invoice",
    country: "US",
    docType: "invoice",
    docTitle: "Invoice",
    currency: "USD",
    paper: "letter",
    layout: "classic",
    taxLabel: "Sales tax",
    taxRate: "0",
    pricesIncludeTax: false,
    showLayoutKeys: false,
    openPaymentDetails: true,
    notes: "Net 14. Thank you for the project.",
    items: [
      { description: "UI design & wireframes (hours)", qty: "6", rate: "85.00" },
      { description: "Responsive front-end build (hours)", qty: "8", rate: "95.00" },
      { description: "Launch QA & handoff (hours)", qty: "2", rate: "85.00" },
    ],
  },
  "proforma-invoice": {
    pageKey: "proforma-invoice",
    country: "US",
    docType: "proforma",
    docTitle: "Proforma Invoice",
    currency: "USD",
    paper: "letter",
    layout: "classic",
    taxLabel: "Sales tax",
    taxRate: "0",
    pricesIncludeTax: false,
    showLayoutKeys: false,
    openPaymentDetails: false,
    notes: "Proforma invoice issued prior to delivery of goods or services.",
    items: null,
  },
};

export function createSampleDoc(pageKey = "home") {
  const preset = PAGE_PRESETS[pageKey] || PAGE_PRESETS.home;
  const countryInfo = COUNTRY_PRESETS[preset.country] || COUNTRY_PRESETS.US;
  const defaultItems = [
    { description: "Logo sketches", qty: "3", rate: "120.00" },
    { description: "Menu board design", qty: "1", rate: "260.00" },
    { description: "Print-ready files", qty: "2", rate: "45.00" },
  ];
  return {
    isSample: true,
    docType: preset.docType,
    docTitle: preset.docTitle,
    country: preset.country,
    currency: preset.currency,
    paper: preset.paper,
    layout: preset.layout,
    invoiceNumber: "0042",
    issueDate: getTodayIso(0),
    dueDate: getTodayIso(14),
    validUntil: getTodayIso(30),
    fromName: "North & Pine Studio",
    fromAddress: "18 Alder Street",
    regLabel: countryInfo.regLabel,
    regNumber: "",
    billToName: "Harbour Lane Cafe",
    billToAddress: "",
    taxLabel: preset.taxLabel,
    taxRate: preset.taxRate,
    pricesIncludeTax: preset.pricesIncludeTax,
    discountType: "none",
    discountValue: "",
    amountPaid: "",
    paymentDetails: preset.openPaymentDetails ? "Bank transfer — Account name: North & Pine Studio" : "",
    notes: preset.notes || "",
    logoDataUrl: "",
    items: (preset.items || defaultItems).map((it) => ({ ...it })),
  };
}

export function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearStorage() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function incrementInvoiceNumber(numStr) {
  const s = String(numStr || "0042").trim();
  const match = s.match(/^(.*?)(\d+)([^\d]*)$/);
  if (!match) return s + "-2";
  const prefix = match[1];
  const digits = match[2];
  const suffix = match[3];
  const next = String(Number(digits) + 1).padStart(digits.length, "0");
  return prefix + next + suffix;
}

// Compact base64url JSON share link (#s=...) — setup only, NO business or client details
export function encodeShareHash(doc) {
  const payload = {
    v: 1,
    dt: doc.docType,
    co: doc.country,
    cu: doc.currency,
    tl: String(doc.taxLabel || "").slice(0, 32),
    tr: String(doc.taxRate || "0").slice(0, 12),
    pi: doc.pricesIncludeTax ? 1 : 0,
    pa: doc.paper,
    la: doc.layout,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return "#s=" + b64;
}

export function parseShareHash(hashStr) {
  if (!hashStr || !hashStr.startsWith("#s=")) return { present: false };
  const raw = hashStr.slice(3).trim();
  if (!raw || raw.length > 512) return { present: true, error: true };
  try {
    const b64 = raw.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((raw.length + 3) % 4);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || parsed.v !== 1) return { present: true, error: true };
    if (!DOC_TYPES[parsed.dt] || !COUNTRY_PRESETS[parsed.co]) return { present: true, error: true };
    if (!["USD", "GBP", "CAD", "AUD", "EUR", "NZD"].includes(parsed.cu)) return { present: true, error: true };
    if (!["letter", "a4"].includes(parsed.pa)) return { present: true, error: true };
    if (!["classic", "clean"].includes(parsed.la)) return { present: true, error: true };
    return {
      present: true,
      error: false,
      setup: {
        docType: parsed.dt,
        country: parsed.co,
        currency: parsed.cu,
        taxLabel: String(parsed.tl || COUNTRY_PRESETS[parsed.co].taxLabel).slice(0, 32),
        taxRate: String(parsed.tr ?? "0").slice(0, 12),
        pricesIncludeTax: Boolean(parsed.pi),
        paper: parsed.pa,
        layout: parsed.la,
      },
    };
  } catch {
    return { present: true, error: true };
  }
}
