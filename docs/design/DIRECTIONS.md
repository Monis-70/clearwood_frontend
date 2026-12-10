# DIRECTIONS — three colour directions for ClearWood (14C)

> The owner chooses one; the shop ships direction A until then. Each direction is one token file,
> `src/styles/directions/<a|b|c>.css`, with the same 22 properties (DECISIONS D100), so choosing
> is a change to one file, recorded in RULES §7, DESIGN_LANGUAGE §1.1 and §14 together, with a
> DECISIONS entry. The type (Fraunces and Inter), the layout and every word stay the same in all
> three. Captures of the ten states in each direction, at 390 and 1440, are in the owner's gallery
> (`.artifacts/design-14c/directions/index.html`).

## What each direction says

- **A — ClearWood refined (the default, shipped).** Warm paper and cream, near-black ink, clay for
  every action, walnut for the small labels, and one deep espresso band for the workshop's story.
  It reads as wood, cotton and lamplight: a maker's shop rather than a showroom. It keeps every
  colour the shop has had since 03A, so the change is in how they are used: one grid, designed
  sets, the promise beside the buy button, the dark band.
- **B — Forest and brass (a preview).** Cooler paper, a deep forest green for every action and a
  brass focus and eyebrow, with a forest-dark band. It reads as heritage and the outdoors:
  solid, a little club-like, closer to a timber merchant than a studio. It suits dark woods and
  green upholstery and fights pale oak and pink fabrics.
- **C — Indigo and teak (a preview).** Neutral paper, an indigo action, a teak focus and eyebrow,
  and an indigo-dark band. It reads as crisp and contemporary, the Indian textile blue against
  warm wood; the most "designed" of the three, and the least like a workshop.

## The tokens

Slots keep their names in every file (components use them through the semantic aliases); the role
is what each slot does. Values in **B** and **C** that differ from the lead's (DECISIONS D100):
B focus `#9c7a44` → `#9a7843`; C focus `#b5703a` → `#b4703a`; C eyebrow `#8a5a2e` →
`#89592e`, each to reach AA on the panel where the UI draws it. Line, surface, input, action hover
and the dark band's focus were derived for B and C.

| Slot (role) | A | B | C |
|---|---|---|---|
| `--cw-ivory` | `#faf7f2` | `#f6f3ec` | `#f8f6f1` |
| `--cw-cream` | `#f2ece3` | `#ece6da` | `#eeeae1` |
| `--cw-oat` | `#ebe3d9` | `#e4ddcf` | `#e6e0d4` |
| `--cw-sand` | `#e3dace` | `#dcd5c8` | `#ded8ce` |
| `--cw-porcelain` | `#fffdf9` | `#fbfaf6` | `#fcfbf8` |
| `--cw-ink` | `#1e1a16` | `#1c211d` | `#1b1d24` |
| `--cw-ink-soft` | `#6b6058` | `#576057` | `#5d6170` |
| `--cw-input` | `#8f847a` | `#777d75` | `#7a7d89` |
| `--cw-clay` | `#b4613a` | `#9a7843` | `#b4703a` |
| `--cw-clay-dark` | `#8f4a2b` | `#234b36` | `#2c3e73` |
| `--cw-clay-deep` | `#7a3f24` | `#1b3a2a` | `#223058` |
| `--cw-on-action` | `#ffffff` | `#ffffff` | `#ffffff` |
| `--cw-walnut` | `#8a5a3b` | `#7a5a2b` | `#89592e` |
| `--cw-sage` | `#7e8c77` | `#7e8c77` | `#7e8c77` |
| `--cw-success` | `#24664a` | `#24664a` | `#24664a` |
| `--cw-warning` | `#8a5300` | `#8a5300` | `#8a5300` |
| `--cw-danger` | `#b23b3b` | `#b23b3b` | `#b23b3b` |
| `--cw-info` | `#1f5a8a` | `#1f5a8a` | `#1f5a8a` |
| `--cw-espresso` | `#2a211b` | `#17291f` | `#1a2240` |
| `--cw-on-espresso` | `#f5efe6` | `#f5efe6` | `#f5efe6` |
| `--cw-on-espresso-muted` | `#cdbfaf` | `#cdbfaf` | `#cdbfaf` |
| `--cw-focus-on-espresso` | `#e0a27e` | `#c7ac80` | `#d5a47d` |

Roles: `ivory` paper · `cream` band · `oat` panel and photo mat · `sand` hairline ·
`porcelain` cards and sheets · `ink` text · `ink-soft` muted text · `input` field border ·
`clay` focus ring · `clay-dark` action · `clay-deep` action hover · `on-action` words on an
action · `walnut` eyebrow and marks · `sage` a quiet accent · `success`, `warning`,
`danger`, `info` the status words (the same in all three) · `espresso` the one dark band, with
`on-espresso`, `on-espresso-muted` and `focus-on-espresso` for what sits on it.

