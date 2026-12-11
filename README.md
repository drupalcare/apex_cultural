# APEX Cultural

APEX Cultural is a free Drupal sub-theme of [APEX
Theme](https://www.drupal.org/project/apex_theme) for museums, galleries,
theaters and other cultural venues.

Project page: https://www.drupal.org/project/apex_cultural

## Requirements

From `apex_cultural.info.yml` and `composer.json`:

- Drupal core `^11.3 || ^12`, and PHP 8.3 or later.
- Base theme: [APEX Theme](https://www.drupal.org/project/apex_theme)
  (`drupal/apex_theme`).
- The [APEX](https://www.drupal.org/project/apex) module (`drupal/apex`),
  submodule `apex_subtheme_helper`.

Drupal core will not install a theme whose module dependencies are not
installed. Enable the module above first, then the theme.

## Install

1. Add the theme with Composer, which also fetches `drupal/apex` and
   `drupal/apex_theme`:

   ```
   composer require drupal/apex_cultural
   ```

2. Enable the `apex_subtheme_helper` submodule of APEX.
3. At "Appearance", install APEX Cultural and set it as the default theme.

## Contributing and security

See `CONTRIBUTING.md` and `SECURITY.md` in this folder.

## License

GPL-2.0-or-later, as stated in `composer.json`.
