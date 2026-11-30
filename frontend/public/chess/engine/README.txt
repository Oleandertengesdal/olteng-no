olteng engine builds served to the browser.

One folder per version, e.g. v0.1/engine.js + v0.1/engine.wasm.
The version the chess page plays is the first entry in
src/data/chess/progress.ts -> engineVersions.

Copy a build in with:  npm run chess:sync -- --engine <folder> --version v0.1
(<folder> = olteng-chess/build-wasm, or the unzipped "engine-wasm" CI artifact)