## Contrast: every text and control pair the UI draws

WCAG 2.2: text 4.5 : 1, a focus ring or a field's border 3 : 1. Computed from the token files
(`src/app/tokens.test.ts` keeps them). Every pair passes in every direction.

| Pair (where the UI draws it) | Min | A | B | C |
|---|---|---|---|---|
| Body text on paper | 4.5 | 16.18 | 14.75 | 15.58 |
| Body text on a band | 4.5 | 14.72 | 13.15 | 14.02 |
| Text on a panel (tiles, cards) | 4.5 | 13.60 | 12.10 | 12.80 |
| Text on a surface (cards, sheets) | 4.5 | 17.02 | 15.65 | 16.26 |
| Muted text on paper | 4.5 | 5.71 | 5.89 | 5.70 |
| Muted text on a band | 4.5 | 5.20 | 5.25 | 5.13 |
| Muted text on a panel | 4.5 | 4.80 | 4.83 | 4.69 |
| Muted text on a surface | 4.5 | 6.01 | 6.25 | 5.95 |
| Eyebrow on paper | 4.5 | 5.45 | 5.70 | 5.50 |
| Eyebrow on a band | 4.5 | 4.96 | 5.08 | 4.95 |
| Eyebrow on a panel (store card) | 4.5 | 4.58 | 4.67 | 4.52 |
| Link / action text on paper | 4.5 | 6.18 | 8.89 | 9.51 |
| Link / action text on a band | 4.5 | 5.62 | 7.93 | 8.56 |
| Link / action text on a surface | 4.5 | 6.50 | 9.43 | 9.93 |
| Hovered link on paper | 4.5 | 7.66 | 11.24 | 11.92 |
| Button text on action | 4.5 | 6.60 | 9.85 | 10.28 |
| Button text on action hover | 4.5 | 8.19 | 12.46 | 12.87 |
| Selected chip (paper on ink) | 4.5 | 16.18 | 14.75 | 15.58 |
| Focus ring on paper | 3 | 4.17 | 3.69 | 3.66 |
| Focus ring on a band | 3 | 3.80 | 3.29 | 3.29 |
| Focus ring on a panel (gallery) | 3 | 3.51 | 3.02 | 3.00 |
| Focus ring on a surface | 3 | 4.39 | 3.91 | 3.81 |
| Field border on paper | 3 | 3.42 | 3.81 | 3.80 |
| Field border on a surface | 3 | 3.60 | 4.04 | 3.96 |
| Field border on a band | 3 | 3.11 | 3.40 | 3.41 |
| Success text on paper | 4.5 | 6.39 | 6.16 | 6.32 |
| Warning text on paper | 4.5 | 5.92 | 5.71 | 5.86 |
| Error text on paper | 4.5 | 5.49 | 5.29 | 5.43 |
| Error text on a surface | 4.5 | 5.77 | 5.61 | 5.67 |
| Info text on paper | 4.5 | 6.81 | 6.56 | 6.73 |
| Quiet accent (sage) on paper | 3 | 3.33 | 3.21 | 3.29 |
| Text on the dark band | 4.5 | 13.79 | 13.38 | 13.64 |
| Muted text on the dark band | 4.5 | 8.76 | 8.50 | 8.66 |
| Focus ring on the dark band | 3 | 7.24 | 7.02 | 7.01 |

Pairs the UI never draws are not listed: an input on the panel (A 2.87, B 2.70, C 2.78 — no field
sits on a panel) and error words on the panel (B 4.34, C 4.46 — errors sit on paper or a card).

## The recommendation

The lead recommends **A**, and the captures agree (the owner's gallery,
`.artifacts/design-14c/directions/index.html`, the ten states at 390 and 1440 in each direction):

- **For A — the wood belongs to the page.** A keeps a warm ground under warm wood: the photo
  panels, the category tiles' quiet panels and every future photograph of teak, sheesham or oak
  sit in the same temperature as the paper around them. B and C put a cool action colour and a
  cooler paper around warm pictures, which frames the furniture as an object on display rather
  than a maker's own work.
- **For A — the calmest dark band.** The espresso band reads as a pause for the workshop's story;
  C's midnight band is the loudest element of its pages and would compete with the owner's
  photographs; B's forest band is handsome but turns the page towards heritage and the outdoors.
- **For A — nothing to relearn.** It keeps every colour the shop has had since 03A (the admin's
  previews, the owner's eye, the tests' contrast table), so the design pass changes how colour is
  used, not which colours.
- **Against A — the least distinctive.** Clay on cream is close to other warm, quiet shops; B and
  C are more memorable. If the owner wants the shop to stand apart before photographs arrive, C is
  the boldest and B the most "heritage". Both pass AA on every pair the UI draws, and switching is
  one token file.
- **Evidence still to come**: the owner's own photographs. Judge the three again with three or four
  real pictures (SHOT_LIST #1, #13, #19): wood under each direction's light is what decides it.