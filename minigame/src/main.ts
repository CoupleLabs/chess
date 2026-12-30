import { CanvasUI } from './canvas';
import { Player } from './account';
import { GameCatalog } from './catalog';
import type {Hall} from './lobby';
import { Lessons } from './lessons';
import { ChessEngine, AIEngine } from '../../src/engine';
import type { Move, MoveResult, PieceColor } from '../../src/types';
import { api, installPrivacyPrompt, modal } from './platform';
import { readBook, saveBook,accessibleStage } from '../../src/learning/assessment';
import { stages } from '../../src/learning/curriculum';
import { moveSound } from '../../src/audio/chessSounds';
import { playChessSound, soundEnabled, toggleSound } from './sound';

import type { DailyReport, PracticeJournal } from '../../src/learning/practiceJournal';
import { dailyTask, recordDailyPractice } from '../../src/learning/dailyTasks';

type Page = 'preferences' | 'daily' | 'home' | 'beginner' | 'academy' | 'mate' | 'mateInTwo' | 'mateInThree' | 'openingBook' | 'openings' | 'match' | 'account' | 'camp';
installPrivacyPrompt();
const ui = new CanvasUI();
let page: Page = 'home';
let hall: Hall='home';
function switchHall(next:Hall){
  hall=next;
  ui.reset();
  ui.invalidate();
}
const player = new Player(ui, next => {
  daily = undefined;
  dailyKey = '';
  lessons.reset();
  go(next);
});
const record: PracticeJournal['record'] = (...args) => player.journal?.record(...args);
const lessons = new Lessons(ui, () => player.storage, record);
let daily: DailyReport | undefined;
let dailyKey = '';
async function openDaily() {
  const report = await player.dailyReport().catch(error => {
    // Keep the current plan reachable while the journal waits for a connection.
    if (page === 'daily' && dailyKey) {
      dailyKey = '';
      go('daily', true);
    }
    throw error;
  });
  if (!report) return;
  daily = report;
  dailyKey = '';
  go('daily');
}
function returnToMap() {
  lessons.resumeRegion();
  go('academy', true);
}
function dailyScreen() {
  if (!daily) return;
  const key = dailyKey, task = dailyTask(key);
  if (task) {
    lessons.practice(key, task, a => {
      const storage = player.storage, book = readBook('default', storage);
      const next = recordDailyPractice(book, key, a);
      if (next !== book) saveBook('default', next, storage);
      record(key, a.correct, a.assistance);
      if (a.correct && daily && !daily.completed.includes(key)) daily.completed.push(key);
    }, () => {
      if (lessons.correct) ui.row([['完成练习', openDaily], ['回到地图', returnToMap]], true);
    });
    return;
  }
  ui.text(daily.day + ' · 北京时间');
  ui.text(daily.distinct ? '今日首次答对率 ' + Math.round(100*daily.firstCorrect/daily.distinct) + '%' : '今天还没有作答');
  ui.text('已练 ' + daily.distinct + ' 题 · 共作答 ' + daily.attempts + ' 次');
  ui.text(daily.skills.map(s => (s.module === 'mate' ? '一步杀' : '分级练习') + '：' + s.level).join(' · '));
  for (const key of daily.tasks) {
    const reason = daily.reasons?.[key];
    if (reason) ui.text(reason, 14);
    ui.row([[(daily.completed.includes(key) ? '✓ 复习 · ' : '开始 · ') + (dailyTask(key)?.topic ?? '练习'), () => {
      dailyKey = key;
      ui.reset();
    }]]);
  }
  ui.row([['回到地图', returnToMap]]);
}
const catalog = new GameCatalog(ui, () => player.storage, record);
let board = ChessEngine.initializeBoard(),
  side: PieceColor = 'white',
  last: Move | null = null,
  outcome = '';
let computer = false,
  search: ReturnType<typeof setTimeout> | undefined;
