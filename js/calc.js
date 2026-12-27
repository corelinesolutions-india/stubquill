// Stubquill whole-cent calculation engine (zero floating-point drift)

export const CURRENCIES = {
  USD: { code: "USD", symbol: "$", pdfPrefix: "$", locale: "en-US", name: "US Dollar" },
  GBP: { code: "GBP", symbol: "£", pdfPrefix: "£", locale: "en-GB", name: "British Pound" },
  CAD: { code: "CAD", symbol: "CA$", pdfPrefix: "CA$", locale: "en-CA", name: "Canadian Dollar" },
  AUD: { code: "AUD", symbol: "A$", pdfPrefix: "A$", locale: "en-AU", name: "Australian Dollar" },
  EUR: { code: "EUR", symbol: "€", pdfPrefix: "€", locale: "en-IE", name: "Euro" },
  NZD: { code: "NZD", symbol: "NZ$", pdfPrefix: "NZ$", locale: "en-NZ", name: "New Zealand Dollar" },
};

export const COUNTRY_PRESETS = {
  US: {
    code: "US",
    label: "US",
    currency: "USD",
    paper: "letter",
    docTitle: "Invoice",
    taxLabel: "Sales tax",
    taxRate: "0",
    taxRateKeys: ["0", "5", "10", "20"],
    regLabel: "Business / Tax ID (optional)",
    regPlaceholder: "Optional EIN or tax ID",
    showRegByDefault: false,
  },
  UK: {
    code: "UK",
    label: "UK",
    currency: "GBP",
    paper: "a4",
    docTitle: "VAT Invoice",
    taxLabel: "VAT",
    taxRate: "20",
    taxRateKeys: ["20", "5", "0"],
    regLabel: "VAT number",
    regPlaceholder: "GB 123 4567 89",
    showRegByDefault: true,
  },
  CA: {
    code: "CA",
    label: "Canada",
    currency: "CAD",
    paper: "letter",
    docTitle: "Invoice",
    taxLabel: "GST/HST",
    taxRate: "5",
    taxRateKeys: ["0", "5", "13", "15"],
    regLabel: "GST/HST number",
    regPlaceholder: "12345 6789 RT0001",
    showRegByDefault: true,
  },
  AU: {
    code: "AU",
    label: "Australia",
    currency: "AUD",
    paper: "a4",
    docTitle: "Tax Invoice",
    taxLabel: "GST",
    taxRate: "10",
    taxRateKeys: ["0", "10"],
    regLabel: "ABN",
    regPlaceholder: "12 345 678 901",
    showRegByDefault: true,
  },
};

export const DOC_TYPES = {
  invoice: { id: "invoice", label: "Invoice", defaultTitle: "Invoice", filePrefix: "invoice", showBalanceDue: true, showValidUntil: false },
  quote: { id: "quote", label: "Quote", defaultTitle: "Quote", filePrefix: "quote", showBalanceDue: false, showValidUntil: true },
  estimate: { id: "estimate", label: "Estimate", defaultTitle: "Estimate", filePrefix: "estimate", showBalanceDue: false, showValidUntil: true },
  proforma: { id: "proforma", label: "Proforma", defaultTitle: "Proforma Invoice", filePrefix: "proforma-invoice", showBalanceDue: true, showValidUntil: false },
};

/**
 * Parse a decimal string into an exact BigInt representation { value, scale }.
 * Returns null if empty, or { error: true } if invalid or negative.
 */
export function parseDecimalInput(raw, { allowEmpty = true, allowNegative = false } = {}) {
  const s = String(raw ?? "").trim().replace(/,/g, "");
  if (s === "") {
    return allowEmpty ? { empty: true, value: 0n, scale: 0, number: 0 } : { error: "Enter a number" };
  }
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s)) {
    return { error: "Enter a valid number" };
  }
  const neg = s.startsWith("-");
  if (neg && !allowNegative) {
    return { error: "Cannot be negative" };
  }
  const unsigned = s.replace(/^[+-]/, "");
  const [whole = "0", frac = ""] = unsigned.split(".");
  const digits = (whole || "0") + frac;
  const big = BigInt(digits) * (neg ? -1n : 1n);
  return {
    empty: false,
    value: big,
    scale: frac.length,
    number: Number(s),
  };
}

/**
 * Divide BigInt num by positive BigInt den with exact half-up rounding (away from zero on .5).
 */
export function divRoundHalfUp(num, den) {
  if (den <= 0n) throw new Error("Denominator must be positive");
  const neg = num < 0n;
  const absNum = neg ? -num : num;
  const q = absNum / den;
  const r = absNum % den;
  const rounded = r * 2n >= den ? q + 1n : q;
  return neg ? -rounded : rounded;
}

/**
 * Compute integer cents for qty * rate using exact BigInt math, rounded half-up.
 */
export function multiplyToCents(qtyParsed, rateParsed) {
  const prod = qtyParsed.value * rateParsed.value * 100n;
  const scale = qtyParsed.scale + rateParsed.scale;
  const den = 10n ** BigInt(scale);
  return Number(divRoundHalfUp(prod, den));
}

/**
 * Convert a parsed decimal directly to integer cents, rounded half-up.
 */
