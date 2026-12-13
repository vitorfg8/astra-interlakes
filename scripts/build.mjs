import * as esbuild from 'esbuild';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';

const settings = {
  entryPoints: ['src/game.js'],
  bundle: true,
  outdir: 'build',
  target: ['es2023'],
  loader: { '.jpg': 'dataurl', '.hdr': 'binary', '.woff2': 'dataurl' },
  logLevel: 'info',
  minify: true,
};

if (process.argv.includes('--serve')) {
  const ctx = await esbuild.context(settings);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: '.', host: '127.0.0.1', port: Number(process.env.PORT || 5173) });
  console.log('Astra em http://127.0.0.1:' + port);
} else {
  await esbuild.build(settings);
  const read = name => readFile(name, 'utf8');
  const [html, css, js] = await Promise.all(['index.html', 'build/game.css', 'build/game.js'].map(read));
  const licenses = await Promise.all((await readdir('licenses')).sort().map(name => read('licenses/' + name)));
  licenses.unshift(await read('LICENSE'));
  const standalone = html
    .replace('<link rel="stylesheet" href="./build/game.css">', () => '<style>' + css + '</style>')
    .replace('<script src="./build/game.js"></script>', () =>
      '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>\n<!--\n' + licenses.join('\n\n') + '\n-->');
  await mkdir('dist', { recursive: true });
  await writeFile('dist/Astra-Interlagos.html', standalone);
}