let engine: ReturnType<typeof wx.createWorker> | null = null;
function stopSearch() {
  clearTimeout(search);
  engine?.terminate();
  engine = null;
}
function computerMove() {
  const position = board;
  const active = () => page === 'match' && board === position && side === 'black' && computer;
  function play(m: Move | null) {
    if (!active()) return;
    stopSearch();
    if (m) {
      const result = ChessEngine.makeMove(board, m.from, m.to, last, m.promotionType);
      apply(result);
      playChessSound(moveSound(result));
    }
    ui.invalidate();
  }
  function fallback() {
    if (active()) play(AIEngine.calculateBestMove(board, side, 1, last));
  }
  try {
    engine = wx.createWorker('workers/search.js');
    engine.onMessage((reply) => {
      const data = reply.message ?? reply;
      if ('move' in data) play(data.move as Move | null);
      else fallback();
    });
    engine.onError?.(fallback);
    engine.onProcessKilled?.(fallback);
    search = setTimeout(fallback, 8000);
    engine.postMessage({ board, side, last });
  } catch {
    fallback();
  }
}
function go(next: Page, reverse = false, resumeCamp = false) {
  if (
    player.account &&
    !player.learner &&
    ['beginner', 'academy', 'mate', 'mateInTwo', 'mateInThree', 'openingBook', 'openings', 'camp'].includes(next)
  )
    next = 'account';
  stopSearch();
  lessons.leaveCourse();
  catalog.leave();
  page = next;
  if(next==='home') hall='home';
  if (next === 'camp' && resumeCamp) lessons.resumeCamp();
  ui.reset(reverse);
  ui.invalidate();
  if (['beginner', 'academy', 'mate', 'mateInTwo', 'mateInThree', 'openingBook', 'openings', 'camp'].includes(next))
    player.storage.setItem('chess.study-section', next);
}
function newMatch(ai: boolean) {
  board = ChessEngine.initializeBoard();
  side = 'white';
  last = null;
  outcome = '';
  computer = ai;
  go('match');
}
function apply(r: MoveResult) {
  board = r.newBoard;
  last = r.move;
  outcome = r.isCheckmate ? (side === 'white' ? '白方胜' : '黑方胜') : r.isStalemate ? '逼和' : '';
  side = side === 'white' ? 'black' : 'white';
}
function match() {
  ui.text(
    outcome ||
      (side === 'white' ? '白方' : '黑方') + '走棋' + (ChessEngine.isInCheck(board, side) ? ' · 将军' : ''),
    22,
  );
  ui.board(
    'match' + side,
    board,
    side,
    last,
    !!outcome || (computer && side === 'black'),
    (_, r) => {
      apply(r);
      if (computer && !outcome) search = setTimeout(computerMove, 100);
    },
    'white',
  );
  if (outcome) ui.row([['再来一局', () => newMatch(computer)]], true);
}
ui.back = async () => {
  if (ui.closeTrail()) return;
  if(page==='preferences'){
    page='home';ui.reset(true);ui.invalidate();return;
  }
  if(page==='home'&&hall!=='home'){switchHall('home');return}
  if (page === 'match' && last && !outcome && !(await modal('离开本局？','离开后，这盘棋无法继续。'))) return;
  if (page === 'daily' && dailyKey) { await openDaily(); return; }
  if ((page === 'account' && player.back()) || catalog.back(page) || lessons.back(page)) {
    ui.reset(true);
    ui.invalidate();
    return;
  }
  go(page === 'openingBook' ? 'openings' : 'home', true);
};
ui.chooseMate=depth=>go(depth===1?'mate':depth===2?'mateInTwo':'mateInThree');
const titles: Record<Page, string> = {
  daily: '今日练习',
  home: '',
  preferences:'游戏设置',
  beginner: '新手入门',
  academy: '成长地图',
  mate: '一步杀',
  mateInTwo: '二步杀',
  mateInThree: '三步杀',
  openingBook: '开局目录',
  openings: '开局训练',
  match: '对弈大厅',
  account: '我的',
  camp: '分级训练营',
};

