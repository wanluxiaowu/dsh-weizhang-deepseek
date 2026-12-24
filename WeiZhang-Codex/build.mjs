import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { build } = createRequire(import.meta.url)('esbuild');
await build({
  absWorkingDir: fileURLToPath(new URL('.', import.meta.url)),
  entryPoints: ['src/client.jsx'],
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  external: ['react', 'react-dom'],
  format: 'cjs',
  loader: { '.css': 'text' },
  outfile: 'client.js',
  charset: 'utf8',
  banner: {
    js: `window.__ModuleLoader__.load({id:'@local/weizhang-codex',factory(require){const module={exports:{}};`,
  },
  footer: { js: `return module.exports;}});` },
});
