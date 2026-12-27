# DESIGN.md — Stubquill

## 1. Subject, audience, job
- **Subject:** Stubquill (`https://stubquill.vercel.app`) is a browser-only free invoice, quote, estimate, and proforma PDF generator styled as a numbered carbonless invoice pad on a pale periwinkle desk blotter.
- **Audience:** Freelancers, sole traders, studios, and small businesses in the US, UK, Canada, and Australia who need a clean, accurately calculated invoice or quote PDF in under a minute on desktop or phone — without creating an account, hitting a 2-document paywall, or getting a watermark.
- **Single job:** Open with a ready-to-edit filled sample invoice, calculate line items, discounts, tax, and balance due with exact whole-cent math as you type, and download a vector US Letter or A4 PDF with one click.

## 2. Competitive gap (checked Dec 27, 2026)
- **Invoice Simple:** gates downloads behind account sign-up and caps free use at 2 documents. Stubquill downloads immediately with no sign-up and no limit.
- **invoice-generator.com:** pushes Sign In / Sign Up / History in the header and relies on 5 native `<select>` controls. Stubquill removes all account funnels, uses zero native selects/ranges/color pickers, and adds one-tap US/UK/CA/AU presets.
- **Invoice Home:** wraps templates inside a pricing/account funnel. Stubquill opens directly into the live working pad.

## 3. Modes per surface
- **Operate (above the fold):** header, compact H1, top action rail (document type + country presets + primary indigo CTA), live numbered carbonless pad preview on the left (58%) and entry form on the right (42%).
- **Read (below the fold):** pale periwinkle-tinted reading band (`#EEEBF6`) with the direct AEO answer, how-to steps, verified reference table ("Checked Dec 2026"), horizontal row of miniature pad specimens, and 3–5 FAQs.

## 4. Token plan
### Color tokens (WCAG verified Dec 27, 2026)
| Token | Hex | Role |
|---|---|---|
| `--blotter` | `#E4E1F0` | Page field (pale periwinkle desk blotter) |
| `--sheet` | `#FCFBF7` | Warm white top invoice sheet |
| `--panel` | `#FBFAF6` | Form panel & input background |
| `--copy` | `#D9D2EA` | Lavender carbonless second sheet (offset 8px / 8px) |
| `--copy-pink` | `#F4C7D4` | Thin pink carbonless third edge (offset 14px / 14px) |
| `--ink` | `#1C2430` | Primary text (12.14:1 on blotter, 15.09:1 on sheet) |
| `--muted` | `#4B4660` | Secondary & helper text (6.97:1 on blotter, 8.58:1 on panel) |
| `--indigo` | `#4338A8` | Primary CTA fill & selected key indicator (8.86:1 white on indigo) |
| `--indigo-hover` | `#342B86` | Primary CTA hover/active (11.44:1 white on hover) |
| `--stamp` | `#8E2447` | On-screen-only rubber "SAMPLE" stamp impression (8.13:1 on sheet) |
| `--band` | `#EEEBF6` | Below-fold reading band |
| `--line` | `#6B6480` | Control borders (5.35:1 on panel, 4.34:1 on blotter) |
| `--rule` | `#8A8299` | Printed item rules on the sheet |
| `--focus` | `#1F4F8F` | 3px focus ring, 2px offset |
| `--ok` | `#1B5E3B` | Download success status |
| `--warn` | `#7A4B00` | Inline notices (WinAnsi fallback, damaged share link) |
| `--error` | `#9B1C1C` | Inline field validation errors |

### Typography
- **Display:** Self-hosted `Sora` (700, plus 400 fallback) for H1, H2, wordmark, and printed pad title.
- **UI & Body:** Self-hosted `Albert Sans` (400, 500, 700) for controls, labels, tables, and tabular numerals (`font-variant-numeric: tabular-nums`).
- **PDF:** Built-in PDF Type1 `Helvetica` and `Helvetica-Bold` (WinAnsi encoding, zero external font download).
- **Floor:** Body `>= 16px` on mobile, inputs `>= 16px`, all screen text (including SVG pad preview and stamp) `>= 12px` rendered.

### Layout & Wireframes
Desktop (1440×900): Top action rail sits directly under H1 so primary CTA bottom stays ~282px (far above 880px). Below the rail: 58% live carbonless pad preview on left, 42% entry form on right.
Mobile (375×812 & 320×640): H1 -> compact segmented keys -> full-width primary CTA (bottom <= 620px at 320px, <= 790px at 375px) -> cropped live pad preview (stub band, header, totals line at >=12px) -> stacked entry form.

### Signature element
A numbered carbonless invoice pad with a printed top stub band ("INVOICE / No. 0042"), a dashed perforation line with punched round holes, warm white top sheet over offset lavender (`#D9D2EA`) and pink (`#F4C7D4`) carbonless copies, and an angled on-screen-only rubber `SAMPLE` stamp that disappears on first edit and is never printed in the PDF.

## 5. Uniqueness & Portfolio Sameness Review
- Distinct from Sites #1–#10: periwinkle blotter + carbonless multi-sheet stack + ink indigo CTA + Sora/Albert Sans + top action rail over 58/42 live-pad/form split.
- No 3-column icon feature grids, no eyebrows, no SaaS card shadows, no gradients, no native selects/ranges/color pickers.
