# Third-party code and assets

## Loader animation: "Gate Shift" (dotm-circular-7), Dot Matrix

- **What we use:** the maths and look of the "Gate Shift" loader: a 5 by 5 dot grid without its corners, with the five-petal, ring and diagonal
  waves. It was ported from React DOM and CSS to React Native (`src/lib/dotLoader.ts`, `src/components/DotLoader.tsx`). The waves run on a
  shared 20-cycle loop so the animation has no jump. The original source is not copied into the app.
- **Source:** https://dotmatrix.zzzzshawn.cloud/ and https://github.com/zzzzshawn/matrix
- **Licence:** "Custom Proprietary License", Copyright (c) 2026 dot-matrix contributors, all rights reserved. It allows use in commercial and
  non-commercial products. It prohibits, without written permission: (1) publishing, distributing or presenting any component from the project as a
  standalone reusable component, or as part of another component library; (2) selling, sublicensing or otherwise commercialising a component
  as a standalone component offering.
- **What that means for Offto:** the loader is used inside the app as its loading animation, which the licence allows. Do not publish
  `DotLoader` or `dotLoader.ts` as a package, a template or a component library, and do not offer it as a standalone component. If that is ever wanted,
  ask the copyright holder for written permission first.

## Fonts and sound

- **Fraunces, Patrick Hand and Caveat** (`@expo-google-fonts/*`): SIL Open Font License 1.1. Free to use and bundle in an app.
- **Hand-drawn icon paths** (`src/data/iconGlyphs.json`): traced from the Ionicons outlines (MIT) and redrawn with a wobble in code.
- **Page-turn sound** (`assets/sounds/page-turn.wav`): synthesised by `scripts/make-page-sound.mjs` from filtered noise. No samples from anyone else.