ui.drawScreen = () => {
  const login = page === 'account' && player.needsLogin;
  ui.frame(
    login ? 'home' : page,
    () => {
      if (page === 'home' || login) {
        const s = player.storage,
          saved = s.getItem('chess.study-section');
        const book=readBook('default',s);
        const resume =
          book.draft?'academy':saved === 'beginner' || saved === 'openings' || saved === 'mate' || saved === 'mateInTwo' || saved === 'mateInThree' || saved === 'openingBook' || saved === 'camp'
            ? saved
            : 'academy';
        const stage=stages[book.draft?.stage??book.stage];
        const captions = {
          beginner: '继续新手入门',
          camp: '继续分级训练',
          mate: '继续一步杀',
          mateInTwo: '继续二步杀',
          mateInThree: '继续三步杀',
          openingBook: '继续开局目录',
          openings: '继续开局训练',
          academy: book.draft
            ? '继续阶段验收'
            : saved || book.learned.length || book.results.length
              ? '继续冒险'
              : '开始冒险',
        };
        ui.lobby(
          {
            account: player.learner ? '我的 · ' + player.learner.name : '我的',
            region: stage.region,
            grade: stage.name, hall: login?'home':hall,
            regionNumber:book.stage+1,
            nextOpen:book.stage<accessibleStage(book),
            regions: stages.length,

            resume: captions[resume],
          },
          {
            home:()=>switchHall('home'),
            training:()=>switchHall('training'),
            arena:()=>switchHall('arena'),
            bag:()=>{lessons.resumeRegion();lessons.bag='mistakes';go('academy')},
            region:()=>{lessons.reset();lessons.region=true;go('academy')},
            resume: () => {
              if (resume === 'academy') {
                lessons.reset();
                lessons.region = true;
              }
              go(resume, false, resume === 'camp');
            },
            academy: () => {
              lessons.reset();
              go('academy');
            },
            beginner: () => go('beginner'),
            camp: () => go('camp'),
            mate: () => go('mate'),
            mateInTwo: () => go('mateInTwo'),
            mateInThree: () => go('mateInThree'),
            openings: () => go('openings'),
            ai: () => newMatch(true),
            duel: () => newMatch(false),
            account: () => player.openMine(),
            preferences:()=>go('preferences'),
          },
        );
      } else if(page==='preferences'){
        ui.chapter('quest-map.jpg','游戏设置','保存在本设备')
        ui.setting('棋盘音效',soundEnabled()?'已开启 · 点按关闭':'已关闭 · 点按开启',toggleSound)
        ui.setting('棋盘坐标',ui.showCoords?'已显示 · 点按隐藏':'已隐藏 · 点按显示',()=>{
          wx.setStorageSync('sky.coords.off',ui.showCoords)
          ui.showCoords=!ui.showCoords
        })
        ui.setting('我的棋手证',player.learner?'档案与账户设置':'登录并同步练习',()=>player.openMine())
        ui.row([['完成',ui.back]],true)
      } else if (page === 'account') player.screen(openDaily);
      else if (page === 'daily') dailyScreen();
      else if (page === 'match') match();
      else if (page === 'beginner') lessons.beginner(() => go('academy'), () => go('openings'));
      else if (page === 'academy') lessons.academy();
      else if (page === 'camp') lessons.camp();
      else if (page === 'openings') lessons.openings(() => go('openingBook'));
      else if (page === 'openingBook') catalog.openings();
      else {
        const depth = page === 'mate' ? 1 : page === 'mateInTwo' ? 2 : 3;
        if (!catalog.tactics(depth)) lessons.tactics(depth === 2, () => catalog.chooseGroup());
      }
      if (login) player.loginPrompt();
      else player.sync();
    },
    page === 'account' ? player.title : titles[page],
    login ? 'home' : page==='home'?hall:page === 'account' ? player.title : lessons.scene(page),
    lessons.hasCampBoard,
  );
};
wx.onShow(() => {
  void player.cloud?.flush();
  void player.journal?.flush().catch(() => {});
  ui.invalidate();
});
ui.drawScreen();
if (api.credentials())
  ui.run(async () => {
    try {
      await player.restore();
    } catch {
      ui.feedback(api.credentials() ? '暂时无法同步，点「我的」重试' : '登录已过期，点「我的」重新登录');
    }
  });