export function decimalToCents(parsed) {
  if (parsed.empty) return 0;
  const num = parsed.value * 100n;
  const den = 10n ** BigInt(parsed.scale);
  return Number(divRoundHalfUp(num, den));
}

/**
 * Apply percentage (parsed decimal) to integer cents, rounded half-up.
 */
export function percentOfCents(baseCents, pctParsed) {
  if (pctParsed.empty || pctParsed.value === 0n) return 0;
  const num = BigInt(baseCents) * pctParsed.value;
  const den = 100n * (10n ** BigInt(pctParsed.scale));
  return Number(divRoundHalfUp(num, den));
}

/**
 * Back tax out of a tax-inclusive total:
 * net = roundHalfUp(total / (1 + rate/100))
 * tax = total - net
 */
export function extractInclusiveTax(totalCents, rateParsed) {
  if (rateParsed.empty || rateParsed.value <= 0n) return 0;
  const scaleFactor = 10n ** BigInt(rateParsed.scale);
  const num = BigInt(totalCents) * 100n * scaleFactor;
  const den = 100n * scaleFactor + rateParsed.value;
  const netCents = Number(divRoundHalfUp(num, den));
  return totalCents - netCents;
}

export function formatMoney(cents, currencyCode = "USD", { forPdf = false } = {}) {
  const info = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const amount = cents / 100;
  if (forPdf) {
    const neg = cents < 0;
    const abs = Math.abs(cents);
    const whole = Math.floor(abs / 100);
    const frac = String(abs % 100).padStart(2, "0");
    const withCommas = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + info.pdfPrefix + withCommas + "." + frac;
  }
  try {
    return new Intl.NumberFormat(info.locale, {
      style: "currency",
      currency: info.code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return info.symbol + amount.toFixed(2);
  }
}

export function calculateDocument(doc) {
  const errors = {};
  const lines = [];
  let subtotalCents = 0;

  (doc.items || []).forEach((item, idx) => {
    const desc = String(item.description ?? "").trim();
    const qtyStr = String(item.qty ?? "").trim();
    const rateStr = String(item.rate ?? "").trim();

    const isBlank = desc === "" && qtyStr === "" && rateStr === "";
    if (isBlank) {
      lines.push({ index: idx, skipped: true, description: "", qty: "", rate: "", amountCents: 0 });
      return;
    }

    const qtyP = parseDecimalInput(qtyStr === "" ? "0" : qtyStr);
    const rateP = parseDecimalInput(rateStr === "" ? "0" : rateStr);

    const lineErr = {};
    if (qtyP.error) lineErr.qty = qtyP.error;
    if (rateP.error) lineErr.rate = rateP.error;
    if (Object.keys(lineErr).length > 0) {
      errors[`item_${idx}`] = lineErr;
      lines.push({ index: idx, skipped: false, error: lineErr, description: desc, qty: qtyStr, rate: rateStr, amountCents: 0 });
      return;
    }

    const amountCents = multiplyToCents(qtyP, rateP);
    subtotalCents += amountCents;
    lines.push({
      index: idx,
      skipped: false,
      description: desc || "Item",
      qty: qtyStr || "0",
      rate: rateStr || "0",
      rateCents: decimalToCents(rateP),
      amountCents,
    });
  });

  // Discount (applied to subtotal before tax)
  let discountCents = 0;
  const discountType = doc.discountType || "none";
  if (discountType !== "none") {
    const discP = parseDecimalInput(doc.discountValue ?? "0");
    if (discP.error) {
      errors.discount = discP.error;
    } else if (discountType === "percent") {
      if (discP.number > 100) {
        errors.discount = "Discount cannot exceed 100%";
      } else {
        discountCents = Math.min(subtotalCents, percentOfCents(subtotalCents, discP));
      }
    } else if (discountType === "amount") {
      discountCents = Math.min(subtotalCents, decimalToCents(discP));
    }
  }

  const taxableCents = Math.max(0, subtotalCents - discountCents);

  // Tax
  let taxCents = 0;
  let totalCents = taxableCents;
  const taxP = parseDecimalInput(doc.taxRate ?? "0");
  if (taxP.error) {
    errors.taxRate = taxP.error;
  } else if (taxP.number > 100) {
    errors.taxRate = "Tax rate cannot exceed 100%";
  } else if (doc.pricesIncludeTax) {
    taxCents = extractInclusiveTax(taxableCents, taxP);
    totalCents = taxableCents;
  } else {
    taxCents = percentOfCents(taxableCents, taxP);
    totalCents = taxableCents + taxCents;
  }

  // Amount paid & Balance due
  let amountPaidCents = 0;
  const paidP = parseDecimalInput(doc.amountPaid ?? "");
  if (paidP.error) {
    errors.amountPaid = paidP.error;
  } else if (!paidP.empty) {
    amountPaidCents = decimalToCents(paidP);
  }
  const balanceDueCents = totalCents - amountPaidCents;

  return {
    lines,
    activeLines: lines.filter((l) => !l.skipped),
    subtotalCents,
    discountCents,
    taxableCents,
    taxCents,
    totalCents,
    amountPaidCents,
    balanceDueCents,
    errors,
    hasErrors: Object.keys(errors).length > 0,
  };
}
