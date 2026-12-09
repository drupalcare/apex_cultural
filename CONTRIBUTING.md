# Contributing to APEX Cultural

Patches are welcome through the issue queue at
https://www.drupal.org/project/issues/apex_cultural. Drupal's coding standards
apply, and the base theme's `CONTRIBUTING.md` covers what all APEX sub-themes
share.

## Where a change belongs

`apex_cultural` is styling on top of `apex_theme`.

- Page structure, regions and shared templates belong to `apex_theme`.
- Settings and behavior belong to the modules of the `apex` suite.
- This theme holds only its color scheme choice, its page order, and a thin
  layer of CSS for its own look.

A fix made in the base theme is made once for every sub-theme. Check the APEX
documentation first: if the suite already ships the pattern, use it.

## CSS rules

- Declare defaults in `@layer apex.tokens` so an explicit site-owner setting
  wins. Un-layered CSS beats layered CSS at any specificity.
- Feed the parent's custom properties instead of restating its rules.
- Where a rule needs them, add the media queries `prefers-reduced-motion`,
  `prefers-contrast: more`, `forced-colors: active` and `print`.
- No hardcoded colors, lengths, durations or opacities. Use tokens and
  `color-mix(in srgb, ...)`.
- Logical properties only, so right-to-left languages work.
- Declare `:root` values only when they are truly global.
- ASCII only in CSS and JavaScript.

## Local checks

```sh
phpcs --standard=phpcs.xml .
phpstan analyse -c phpstan.neon
```

Both run in the drupal.org pipeline. Check the file count of phpcs as well as
its exit code, because it also exits 0 when it finds no files.

## Before you open the merge request

- [ ] phpcs and phpstan pass, with a non-zero file count.
- [ ] The change belongs here, not in `apex_theme` or an `apex_*` module.
- [ ] Nothing is added that the APEX suite already ships.
- [ ] New CSS loses to an owner setting and carries the media queries it needs.
- [ ] No new hardcoded color, length, duration or opacity.
