import { build } from 'esbuild';
import { rmSync } from 'node:fs';

rmSync('dist/server.js', { force: true });

await build({
  entryPoints: ['server/index.ts'],
  outfile: 'dist/server.js',
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  sourcemap: false,
  minify: false,
  // Native / CJS runtime dependencies stay external and are resolved from node_modules.
  packages: 'external',
  logLevel: 'info',
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
});
