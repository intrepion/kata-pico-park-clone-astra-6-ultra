# Pocket Pals authored coverage

Run with Node.js 24, from the repository root:

```sh
npm ci --prefix .github/coverage
npm --prefix .github/coverage run coverage
```

This report measures all seven authored TypeScript modules. The shipped simulation suite runs unchanged with actual app and storage regressions and Canvas/Audio command checks. In the app win check the test positions players at key and exit, while real physics/overlap, win, persistence, and audio scheduling run unchanged. The optional browser suite and raster/audio output are not tested.
