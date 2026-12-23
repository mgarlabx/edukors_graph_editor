# Edukors Graph Editor: instructions for AI agents

Desktop editor for [Edukors Graph](https://github.com/mgarlabx/edukors_graph) courses: Electron, React and TypeScript on
[Edukors Common](https://github.com/mgarlabx/edukors_common_ux), which provides the window, files, settings and assistant.

## Commands

Node.js 22.12 or later, npm and git.

```sh
npm ci
npm start                                                             # build and open the app
npm run typecheck
npm test                                                              # vitest
node scripts/build.mjs --no-bump && node scripts/smoke-electron.mjs   # the real app, with hidden windows
```

- If the smoke test says Electron is missing (`ENOENT`), run `node -e "require('electron')"` once to download it.
- **Parity tests are skipped, not failed, when something is missing.** They need PHP 8.4+ and the `edukors_graph`
  repository next to this one, or its path in `EDUKORS_GRAPH`. One of them also needs `EDUKORS_GRAPHS_SITE`, the path of
  the site's `graphs` folder. Check the skipped count before saying everything passed.
- `scripts/build.mjs` without `--no-bump` writes today's date as the version in `package.json`.

## Rules

- **Opening and saving a course changes nothing the author did not change.** The sample courses come back byte for byte.
- **The validator agrees with the player's `validate.php`:** an error here exactly when the player would refuse the course.
- **The schema comes from `edukors_graph`:** do not edit it here; use `npm run update-assets`. It records what it saw in
  `assets/VERSIONS.json`, which silences its warnings: review them first (`node scripts/update-assets.mjs --check`).
- **`assets/course_player.html` and `assets/course_viewer.html` are this editor's own code.** Never overwrite them with
  another player's files; port changes by hand.
- After changing `src/course/resources.ts`, run `npm run sync-player`; the build and tests fail if the copies are behind.
- Interface texts go in `src/i18n/locales/` (`pt`, `en`, `es`), with the same keys in the three.
- The page never sees the OpenRouter key, and course content runs only in sandboxed frames. Do not loosen the CSP.
- What belongs to every app is changed in Edukors Common, never in `node_modules`.
- After an `npm install`, check that `package.json` and the lockfile still name Common by `git+https`.
- Changes people will notice go in `CHANGELOG.md`, under "Unreleased", in English.
- **Pushing a `v*` tag publishes a release at once and sends it to the Microsoft Store.** Tags and hand-run workflows only
  at the maintainer's explicit request.

## Read before changing

| Subject | Document |
| --- | --- |
| Architecture, tests, code structure, keeping up with `edukors_graph` (in Portuguese) | `docs/development.md` |
| The `.egrx` file | `docs/formats/egrx-v1.md` |
| Signing, installers, Store, releases | `docs/distribution.md` |
| How the app is used | `docs/teacher-guide.md` and its translations |
