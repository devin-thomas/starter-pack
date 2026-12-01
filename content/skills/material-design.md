---
skill_id: material-design
updated: 2026-12-01
---

# Material Design

Give a web or Android interface the Google Material 3 look with official Material Symbols: one icon family, state you can see in the glyph, rounded tonal surfaces, and icon-only controls that still speak to screen readers.

## Use this when

You want an interface to look and behave "more Material", you are replacing a third-party icon set with Material Symbols, or your icon-only buttons are unclear to people or to assistive technology. It covers web (React or plain HTML and TypeScript) and Android with Jetpack Compose, including Android TV.

## How it works

1. **Take stock.** The agent lists the controls and icons on the screens you name and maps each icon to a Material Symbol. Concepts with no clear symbol keep their text.
2. **Vendor the symbols.** A script fetches the needed symbols from Google into your repository, as a TypeScript path table for the web and vector drawables for Android, with Google's license beside them. Builds never fetch icons.
3. **Replace the controls.** One small helper per platform draws each icon inside a control that owns the accessible name. Icon-only buttons say the action and, for toggles, the state ("Shuffle on"), and get a tooltip.
4. **Apply Material 3.** Full-rounded buttons, rounded tonal surfaces, visible focus, 48dp or 44px targets, and one accent color taken from your product.
5. **Verify.** Typecheck, tests, screenshots at desktop and phone (or TV) sizes, keyboard or D-pad traversal, and a screen reader spot check where one is available.

## Inputs and outputs

Provide the screens to change and the platform. You get one Material Symbols style across them, the replaced icon library removed, restyled controls and a report of what was checked and what was not. Brand strategy and copywriting alone are out of scope; for wording that an icon now carries, pair it with [No Useless Copy](/skills/no-useless-copy).

## Try it

> Use Material Design to move this player from Lucide to Material Symbols and Material 3 shapes, and keep every control's accessible name.
