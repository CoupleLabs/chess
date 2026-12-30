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
    ...['quest-sky-isle.jpg', 'quest-sky-clouds.jpg', 'sky-icons.png', 'sky-nav.png', 'guide.png',
      ...['white','black'].flatMap(color=>['pawn','knight','bishop','rook','king','queen'].map(piece=>color+'-'+piece+'.png'))
    ].map(name=>({ from: '../minigame/art/'+name, to: 'dist/assets/'+name })),
    { from: '../src/assets/sounds', to: 'dist/sounds' },
  ] },
  defineConstants: { CHESS_API_URL: JSON.stringify(base.replace(/\/$/, '')) },
  mini: { compile: { include: [path.resolve(__dirname, '../../src')] } },
};
