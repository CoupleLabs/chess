import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

const file = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const api = new URL(
  loadEnv('production', file('./'), 'CHESS_API_URL').CHESS_API_URL || 'https://chess.couplelabs.cn/api',
);
if (
  api.protocol !== 'https:' &&
  !(api.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(api.hostname))
) {
  throw new Error('CHESS_API_URL 需要使用 HTTPS 或本地回环地址');
}
export default defineConfig(({ mode }) =>
  mode === 'search-worker'
    ? {
        root: file('./'),
        publicDir: false,
        build: {
          target: 'es2019',
          outDir: 'dist/workers',
          emptyOutDir: true,
          lib: {
            entry: file('src/search.worker.ts'),
            name: 'ChessSearch',
            formats: ['iife'],
            fileName: () => 'search.js',
          },
        },
      }
    : {
        root: file('./'),
        publicDir: false,
        define: { CHESS_API_URL: JSON.stringify(api.href.replace(/\/$/, '')) },
        build: {
          target: 'es2019',
          outDir: 'dist',
          emptyOutDir: true,
          lib: {
            entry: file('src/main.ts'),
            name: 'ChessQuest',
            formats: ['iife'],
            fileName: () => 'game.js',
          },
        },
        plugins: [
          {
            name: 'wechat-game-assets',
            generateBundle() {
              const copy = (name, path) =>
                this.emitFile({ type: 'asset', fileName: name, source: readFileSync(file(path)) });
              copy('game.json', 'game.json');
              for (const name of readdirSync(file('./art')).filter((name) => /\.png$|^quest-sky-.*\.jpg$/.test(name)))
                copy('art/' + name, 'art/' + name);
              for (const name of readdirSync(file('../src/assets/sounds')).filter((name) => name.endsWith('.mp3')))
                copy('sounds/' + name, '../src/assets/sounds/' + name);
            },
          },
        ],
      },
);
