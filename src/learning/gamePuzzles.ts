import type { Piece, PieceType } from '../types';
import type { Puzzle } from './matePuzzles';

const types: Record<string, PieceType> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

// These positions have no castling rights or en passant target. Pawns on
// their starting rank can still advance two squares.
export function placementBoard(placement: string): Puzzle['board'] {
  return placement.split('/').map((rank, row) => [...rank].flatMap<Piece | null>(symbol => {
    if (/^[1-8]$/.test(symbol)) return Array<null>(Number(symbol)).fill(null);
    const color = symbol === symbol.toUpperCase() ? 'white' : 'black';
    const type = types[symbol.toLowerCase()];
    return [{ color, type, hasMoved: type !== 'pawn' || row !== (color === 'white' ? 6 : 1) }];
  }));
}

function gamePuzzle(id: string, placement: string, side: Puzzle['side'], title: string, hint: string, explanation: string): Puzzle {
  const board = placementBoard(placement);
  return { id, board, side, title, hint, explanation };
}

export const gameMatesInOne = [
  // Lichess 00K48 · 27. Rf8#
  gamePuzzle('00K48', '6k1/6pp/p2B4/2pP4/P1q5/6P1/2P1p2P/5RK1', 'white', '象给车扎根',
    'd6 的白象一路看向 f8。', '白车到 f8 贴身将军，黑王不能吃受白象保护的车。'),
  // Lichess 00f0m · 37...Qxg2#
  gamePuzzle('00f0m', '7k/5Q2/3p2p1/3Nb1qp/4P3/1P5P/r5P1/5R1K', 'black', '沿线攻入兵墙',
    '从 g5 沿 g 线往下看，第二横线上还有一辆黑车。', '黑后吃掉 g2 兵，a2 的黑车隔着整条横线保护黑后。'),
  // Lichess 00rIF · 36...Rh8#
  gamePuzzle('00rIF', '1r6/p7/1p3k1K/P2p2R1/2p5/2P3P1/2P3P1/1R6', 'black', '让王守住出口',
    '白王到了 h6，黑王在 f6 守住了哪些格？', '黑车到 h8 控制 h 线，黑王封住白王在 g 线的退路。'),
  // Lichess 02oT0 · 32. Qg8#
  gamePuzzle('02oT0', '4k3/1bpq1pQ1/p2p1p2/3P1N2/8/5P1P/P7/4K3', 'white', '马守住出口',
    '黑王留在 e8。f5 马看住了 e7，哪一手能沿第八横线将军？', '白后到 g8 横向将军。黑王受到己方棋子和白马的限制，无法离开底线。'),
  // Lichess 02FsQ · 26...Qxf2#
  gamePuzzle('02FsQ', 'b3RQ2/p1p2ppk/7p/8/8/3P3P/PPP2P1K/4q1N1', 'black', '角落里的长象',
    'a8 的象沿长斜线看住 h1。哪一枚黑子能扫过第二横线？', '黑后吃 f2 兵，沿第二横线将军。长斜线上的黑象让白王无法躲到 h1。'),
  // Lichess 05P6M · 40. Qh8#
  gamePuzzle('05P6M', '1Q6/8/p3qppk/p2p4/7p/2P1rNN1/6K1/8', 'white', '后从侧翼切入',
    '白马已限制黑王，白后能从第八横线控制 h 线吗？', '后到 h8 从侧面将军。黑王身旁的兵和白马控制的格子封住了出口。'),
  // Lichess 00Yfi · 45...Bxf5#
  gamePuzzle('00Yfi', '1Q6/5p1k/4b1pp/5B2/3p2KP/6P1/P3R3/5r2', 'black', '吃掉逃格的守卫',
    '白王的四周很拥挤。看看白象所在格能否成为将军点。', '黑象吃 f5 象，贴着白王将军。g6 兵护象，f1 车沿 f 线控制逃格。'),
  // Lichess 058yx · 51...Rh2#
  gamePuzzle('058yx', '8/5k2/3b4/8/4R1BP/4p2K/5r2/8', 'black', '象护贴身车',
    '黑象从 d6 望向 h2，白王已经贴到边线。', '黑车到 h2 将军。d6 象防止白王吃车，f3 兵控制 g2。'),
  // Lichess 052Zq · 33. Qh7#
  gamePuzzle('052Zq', '5rk1/4pp2/p2p2P1/3P2b1/2r2P1Q/8/q6P/5RK1', 'white', '兵给后做支点',
    'g6 兵可以保护哪两个第七横线上的格？', '白后到 h7 将军。g6 兵护后并限制 f7，黑王无处应将。'),
  // Lichess 00SeK · 36. Qg7#
  gamePuzzle('00SeK', '6k1/pp5p/4r1pP/5pP1/3Q1n2/P1P5/KP6/5q2', 'white', '沿长斜线贴王',
    '从 d4 到黑王附近，找一个有白兵保护的后落点。', '白后到 g7 受 h6 兵保护，同时控制 f8 和 h8。'),
  // Lichess 05NTl · 44...Qg5#
  gamePuzzle('05NTl', '5k2/5p2/p7/2q5/2N1QK2/3R2r1/P4b2/1R6', 'black', '被车保护的后',
    '看看 g3 车沿 g 线能保护白王身旁哪一格。', '黑后到 g5 与白王贴身，g3 车护后，白王周围的逃格也都被控制。'),
  // Lichess 01V7x · 50. Rb8#
  gamePuzzle('01V7x', '4kr2/1R6/p1pKP3/P4r2/8/8/8/8', 'white', '兵王合封底线',
    '白王与 e6 兵已分管第七横线的格子。', '白车到 b8，将军线路上没有黑子可以挡住；白王和兵断掉了黑王的退路。'),
  // Lichess 02w5A · 31...Re1#
  gamePuzzle('02w5A', '8/p5kp/1p6/3P2P1/3RK1bP/5r2/PP3P1R/3r4', 'black', '两车分工',
    'f3 车封住第三横线，另一辆车能从哪里瞄准 e4？', 'd1 车转到 e1，沿 e 线将军。f3 车和 g4 象参与封锁白王。'),
  // Lichess 04ZIs · 32...Nh2#
  gamePuzzle('04ZIs', '4r3/ppR5/3P2pk/3N2p1/2Bb2n1/1P5P/P5P1/1R3K2', 'black', '封线后跳马',
    '黑象在 d4，黑车在 e8。寻找黑马能攻击 f1 的落点。', '黑马跳到 h2，攻击 f1。白王无法挡住马将，也无法躲开黑车与黑象的封锁。'),
  // Lichess 001cr · 39. Be8#
  gamePuzzle('001cr', '8/3B2pp/p5k1/6P1/1ppp1K2/8/1P6/8', 'white', '象兵捕王',
    'g5 兵控制 f6 与 h6。白象能沿哪条斜线补上将军？', '白象到 e8，沿 f7 将军。白王保护 g5，黑王的退路被兵和白象封住。'),
];

