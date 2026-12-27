// Stubquill interactive invoice pad controller
import { CURRENCIES, COUNTRY_PRESETS, DOC_TYPES, calculateDocument, formatMoney } from "./calc.js";
import { buildInvoicePdf, collectUnsupportedChars, getPdfFilename, prepareLogoFromDataUrl } from "./pdf.js";
import {
  PAGE_PRESETS,
  createSampleDoc,
  readStorage,
  writeStorage,
  clearStorage,
  incrementInvoiceNumber,
  encodeShareHash,
  parseShareHash,
} from "./state.js";

// Mobile nav toggle works on every page including /about, /privacy, /404
function initHeaderNav() {
  const toggle = document.getElementById("menu-toggle");
  const mobileNav = document.getElementById("nav-mobile");
  if (!toggle || !mobileNav) return;
  toggle.addEventListener("click", () => {
    const open = mobileNav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
}

// Register service worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}

function initTool() {
  const root = document.getElementById("app-root");
  if (!root) return;

  const pageKey = root.dataset.page || "home";
  const pagePreset = PAGE_PRESETS[pageKey] || PAGE_PRESETS.home;

  let doc = createSampleDoc(pageKey);
  let shareMode = false;
  let lastRemovedItem = null;
  let restoredNotice = false;
  let damagedShareNotice = false;

  // 1. Check storage (read-only on load; never writes localStorage on sample load!)
  const stored = readStorage();
  if (stored) {
    if (stored.savedBusiness) {
      const b = stored.savedBusiness;
      if (b.fromName) doc.fromName = b.fromName;
      if (b.fromAddress !== undefined) doc.fromAddress = b.fromAddress;
      if (b.regNumber !== undefined) doc.regNumber = b.regNumber;
      if (b.paymentDetails !== undefined) doc.paymentDetails = b.paymentDetails;
      if (b.logoDataUrl) doc.logoDataUrl = b.logoDataUrl;
      doc.isSample = false;
      restoredNotice = true;
    }
    if (stored.lastSettings && (pageKey === "home" || stored.lastPageKey === pageKey)) {
      const s = stored.lastSettings;
      if (DOC_TYPES[s.docType]) doc.docType = s.docType;
      if (COUNTRY_PRESETS[s.country]) {
        doc.country = s.country;
        doc.regLabel = COUNTRY_PRESETS[s.country].regLabel;
      }
      if (CURRENCIES[s.currency]) doc.currency = s.currency;
      if (s.taxLabel !== undefined) doc.taxLabel = s.taxLabel;
      if (s.taxRate !== undefined) doc.taxRate = s.taxRate;
      if (s.pricesIncludeTax !== undefined) doc.pricesIncludeTax = Boolean(s.pricesIncludeTax);
      if (s.paper === "letter" || s.paper === "a4") doc.paper = s.paper;
      if (s.layout === "classic" || s.layout === "clean") doc.layout = s.layout;
      if (s.docTitle) doc.docTitle = s.docTitle;
      restoredNotice = true;
    }
  }

  // 2. Check #s= share link (applies for this visit, NEVER overwrites stubquill:v1)
  const shareResult = parseShareHash(window.location.hash);
  if (shareResult.present) {
    if (shareResult.error) {
      damagedShareNotice = true;
    } else {
      shareMode = true;
      const s = shareResult.setup;
      doc.docType = s.docType;
      doc.country = s.country;
      doc.currency = s.currency;
      doc.taxLabel = s.taxLabel;
      doc.taxRate = s.taxRate;
      doc.pricesIncludeTax = s.pricesIncludeTax;
      doc.paper = s.paper;
      doc.layout = s.layout;
      doc.regLabel = COUNTRY_PRESETS[s.country].regLabel;
      doc.docTitle = s.docType === "invoice" ? COUNTRY_PRESETS[s.country].docTitle : DOC_TYPES[s.docType].defaultTitle;
    }
  }

  // DOM References
  const $ = (id) => document.getElementById(id);
  const elDownloadBtn = $("btn-download");
  const elPrintBtn = $("btn-print");
  const elSwitchBtn = $("btn-switch-invoice");
  const elNotice = $("notice-bar");
  const elNoticeText = $("notice-text");
  const elNoticeAct = $("notice-action");
  const elWinAnsiWarn = $("winansi-warn");

  // Pad preview elements
  const elPadSheet = $("pad-sheet");
  const elPadTitle = $("pad-title");
  const elPadNum = $("pad-number");
  const elPadLogoWrap = $("pad-logo-wrap");
  const elPadLogoImg = $("pad-logo-img");
  const elPadFromName = $("pad-from-name");
  const elPadFromAddr = $("pad-from-addr");
  const elPadReg = $("pad-reg");
  const elPadBillName = $("pad-bill-name");
  const elPadBillAddr = $("pad-bill-addr");
  const elPadIssueDate = $("pad-issue-date");
  const elPadDueLabel = $("pad-due-label");
  const elPadDueDate = $("pad-due-date");
  const elPadItemsBody = $("pad-items-body");
  const elPadTotals = $("pad-totals");
  const elPadNotes = $("pad-notes");
  const elSampleStamp = $("sample-stamp");

  // Form inputs
  const inpDocTitle = $("inp-doc-title");
  const inpNumber = $("inp-number");
  const inpIssueDate = $("inp-issue-date");
  const inpDueDate = $("inp-due-date");
  const lblDueDate = $("lbl-due-date");
  const inpFromName = $("inp-from-name");
  const inpFromAddr = $("inp-from-addr");
  const inpRegNumber = $("inp-reg-number");
  const lblRegNumber = $("lbl-reg-number");
  const inpBillName = $("inp-bill-name");
  const inpBillAddr = $("inp-bill-addr");
  const inpTaxLabel = $("inp-tax-label");
  const inpTaxRate = $("inp-tax-rate");
  const errTaxRate = $("err-tax-rate");
  const btnTaxInc = $("btn-tax-inclusive");
  const inpDiscVal = $("inp-discount-val");
  const wrapDiscVal = $("wrap-discount-val");
  const errDiscVal = $("err-discount");
  const inpAmountPaid = $("inp-amount-paid");
  const wrapAmountPaid = $("wrap-amount-paid");
  const errAmountPaid = $("err-amount-paid");
  const inpPayment = $("inp-payment");
  const inpNotes = $("inp-notes");
  const inpLogoFile = $("inp-logo-file");
  const btnAddLogo = $("btn-add-logo");
  const btnRemoveLogo = $("btn-remove-logo");
  const errLogo = $("err-logo");
  const elItemList = $("item-list");
  const btnAddItem = $("btn-add-item");
  const btnSaveBiz = $("btn-save-biz");
  const btnCopyLink = $("btn-copy-link");
  const btnReset = $("btn-reset");
  const elRecentBox = $("recent-box");
  const elRecentList = $("recent-list");

  // Currency listbox
  const btnCurrTrigger = $("btn-currency-trigger");
  const elCurrLabel = $("currency-trigger-label");
  const elCurrMenu = $("currency-listbox");
  const currCodes = Object.keys(CURRENCIES);
  let currActiveIdx = Math.max(0, currCodes.indexOf(doc.currency));

  function showNotice(msg, type = "info", actionLabel = "", onAction = null) {
    elNoticeText.textContent = msg;
    elNotice.className = "notice-bar" + (type === "ok" ? " is-ok" : type === "warn" ? " is-warn" : type === "error" ? " is-error" : "");
    if (actionLabel && onAction) {
      elNoticeAct.textContent = actionLabel;
      elNoticeAct.hidden = false;
      elNoticeAct.onclick = () => {
        onAction();
      };
    } else {
      elNoticeAct.hidden = true;
      elNoticeAct.onclick = null;
    }
    elNotice.hidden = false;
  }

  function hideNotice() {
    elNotice.hidden = true;
  }

  function persistSettings() {
    if (shareMode) return; // Never overwrite storage when opened from a share link
    const prev = readStorage() || {};
    prev.lastPageKey = pageKey;
    prev.lastSettings = {
      docType: doc.docType,
      docTitle: doc.docTitle,
      country: doc.country,
      currency: doc.currency,
      taxLabel: doc.taxLabel,
      taxRate: doc.taxRate,
      pricesIncludeTax: doc.pricesIncludeTax,
      paper: doc.paper,
      layout: doc.layout,
    };
    writeStorage(prev);
  }

  function markEdited() {
    if (doc.isSample) {
      doc.isSample = false;
    }
    persistSettings();
  }

  function syncFormFromDoc() {
    inpDocTitle.value = doc.docTitle;
    inpNumber.value = doc.invoiceNumber;
    inpIssueDate.value = doc.issueDate;
    const isQuoteLike = DOC_TYPES[doc.docType].showValidUntil;
    lblDueDate.textContent = isQuoteLike ? "Valid until" : "Due date";
    inpDueDate.value = isQuoteLike ? doc.validUntil : doc.dueDate;
    inpFromName.value = doc.fromName;
    inpFromAddr.value = doc.fromAddress;
    lblRegNumber.textContent = doc.regLabel || "Business / Tax ID (optional)";
    inpRegNumber.placeholder = (COUNTRY_PRESETS[doc.country] || COUNTRY_PRESETS.US).regPlaceholder;
    inpRegNumber.value = doc.regNumber;
    inpBillName.value = doc.billToName;
    inpBillAddr.value = doc.billToAddress;
    inpTaxLabel.value = doc.taxLabel;
    inpTaxRate.value = doc.taxRate;
    btnTaxInc.setAttribute("aria-pressed", String(Boolean(doc.pricesIncludeTax)));
    btnTaxInc.textContent = doc.pricesIncludeTax ? "Prices include tax: On" : "Prices include tax: Off";
    inpDiscVal.value = doc.discountValue;
    wrapDiscVal.hidden = doc.discountType === "none";
    inpAmountPaid.value = doc.amountPaid;
    wrapAmountPaid.hidden = !DOC_TYPES[doc.docType].showBalanceDue;
    inpPayment.value = doc.paymentDetails;
    inpNotes.value = doc.notes;
    btnRemoveLogo.hidden = !doc.logoDataUrl;

    // Segmented key states
    document.querySelectorAll("[data-doctype]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.doctype === doc.docType));
    });
    document.querySelectorAll("[data-country]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.country === doc.country));
    });
    document.querySelectorAll("[data-paper]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.paper === doc.paper));
    });
    document.querySelectorAll("[data-layout]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.layout === doc.layout));
    });
    document.querySelectorAll("[data-discount]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.discount === doc.discountType));
    });
    document.querySelectorAll("[data-taxrate]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.taxrate === String(doc.taxRate).trim()));
    });

    // Currency listbox trigger
    const cInfo = CURRENCIES[doc.currency] || CURRENCIES.USD;
    elCurrLabel.textContent = `${cInfo.code} (${cInfo.symbol}) — ${cInfo.name}`;
    elCurrMenu.querySelectorAll("[role='option']").forEach((opt) => {
      opt.setAttribute("aria-selected", String(opt.dataset.value === doc.currency));
    });

    // Switch to invoice secondary button
    if (elSwitchBtn) {
      elSwitchBtn.hidden = doc.docType === "invoice";
    }
  }

  function renderItemRows(calc) {
    elItemList.innerHTML = "";
    doc.items.forEach((item, idx) => {
      const lineCalc = calc.lines[idx] || { amountCents: 0 };
      const lineErr = calc.errors[`item_${idx}`] || {};

      const row = document.createElement("div");
      row.className = "item-row";

      const descWrap = document.createElement("div");
      descWrap.className = "field";
      const descLbl = document.createElement("label");
      descLbl.htmlFor = `item-desc-${idx}`;
      descLbl.textContent = `Item ${idx + 1} description`;
      const descInp = document.createElement("input");
      descInp.type = "text";
      descInp.id = `item-desc-${idx}`;
      descInp.value = item.description;
      descInp.placeholder = "Work or item description";
      descInp.addEventListener("input", (e) => {
        doc.items[idx].description = e.target.value;
        markEdited();
        renderLivePreview();
      });
      descWrap.append(descLbl, descInp);

      const nums = document.createElement("div");
      nums.className = "item-nums";

      const qtyWrap = document.createElement("div");
      qtyWrap.className = "field";
      const qtyLbl = document.createElement("label");
      qtyLbl.htmlFor = `item-qty-${idx}`;
      qtyLbl.textContent = "Qty";
      const qtyInp = document.createElement("input");
      qtyInp.type = "text";
      qtyInp.inputMode = "decimal";
      qtyInp.id = `item-qty-${idx}`;
      qtyInp.value = item.qty;
      qtyInp.addEventListener("input", (e) => {
        doc.items[idx].qty = e.target.value;
        markEdited();
        renderLivePreview();
      });
      qtyWrap.append(qtyLbl, qtyInp);
      if (lineErr.qty) {
        const er = document.createElement("span");
        er.className = "field-error";
        er.textContent = lineErr.qty;
        qtyWrap.append(er);
      }

      const rateWrap = document.createElement("div");
      rateWrap.className = "field";
      const rateLbl = document.createElement("label");
      rateLbl.htmlFor = `item-rate-${idx}`;
      rateLbl.textContent = "Rate";
      const rateInp = document.createElement("input");
      rateInp.type = "text";
      rateInp.inputMode = "decimal";
      rateInp.id = `item-rate-${idx}`;
      rateInp.value = item.rate;
      rateInp.addEventListener("input", (e) => {
        doc.items[idx].rate = e.target.value;
        markEdited();
        renderLivePreview();
      });
      rateWrap.append(rateLbl, rateInp);
      if (lineErr.rate) {
        const er = document.createElement("span");
        er.className = "field-error";
        er.textContent = lineErr.rate;
        rateWrap.append(er);
      }

      const amtBox = document.createElement("div");
      amtBox.className = "item-amt-box";
      amtBox.dataset.itemAmt = String(idx);
      amtBox.textContent = formatMoney(lineCalc.amountCents || 0, doc.currency);

      nums.append(qtyWrap, rateWrap, amtBox);

      const acts = document.createElement("div");
      acts.className = "item-actions";

      const btnUp = document.createElement("button");
      btnUp.type = "button";
      btnUp.className = "item-act-btn";
      btnUp.textContent = "Move up";
      btnUp.disabled = idx === 0;
      btnUp.addEventListener("click", () => {
        if (idx === 0) return;
        const tmp = doc.items[idx - 1];
        doc.items[idx - 1] = doc.items[idx];
        doc.items[idx] = tmp;
        markEdited();
        renderAll();
      });

      const btnDown = document.createElement("button");
      btnDown.type = "button";
      btnDown.className = "item-act-btn";
      btnDown.textContent = "Move down";
      btnDown.disabled = idx === doc.items.length - 1;
      btnDown.addEventListener("click", () => {
        if (idx === doc.items.length - 1) return;
        const tmp = doc.items[idx + 1];
        doc.items[idx + 1] = doc.items[idx];
        doc.items[idx] = tmp;
        markEdited();
        renderAll();
      });

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "item-act-btn";
      btnDel.textContent = "Remove";
      btnDel.addEventListener("click", () => {
        lastRemovedItem = { idx, item: { ...doc.items[idx] } };
        doc.items.splice(idx, 1);
        if (doc.items.length === 0) {
          doc.items.push({ description: "", qty: "1", rate: "0.00" });
        }
        markEdited();
        renderAll();
        showNotice("Removed line item.", "info", "Undo", () => {
          if (lastRemovedItem) {
            doc.items.splice(lastRemovedItem.idx, 0, lastRemovedItem.item);
            lastRemovedItem = null;
            hideNotice();
            renderAll();
          }
        });
      });

      acts.append(btnUp, btnDown, btnDel);
      row.append(descWrap, nums, acts);
      elItemList.append(row);
    });
  }

  function renderLivePreview() {
    const calc = calculateDocument(doc);
    const docTypeInfo = DOC_TYPES[doc.docType] || DOC_TYPES.invoice;

    // Update inline item amounts without rebuilding inputs (preserves cursor!)
    calc.lines.forEach((line, idx) => {
      const box = elItemList.querySelector(`[data-item-amt="${idx}"]`);
      if (box) box.textContent = formatMoney(line.amountCents || 0, doc.currency);
    });

    // Inline errors
    errTaxRate.textContent = calc.errors.taxRate || "";
    errDiscVal.textContent = calc.errors.discount || "";
    errAmountPaid.textContent = calc.errors.amountPaid || "";

    // Primary CTA label
    elDownloadBtn.textContent = doc.isSample ? "Download sample PDF" : "Download PDF";

    // Pad sheet layout & fields
    elPadSheet.classList.toggle("is-clean", doc.layout === "clean");
    elPadTitle.textContent = doc.docTitle || docTypeInfo.defaultTitle;
    elPadNum.textContent = `No. ${doc.invoiceNumber || "0042"}`;

    if (doc.logoDataUrl) {
      elPadLogoImg.src = doc.logoDataUrl;
      elPadLogoWrap.hidden = false;
    } else {
      elPadLogoWrap.hidden = true;
      elPadLogoImg.removeAttribute("src");
    }

    elPadFromName.textContent = doc.fromName || "Your business name";
    elPadFromAddr.textContent = doc.fromAddress || "";
    if (doc.regNumber && doc.regNumber.trim()) {
      const cleanLbl = (doc.regLabel || "Tax ID").replace(/\s*\(optional\)/i, "");
      elPadReg.textContent = `${cleanLbl}: ${doc.regNumber.trim()}`;
      elPadReg.hidden = false;
    } else {
      elPadReg.hidden = true;
    }

    elPadBillName.textContent = doc.billToName || "Client name";
    elPadBillAddr.textContent = doc.billToAddress || "";
    elPadIssueDate.textContent = doc.issueDate || "";
    elPadDueLabel.textContent = docTypeInfo.showValidUntil ? "Valid until" : "Due date";
    elPadDueDate.textContent = docTypeInfo.showValidUntil ? doc.validUntil : doc.dueDate;

    // Pad table rows
    elPadItemsBody.innerHTML = "";
    calc.activeLines.forEach((line) => {
      const tr = document.createElement("tr");
      const tdDesc = document.createElement("td");
      tdDesc.textContent = line.description;
      const tdQty = document.createElement("td");
      tdQty.className = "num";
      tdQty.textContent = line.qty;
      const tdRate = document.createElement("td");
      tdRate.className = "num";
      tdRate.textContent = formatMoney(line.rateCents || 0, doc.currency);
      const tdAmt = document.createElement("td");
      tdAmt.className = "num";
      tdAmt.textContent = formatMoney(line.amountCents, doc.currency);
      tr.append(tdDesc, tdQty, tdRate, tdAmt);
      elPadItemsBody.append(tr);
    });

    // Totals box
    elPadTotals.innerHTML = "";
    const addTotRow = (label, val, cls = "") => {
      const div = document.createElement("div");
      div.className = "pad-total-row" + (cls ? " " + cls : "");
      const s1 = document.createElement("span");
      s1.textContent = label;
      const s2 = document.createElement("span");
      s2.textContent = val;
      div.append(s1, s2);
      elPadTotals.append(div);
    };

    addTotRow("Subtotal", formatMoney(calc.subtotalCents, doc.currency));
    if (calc.discountCents > 0) {
      const dl = doc.discountType === "percent" ? `Discount (${doc.discountValue}%)` : "Discount";
      addTotRow(dl, "-" + formatMoney(calc.discountCents, doc.currency));
    }
    const taxRateNum = Number(doc.taxRate || 0);
    const taxLbl = (doc.taxLabel || "Tax").trim();
    addTotRow(
      doc.pricesIncludeTax ? `${taxLbl} (${taxRateNum}% incl.)` : `${taxLbl} (${taxRateNum}%)`,
      formatMoney(calc.taxCents, doc.currency)
    );
    addTotRow("Total", formatMoney(calc.totalCents, doc.currency), "is-strong");

    if (docTypeInfo.showBalanceDue) {
      if (calc.amountPaidCents > 0) {
        addTotRow("Amount paid", "-" + formatMoney(calc.amountPaidCents, doc.currency));
      }
      addTotRow("Balance due", formatMoney(calc.balanceDueCents, doc.currency), "is-balance");
    }

    // Payment details & Notes
    elPadNotes.innerHTML = "";
    if (doc.paymentDetails && doc.paymentDetails.trim()) {
      const lbl = document.createElement("span");
      lbl.className = "pad-label";
      lbl.textContent = "Payment details";
      const p = document.createElement("p");
      p.textContent = doc.paymentDetails.trim();
      elPadNotes.append(lbl, p);
    }
    if (doc.notes && doc.notes.trim()) {
      const lbl = document.createElement("span");
      lbl.className = "pad-label";
      lbl.textContent = "Notes";
      const p = document.createElement("p");
      p.textContent = doc.notes.trim();
      elPadNotes.append(lbl, p);
    }

    // On-screen-only SAMPLE stamp
    elSampleStamp.hidden = !doc.isSample;

    // WinAnsi warning check
    const unsupported = collectUnsupportedChars(doc);
    if (unsupported.length > 0) {
      elWinAnsiWarn.textContent = `Note: the PDF font supports Latin characters and £/€. These characters will print as "?": ${unsupported.slice(0, 8).join(" ")}`;
      elWinAnsiWarn.hidden = false;
    } else {
      elWinAnsiWarn.hidden = true;
    }
  }

  function renderRecent() {
    const data = readStorage();
    const list = (data && Array.isArray(data.recent)) ? data.recent : [];
    if (list.length === 0) {
      elRecentBox.hidden = true;
      return;
    }
    elRecentBox.hidden = false;
    elRecentList.innerHTML = "";
    list.slice(0, 5).forEach((entry) => {
      const li = document.createElement("li");
      li.className = "recent-item";
      const meta = document.createElement("div");
      meta.className = "recent-meta";
      const strong = document.createElement("strong");
      strong.textContent = `${entry.docTitle} No. ${entry.invoiceNumber}`;
      const span = document.createElement("span");
      span.textContent = ` — ${entry.billToName || "Client"} · ${formatMoney(entry.totalCents, entry.currency)}`;
      meta.append(strong, span);

      const dupBtn = document.createElement("button");
      dupBtn.type = "button";
      dupBtn.className = "btn-text";
      dupBtn.textContent = "Duplicate with next number";
      dupBtn.addEventListener("click", () => {
        if (entry.snapshot) {
          doc = { ...entry.snapshot, items: entry.snapshot.items.map((x) => ({ ...x })), isSample: false };
          doc.invoiceNumber = incrementInvoiceNumber(entry.invoiceNumber);
          renderAll();
          showNotice(`Duplicated as No. ${doc.invoiceNumber}.`, "ok");
        }
      });

      li.append(meta, dupBtn);
      elRecentList.append(li);
    });
  }

  function renderAll() {
    const calc = calculateDocument(doc);
    syncFormFromDoc();
    renderItemRows(calc);
    renderLivePreview();
    renderRecent();
  }

  // === EVENT BINDINGS ===
  document.querySelectorAll("[data-doctype]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextType = btn.dataset.doctype;
      if (!DOC_TYPES[nextType]) return;
      doc.docType = nextType;
      doc.docTitle = nextType === "invoice"
        ? (COUNTRY_PRESETS[doc.country] || COUNTRY_PRESETS.US).docTitle
        : DOC_TYPES[nextType].defaultTitle;
      markEdited();
      renderAll();
    });
  });

  document.querySelectorAll("[data-country]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const code = btn.dataset.country;
      const preset = COUNTRY_PRESETS[code];
      if (!preset) return;
      doc.country = code;
      doc.currency = preset.currency;
      doc.paper = preset.paper;
      doc.taxLabel = preset.taxLabel;
      doc.taxRate = preset.taxRate;
      doc.regLabel = preset.regLabel;
      if (doc.docType === "invoice") {
        doc.docTitle = preset.docTitle;
      }
      // Never overwrites typed business or client details!
      markEdited();
      renderAll();
    });
  });

  document.querySelectorAll("[data-paper]").forEach((btn) => {
    btn.addEventListener("click", () => {
      doc.paper = btn.dataset.paper;
      markEdited();
      renderAll();
    });
  });

  document.querySelectorAll("[data-layout]").forEach((btn) => {
    btn.addEventListener("click", () => {
      doc.layout = btn.dataset.layout;
      markEdited();
      renderAll();
    });
  });

  document.querySelectorAll("[data-taxrate]").forEach((btn) => {
    btn.addEventListener("click", () => {
      doc.taxRate = btn.dataset.taxrate;
      markEdited();
      renderAll();
    });
  });

  document.querySelectorAll("[data-discount]").forEach((btn) => {
    btn.addEventListener("click", () => {
      doc.discountType = btn.dataset.discount;
      markEdited();
      renderAll();
    });
  });

  // Custom accessible currency listbox
  function closeCurrencyMenu() {
    elCurrMenu.hidden = true;
    btnCurrTrigger.setAttribute("aria-expanded", "false");
  }
  function openCurrencyMenu() {
    elCurrMenu.hidden = false;
    btnCurrTrigger.setAttribute("aria-expanded", "true");
    currActiveIdx = Math.max(0, currCodes.indexOf(doc.currency));
    highlightCurrOption();
  }
  function highlightCurrOption() {
    elCurrMenu.querySelectorAll("[role='option']").forEach((opt, i) => {
      opt.classList.toggle("is-active", i === currActiveIdx);
    });
  }
  function selectCurrency(code) {
    if (!CURRENCIES[code]) return;
    doc.currency = code;
    closeCurrencyMenu();
    markEdited();
    renderAll();
    btnCurrTrigger.focus();
  }

  btnCurrTrigger.addEventListener("click", () => {
    if (elCurrMenu.hidden) openCurrencyMenu();
    else closeCurrencyMenu();
  });
  btnCurrTrigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (elCurrMenu.hidden) {
        openCurrencyMenu();
      } else if (e.key === "ArrowDown") {
        currActiveIdx = (currActiveIdx + 1) % currCodes.length;
        highlightCurrOption();
      } else if (e.key === "ArrowUp") {
        currActiveIdx = (currActiveIdx - 1 + currCodes.length) % currCodes.length;
        highlightCurrOption();
      } else {
        selectCurrency(currCodes[currActiveIdx]);
      }
    } else if (e.key === "Escape") {
      closeCurrencyMenu();
    }
  });
  elCurrMenu.querySelectorAll("[role='option']").forEach((opt) => {
    opt.addEventListener("click", () => selectCurrency(opt.dataset.value));
  });
  document.addEventListener("click", (e) => {
    if (!elCurrMenu.hidden && !btnCurrTrigger.contains(e.target) && !elCurrMenu.contains(e.target)) {
      closeCurrencyMenu();
    }
  });

  // Form text inputs
  const bindInput = (el, key) => {
    el.addEventListener("input", (e) => {
      doc[key] = e.target.value;
      markEdited();
      renderLivePreview();
    });
  };
  bindInput(inpDocTitle, "docTitle");
  bindInput(inpNumber, "invoiceNumber");
  bindInput(inpIssueDate, "issueDate");
  inpDueDate.addEventListener("input", (e) => {
    if (DOC_TYPES[doc.docType].showValidUntil) doc.validUntil = e.target.value;
    else doc.dueDate = e.target.value;
    markEdited();
    renderLivePreview();
  });
  bindInput(inpFromName, "fromName");
  bindInput(inpFromAddr, "fromAddress");
  bindInput(inpRegNumber, "regNumber");
  bindInput(inpBillName, "billToName");
  bindInput(inpBillAddr, "billToAddress");
  bindInput(inpTaxLabel, "taxLabel");
  inpTaxRate.addEventListener("input", (e) => {
    doc.taxRate = e.target.value;
    document.querySelectorAll("[data-taxrate]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.taxrate === e.target.value.trim()));
    });
    markEdited();
    renderLivePreview();
  });
  btnTaxInc.addEventListener("click", () => {
    doc.pricesIncludeTax = !doc.pricesIncludeTax;
    markEdited();
    renderAll();
  });
  bindInput(inpDiscVal, "discountValue");
  bindInput(inpAmountPaid, "amountPaid");
  bindInput(inpPayment, "paymentDetails");
  bindInput(inpNotes, "notes");

  // Click pad preview to focus matching form field on desktop
  document.querySelectorAll("[data-focus-target]").forEach((el) => {
    el.addEventListener("click", () => {
      const target = document.getElementById(el.dataset.focusTarget);
      if (target) target.focus();
    });
  });

  // Add item
  btnAddItem.addEventListener("click", () => {
    doc.items.push({ description: "", qty: "1", rate: "0.00" });
    markEdited();
    renderAll();
    const newInp = document.getElementById(`item-desc-${doc.items.length - 1}`);
    if (newInp) newInp.focus();
  });

  // Logo upload (PNG / JPG only, max 2 MB)
  btnAddLogo.addEventListener("click", () => inpLogoFile.click());
  inpLogoFile.addEventListener("change", () => {
    errLogo.textContent = "";
    const file = inpLogoFile.files && inpLogoFile.files[0];
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      errLogo.textContent = "Please choose a PNG or JPG image (SVG is not supported).";
      inpLogoFile.value = "";
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      errLogo.textContent = "Logo file must be 2 MB or smaller.";
      inpLogoFile.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      doc.logoDataUrl = String(reader.result || "");
      markEdited();
      renderAll();
    };
    reader.readAsDataURL(file);
  });
  btnRemoveLogo.addEventListener("click", () => {
    doc.logoDataUrl = "";
    inpLogoFile.value = "";
    markEdited();
    renderAll();
  });

  // Switch quote/estimate/proforma to invoice
  if (elSwitchBtn) {
    elSwitchBtn.addEventListener("click", () => {
      doc.docType = "invoice";
      doc.docTitle = (COUNTRY_PRESETS[doc.country] || COUNTRY_PRESETS.US).docTitle;
      markEdited();
      renderAll();
      showNotice("Switched to an invoice without losing your details.", "ok");
    });
  }

  // Print
  elPrintBtn.addEventListener("click", () => {
    window.print();
  });

  // Primary CTA: Download PDF
  elDownloadBtn.addEventListener("click", async () => {
    const calc = calculateDocument(doc);
    if (calc.hasErrors) {
      showNotice("Fix the highlighted numbers before downloading the PDF.", "error");
      return;
    }
    const prevLabel = elDownloadBtn.textContent;
    elDownloadBtn.disabled = true;
    try {
      const logoData = doc.logoDataUrl ? await prepareLogoFromDataUrl(doc.logoDataUrl) : null;
      const pdfBytes = await buildInvoicePdf(doc, { logoData });
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const filename = getPdfFilename(doc);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      // Save to Recent Documents list (unless shareMode is active and we still want to avoid overwriting savedBusiness; updating recent only if not shareMode)
      if (!shareMode) {
        const prev = readStorage() || {};
        const recent = Array.isArray(prev.recent) ? prev.recent : [];
        recent.unshift({
          docType: doc.docType,
          docTitle: doc.docTitle,
          invoiceNumber: doc.invoiceNumber,
          billToName: doc.billToName,
          totalCents: calc.totalCents,
          currency: doc.currency,
          at: new Date().toISOString(),
          snapshot: { ...doc, items: doc.items.map((x) => ({ ...x })) },
        });
        prev.recent = recent.slice(0, 5);
        writeStorage(prev);
        renderRecent();
      }

      showNotice(`Downloaded ${filename} (${(pdfBytes.length / 1024).toFixed(1)} KB).`, "ok");
    } catch (err) {
      showNotice("Could not generate PDF: " + (err && err.message ? err.message : "unknown error"), "error");
    } finally {
      elDownloadBtn.disabled = false;
      elDownloadBtn.textContent = prevLabel;
    }
  });

  // Retention Loop #1: Save business details
  btnSaveBiz.addEventListener("click", () => {
    shareMode = false;
    const prev = readStorage() || {};
    prev.savedBusiness = {
      fromName: doc.fromName,
      fromAddress: doc.fromAddress,
      regNumber: doc.regNumber,
      paymentDetails: doc.paymentDetails,
      logoDataUrl: doc.logoDataUrl,
    };
    prev.lastPageKey = pageKey;
    prev.lastSettings = {
      docType: doc.docType,
      docTitle: doc.docTitle,
      country: doc.country,
      currency: doc.currency,
      taxLabel: doc.taxLabel,
      taxRate: doc.taxRate,
      pricesIncludeTax: doc.pricesIncludeTax,
      paper: doc.paper,
      layout: doc.layout,
    };
    writeStorage(prev);
    showNotice("Saved your business details in this browser.", "ok");
  });

  // Retention Loop #2: Copy setup share link (#s=...)
  btnCopyLink.addEventListener("click", async () => {
    const hash = encodeShareHash(doc);
    const fullUrl = window.location.origin + window.location.pathname + hash;
    try {
      await navigator.clipboard.writeText(fullUrl);
      showNotice("Copied setup link (business and client details are not included).", "ok");
    } catch {
      window.location.hash = hash;
      showNotice("Updated page address with setup link (business and client details are not included).", "ok");
    }
  });

  // Reset to sample
  btnReset.addEventListener("click", () => {
    clearStorage();
    shareMode = false;
    if (window.location.hash.startsWith("#s=")) {
      history.replaceState(null, "", window.location.pathname);
    }
    doc = createSampleDoc(pageKey);
    renderAll();
    showNotice("Reset to the sample invoice and cleared saved details.", "info");
  });


  window.addEventListener("hashchange", () => {
    const res = parseShareHash(window.location.hash);
    if (!res.present) return;
    if (res.error) {
      showNotice("This link could not be read. Your saved details were left as they were.", "warn");
      return;
    }
    shareMode = true;
    const s = res.setup;
    doc.docType = s.docType;
    doc.country = s.country;
    doc.currency = s.currency;
    doc.taxLabel = s.taxLabel;
    doc.taxRate = s.taxRate;
    doc.pricesIncludeTax = s.pricesIncludeTax;
    doc.paper = s.paper;
    doc.layout = s.layout;
    doc.regLabel = COUNTRY_PRESETS[s.country].regLabel;
    doc.docTitle = s.docType === "invoice" ? COUNTRY_PRESETS[s.country].docTitle : DOC_TYPES[s.docType].defaultTitle;
    renderAll();
    showNotice("Opened shared setup for this visit. Your saved details were not changed.", "info");
  });

  // Initial render
  renderAll();

  if (damagedShareNotice) {
    showNotice("This link could not be read. Your saved details were left as they were.", "warn");
  } else if (shareMode) {
    showNotice("Opened shared setup for this visit. Your saved details were not changed.", "info");
  } else if (restoredNotice) {
    showNotice("Restored your saved business details.", "info", "Reset to sample", () => {
      btnReset.click();
    });
  }
}

initHeaderNav();
initTool();
