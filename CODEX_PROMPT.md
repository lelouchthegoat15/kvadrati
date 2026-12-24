# Codex: make the pictures for KVADRATI

**Status: every picture in this list exists in `client/src/art/raster/`.** Use this file again only to replace a picture or to
add a new one. Players are round faces drawn by the game, so there are no player pieces to paint. The home page, the courtyard,
the small buildings and the materials of the interface are rendered with Blender from `tools/art/`.

You are working in the repository of **KVADRATI**, an original online property game set in an apartment block at night. The
code is finished and the game already runs with built-in art. Your job is to produce better
files for the exact names listed below. **You only add files. Do not edit code, texts or settings.**

Sound effects and music have their own prompt: `AUDIO_PROMPT.md`. Quality matters more than speed: make one of each kind
first, check it in the running game (`npm install`, `npm run dev`, open http://localhost:5173), then do the rest in the same
style. If you run out of time, finish in this order: icons,
board covers, regions, facades. At the end run `npm run build` and list what you made and what is missing.

## Images

Upgrade the built-in SVG art of KVADRATI with illustrated raster pictures. The game already works without them: **a file named `<id>.webp` (or .png/.jpg) in `client/src/art/raster/` automatically replaces the SVG with the same id.** Look at the existing SVGs in `client/src/art/*.tsx` first: same subject and same main colours, just richer.

### Rules
- Only add the image files listed here. Do not change code, do not delete the SVGs.
- Exact, case-sensitive file names. WebP preferred. One file per id, never two formats of the same id. Each file under 250 KB.
- Real alpha transparency where "transparent" is stated: no white box, checkerboard, halo or cast shadow on the ground.
- No text, letters, digits, logos, watermarks, real brands, flags or recognisable people. Original work: nothing resembling Monopoly, richup.io or another game's art.
- No folklore clichés (food, wine, dancers, costumes, supra). No faces on objects.
- Generate one icon, one region and one facade first, agree with yourself on one look, then do the rest to match. Check every picture scaled to 24 px and 64 px: if the subject is not obvious, simplify it.
- Finish with `npm run build` (must pass), then look at the pictures in the running game (`npm run dev`): board, boards dialog, Studio.

### Shared style (put this in front of every prompt)
> Polished flat-geometric game illustration, built from squares and clean straight cuts, bold simple silhouette, subtle paper-grain and soft two-step shading, light from the upper left, crisp edges, no outlines, slightly isometric or frontal view, calm deadpan mood of a Tbilisi apartment block at blue hour. Limited palette: petrol #0b1e27 #173d4a #2f6b7d, light concrete #f4f6f2 #cdd6d2 #aebcb8, amber window light #ffc23d, brick orange #ee5a3c, mint #2fb583, sky blue #3f9fd0. Amber is reserved for what is lit. No purple, no neon, no glossy 3D, no text, no logos.

### 1. Icons: 512x512, transparent, `client/src/art/raster/`
Shown on both near-white (#f4f6f2) and dark petrol (#173d4a): use mid tones at the silhouette, never pure white or ink edges.

| File | Picture |
|---|---|
| `start.webp` | Payday: banknotes sliding out of a cash-machine slot, with a small orange down arrow. |
| `lift.webp` | Lift stuck between two floors, doors half open, amber cabin light, only somebody's legs and orange shoes visible above the slab. |
| `stairs.webp` | Concrete stairs going up to the right, orange handrail, one lit window. |
| `holiday.webp` | Striped deckchair on an apartment balcony with a railing, large amber sun. |
| `goToLift.webp` | Steel lift call panel, big amber button with an up arrow lit, dark down button below. |
| `phone.webp` | Smartphone with one large amber message bubble popping out of it. |
| `chat.webp` | Three stacked chat bubbles from different people, square avatars, blank lines for text. |
| `airport.webp` | Passenger plane from above, flying to the upper right, orange tail. |
| `metro.webp` | Front of a blue underground train on tracks, amber headlights. |
| `bus.webp` | Green city bus in side view, amber lit door. |
| `power.webp` | Electric meter cabinet with an amber lightning bolt on its door. |
| `water.webp` | Steel tap with an orange valve and one blue drop. |
| `internet.webp` | Small router box sending two angular signal arcs upward. |
| `parking.webp` | Blue car waiting under a striped barrier. |
| `elevator.webp` | Lift cabin on two cables in its shaft, lit doors with an up arrow and a down arrow. |
| `gas.webp` | Gas burner with a blue angular flame and an amber core. |
| `parcel.webp` | Taped cardboard box with a blank barcode label. |
| `security.webp` | Wall-mounted surveillance camera looking to the lower right. |
| `tax.webp` | Official sheet with a folded corner, blank lines and an orange percent sign. |
| `fee.webp` | Long torn receipt with blank lines and an amber coin with a square hole. |

### 2. Regions of Georgia: 640x640, full-bleed square, `client/src/art/raster/`
One plain geographic motif each, no border or rounded corners. Keep the motif inside the middle 80%.

| File | Picture |
|---|---|
| `r-adjara.webp` | White seafront high-rise, a sandy strip and one big curling wave under an amber sun. |
| `r-imereti.webp` | White arched bridge with lamps over a blue river between green hills. |
| `r-kakheti.webp` | Dead-straight road between tall cypresses across a golden plain. |
| `r-svaneti.webp` | Single medieval stone tower in front of snowy peaks, one lit window. |
| `r-samegrelo.webp` | Red ship-to-shore port crane lowering a container onto a cargo ship. |
| `r-guria.webp` | Red horseshoe magnet lying on dark magnetic beach sand, grains pulled to its poles, sea behind. |
| `r-racha.webp` | Still mountain lake framed by dark pines. |
| `r-shida-kartli.webp` | Low wide fortress on a flat-topped hill at sunset. |
| `r-kvemo-kartli.webp` | Three striped factory chimneys over saw-tooth roofs, orange sky. |
| `r-samtskhe.webp` | Red ski-lift cabin on a cable above a snowy slope. |
| `r-mtskheta.webp` | Winding mountain road below a hill with the dark silhouette of a small domed church. |
| `r-abkhazia.webp` | One palm on a beach, calm sea, low sun. |
| `r-tbilisi.webp` | Television tower on a hill above dark roofs with lit windows, night. |

### 3. Tbilisi building facades: 640x640, full-bleed square, `client/src/art/raster/`
Straight frontal view with no perspective (except `f-villa`, `f-tower`), a regular rhythm of windows, about a quarter of them lit amber. The twelve must be told apart at 32 px by rhythm and colour.

| File | Picture |
|---|---|
| `f-khrush.webp` | Beige five-storey block, small windows, tiny balconies in every second column, some glazed differently. |
| `f-czech.webp` | Pale blue panel block with long white loggias and dark recesses. |
| `f-lvov.webp` | Cream block with a full-height terracotta stairwell strip in the middle. |
| `f-moscow.webp` | Ochre and cream checkerboard of concrete panels, one window in each. |
| `f-tukhareli.webp` | Green high-rise with small trapezoid balconies staggered like steps. |
| `f-kavlashvili.webp` | Dark red high-rise with wide pale balconies alternating left, right and centre. |
| `f-yard.webp` | Two-storey carved wooden gallery around an inner yard, washing on the line. |
| `f-glass.webp` | New glass curtain wall with diagonal sky reflections and a few lit offices. |
| `f-brick.webp` | Red brick wall with four big windows in pale stone frames. |
| `f-villa.webp` | Detached white house with a tiled hip roof, garden and path. |
| `f-market.webp` | Two rows of market kiosks with striped awnings and lit counters, seen from the front. |
| `f-tower.webp` | Tall residential tower at night, slightly from the corner, lower blocks behind. |

### 4. Board covers: 640x640, full-bleed square, `client/src/art/raster/`

| File | Picture |
|---|---|
| `m-world.webp` | World map made of small square windows on night petrol, a few of them lit. |
| `m-georgia.webp` | Raised amber shape of Georgia between a blue sea in the west and green land, small square town markers. |
| `m-tbilisi.webp` | City from above at night: a river crossed by two white bridges, square blocks, some lit. |
| `m-grand.webp` | Large ring of coloured squares around a courtyard with three white towers. |
| `m-blitz.webp` | Square-faced stopwatch on brick orange, a quarter of the dial amber, speed lines. |
| `m-custom.webp` | Blueprint grid with three coloured squares placed and a cursor over an empty fourth. |