export const gameMatesInTwo = [
  // Lichess 008aL · 39...Rb1+ 40. Rd1 Rxd1#
  gamePuzzle('008aL', '7k/6p1/1r5p/P4p2/3Rp3/4P3/5PPP/6K1', 'black', '逼车垫底线',
    '白方三个兵挡住王，先用黑车沿第一横线将军。', '黑车到 b1，将白车引回 d1 挡将，再吃掉垫子。'),
  // Lichess 05VUp · 43. Rh8+ Rh7 44. Rxh7#
  gamePuzzle('05VUp', '5R2/p1p3r1/7k/3P2qr/8/1P1Q4/P4KP1/8', 'white', '用车攻边王',
    '黑王在 h6。白车到 h 线将军后，留意黑车能在哪里挡。', '白车到 h8，黑车到 h7 挡将，白车吃 h7，d3 后沿斜线保护它。'),
  // Lichess 04noT · 69. Qh1+ Rh4 70. Qxh4#
  gamePuzzle('04noT', '6rk/1Q3Kp1/5p2/8/P4r2/8/8/8', 'white', '长斜线转边线',
    '白王封住 g8，白后可以沿长斜线到达 h 线。', '白后到 h1 后沿 h 线将军；黑车挡在 h4，白后吃车将死。'),
  // Lichess 00yTd · 51. Qd8+ Kh7 52. Qh8#
  gamePuzzle('00yTd', '6k1/5p2/2p3q1/3p2Q1/p1nB4/5P1P/6PK/8', 'white', '逼王走向象线',
    '白象从 d4 瞄准 h8。白后先从底线把王赶向边线。', '白后到 d8 将军，黑王到 h7，再走后到 h8，由 d4 象护后。'),
  // Lichess 01ws2 · 39. Qxf7+ Kh8 40. Qg8#
  gamePuzzle('01ws2', '1q3bk1/5ppp/8/3Qr3/2B5/6NP/6PK/8', 'white', '先打开 f7',
    '白象在 c4，与白后一起瞄准 f7。', '白后吃 f7 兵迫王退到 h8，再到 g8 将死。c4 象沿长斜线支援。'),
  // Lichess 00ocD · 48...Bg3+ 49. Nxg3 hxg3#
  gamePuzzle('00ocD', '1R6/8/8/4p3/4Nk1p/5P1P/6PK/r3b3', 'black', '弃象给兵开路',
    '黑兵在 h4，可以吃到 g3。怎样迫使一枚白子站到那里？', '黑象到 g3 将军，白马吃象后，h4 兵吃回，再次将军并封死白王。'),
  // Lichess 00yHW · 41. g4+ Kh4 42. Rh6#
  gamePuzzle('00yHW', '8/6r1/pR6/6pk/8/6PP/6K1/8', 'white', '先兵后车',
    '黑王在 h5。白兵将军能把它赶进哪一个陷阱？', '白兵到 g4 把黑王逼到 h4，白车横移 h6，封住 h 线。'),
  // Lichess 05SUK · 36. Qf7+ Kh8 37. Qf8#
  gamePuzzle('05SUK', '6k1/4p2p/3pP1p1/8/8/1P5q/5Q1P/4n2K', 'white', '兵护后侵入',
    '白兵 e6 支援第七横线，白后可以从 f 线进攻。', '白后到 f7 将军，黑王退到 h8，再走后到 f8 封住底线。'),
  // Lichess 01yuj · 37...f6+ 38. Kf4 e5#
  gamePuzzle('01yuj', '8/5pk1/1R2p1p1/1P4K1/4P1PP/7r/8/8', 'black', '双兵接力',
    '先用 f 兵将军，算一算白王被赶到哪里。', '黑兵到 f6 将军，白王到 f4，黑方再推 e5，两个兵配合黑车完成封锁。'),
  // Lichess 03jES · 48. Rf7+ Ke8 49. Ra8#
  gamePuzzle('03jES', '6r1/4k3/R3P3/p2p1R2/P2Pn1r1/6P1/6K1/8', 'white', '双车接班',
    'f5 车先逼王退，a6 车再封另一条横线。', '白车到 f7 将军，黑王退到 e8 后，另一辆车到 a8 将死。'),
  // Lichess 01fF8 · 33...Qf4+ 34. g3 Qxf2#
  gamePuzzle('01fF8', '8/6kp/Q5p1/8/2q5/2P4P/5PPK/R3r3', 'black', '先诱兵再换线',
    '白王在 h2，g 兵移动后会改变哪些逃格？', '黑后到 f4 将军，白方推 g3 遮挡斜线，黑后随即吃 f2 兵，从第二横线将死。'),
  // Lichess 00TQf · 46...h5+ 47. Kh4 Ng6#
  gamePuzzle('00TQf', '4r1k1/p1R1n2p/4N3/5r2/6K1/6PP/P3R3/8', 'black', '兵把王赶给马',
    '黑方 h 兵还在起始格。一次两格推进能迫使白王去哪里？', '黑兵到 h5 将军，白王到 h4，黑马从 e7 到 g6 完成将死。'),
  // Lichess 04I7U · 30. Rd8+ Kf7 31. Rf8#
  gamePuzzle('04I7U', '6k1/p2R2p1/6Np/5P2/6P1/7P/P1r2r2/6K1', 'white', '马钩住边线',
    'g6 马保护 f8。先用车将军，把黑王赶进车马的控制区。', '白车到 d8 将军，黑王到 f7，白车再到 f8。g6 马护车，f5 兵护马。'),
  // Lichess 02MnG · 49...g4+ 50. fxg4 Bxg4#
  gamePuzzle('02MnG', '8/8/7R/P5p1/7P/3R1P1K/5kr1/3b4', 'black', '打开象的斜线',
    '白王在 h3。先用 g 兵将军，迫使白兵进入黑象的攻击线。', '黑兵到 g4 将军，白 f 兵吃回后，d1 象沿长斜线到 g4 吃兵将死。'),
  // Lichess 03vsy · 41. Rf8+ Ke7 42. f6#
  gamePuzzle('03vsy', '6R1/3r1k2/4N3/4KPp1/1p6/3r4/5P2/8', 'white', '车先手、兵收网',
    '先用车贴近黑王将军，注意 e6 马能保护的格子。', '白车到 f8，迫使黑王到 e7。白兵推进 f6 将军，白王与马共同守住出口。'),
];
