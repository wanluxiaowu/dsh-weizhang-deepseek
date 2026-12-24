const fs = require('fs'),
  path = require('path');
const out = require('esbuild').buildSync({
  entryPoints: ['preview/preview.jsx'],
  bundle: true,
  write: false,
  platform: 'browser',
  target: 'es2022',
  loader: { '.css': 'text' },
  charset: 'utf8',
  nodePaths: [path.resolve('node_modules')],
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
});
let code = out.outputFiles[0].text;
for (const p of ['react', 'react-dom', 'scheduler'])
  code += '\n/* ' + fs.readFileSync('node_modules/' + p + '/LICENSE', 'utf8') + ' */';
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync(
  'dist/微账-Codex-离线预览.html',
  fs
    .readFileSync('preview/demo.html', 'utf8')
    .replace('PLACEHOLDER', () => code.replace(/<\/script/gi, '<\\/script')),
);
