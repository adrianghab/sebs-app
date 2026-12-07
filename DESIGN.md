# Elements Defence app: design rules

Who uses it: Seb on his phone between pressure-washing jobs, trades on site, customers tapping a link once. Often outdoors, one hand, bright sun. The app should feel like a well-made trade tool, not a SaaS dashboard.

Read this before changing any screen. Where a rule and the brand guide in `CLAUDE.md` disagree, `CLAUDE.md` wins.

## What made it look AI-generated (and the fix)

Lessons taken from how GPT-6 Astra gets production-looking UI: describe each screen's real content, group with space and type rather than boxes, use small coloured badges for facts, keep controls large and icons few, and write the design system down before building.

| Before | Rule now |
|---|---|
| Every item in its own bordered card, green stripe down the left | Lists are plain rows with a hairline between them. A box only for the one thing that needs action. |
| Big green "Welcome, Seb" slab on every home screen | A plain greeting line. The loud colour is saved for the next action. |
| Titles like "Roofing · Fairlight" | The address is the title (that's how trades think of a job). Trade is a badge, suburb is the second line. No middle-dot strings. |
| Same radius and border on everything | Radius by role: 12px panels and sheets, 8px buttons and inputs, full-round badges. No drop shadows except the bottom bar and sheets. |
| Kanban columns that scroll sideways on a phone | On a phone, statuses stack top to bottom, with "Needs you" first. Columns only from tablet width up. |
| "Your next step" in an outlined box among other boxes | One solid brand-green action panel per screen, white text, one big button. It's the only filled-colour block on the page. |
| Status shown only as a word | Job page shows where it is in the real sequence (lead → paid) as a step track. Numbered or stepped visuals only for real sequences. |

## Colour roles

| Token | Hex | Use |
|---|---|---|
| `brand` | #008036 | The one action panel, primary buttons, links, active nav. White text on it. |
| `brand-bright` | #2FA81F | Small highlights only (done step dots, "paid"). Black text on it. |
| `ink` | #000000 | Headings and body. Real black, not tinted. |
| `charcoal` | #404040 | Secondary text. |
| `muted` | #F5F5F5 | Section bands and inset areas instead of borders. |
| `border` | #E0E0E0 | Hairline row dividers and input outlines only. |
| `warning` / `danger` | amber / red | Problems, overdue, expiring insurance, destructive actions. Nothing else. |

Badge tints: the badge colour at about 12% on white, text in the full colour. Trade badges are neutral grey so status colours stay meaningful.

## Type

Sora for headings, Montserrat for everything else (brand fonts). Sentence case everywhere: no all-caps labels.

| Role | Size / weight |
|---|---|
| Screen title | Sora 24/30, 700 |
| Section title | Sora 17/24, 650 |
| Row title (address) | Montserrat 16/22, 650 |
| Body | Montserrat 15/22, 400 |
| Secondary line | Montserrat 14/20, 400, charcoal |
| Badge | Montserrat 12/16, 600 |

Money uses tabular figures (`tabular-nums`) and sits right-aligned in rows.

## Space and touch

- 4px base. Screen padding 16px. 24px between sections, 12px inside a row.
- Every tap target at least 44px tall. Primary buttons 48px, full width on phones.
- Rows are whole-row links with a chevron only when the row opens something.

## Copy

- Plain verbs in sentence case: "Offer to trades", "Pick this quote", "Mark as paid".
- A button and its confirmation use the same word ("Approve" → "Approved").
- Empty states say what to do next, in one line.
- Real example content in demo data: real Northern Beaches suburbs, real trade jobs.
- No "→" on buttons, no em-dash labels, no eyebrow text above headings.

## Don't

- Gradients, glassy blur, decorative illustrations, emoji in the UI.
- Fade-in or slide-up on page load. Motion only in response to a tap (sheet opening, item confirming).
- Icons on every line. An icon earns its place by making a row faster to scan (phone, map pin, camera).
- Hex values in components: use the tokens above.
