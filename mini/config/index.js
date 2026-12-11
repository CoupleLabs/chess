const path = require('node:path');
const base = process.env.CHESS_API_URL || 'https://chess.couplelabs.cn/api';
module.exports = {
  projectName: 'chess-quest',
  date: '2026-12-01',
  designWidth: 750,
  sourceRoot: 'src',
  outputRoot: 'dist',
  framework: 'react',
  compiler: 'webpack5',
  cache: { enable: false },
  plugins: ['@tarojs/plugin-platform-weapp'],
  copy: { patterns: [
    { from: '../src/assets/quest-map.webp', to: 'dist/assets/quest-map.webp' },
    { from: '../src/assets/sounds', to: 'dist/sounds' },
  ] },
  defineConstants: { CHESS_API_URL: JSON.stringify(base.replace(/\/$/, '')) },
  mini: { compile: { include: [path.resolve(__dirname, '../../src')] } },
};
