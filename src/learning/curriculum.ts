import type { Board, MoveResult, PieceColor, PieceType } from '../types';
import { setup, type Attempt } from './matePuzzles';
import { analyzeFirst, twoMovePuzzles } from './twoMovePuzzles';

interface BaseTask { topic: string; prompt: string; why: string }
export interface ChoiceTask extends BaseTask { kind: 'choice'; options: string[]; answer: number }
export interface MoveTask extends BaseTask {
  kind: 'board'; board: Board; side: PieceColor;
  accepts: (attempt: Attempt, result: MoveResult) => boolean;
}
export type Task = ChoiceTask | MoveTask;
type Point = [number, number];
export interface Chapter {
  id: string;
  title: string;
  goal: string;
  terrain: string;
  stations: number[];
  trail: Point[]; // Practice stations followed by the assessment castle.
}
function baseChapter(title: string, terrain: string): Chapter {
  return { id: 'base', title, terrain, goal: '基础营地', stations: [0,1,2,3,4],
    trail: [[13,73],[26,44],[45,66],[53,30],[70,51],[85,24]] };
}
function fieldChapter(id: string, title: string, goal: string, trail: Point[]): Chapter {
  return { id, title, goal, terrain: id, stations: [5,6,7], trail };
}
interface Stage {
  id: string;
  chapters: Chapter[];
  name: string; region: string; emblem: PieceType; goal: string; lesson: string;
  practice: (Task & { id:string })[]; exam: Record<string, Task>;
}

function stations(tasks: Record<string,Task>) {
  return Object.entries(tasks).map(([id,task])=>({...task,id}));
}

export function choice(topic: string, prompt: string, options: string[], answer: number, why: string): ChoiceTask {
  return { kind: 'choice', topic, prompt, options, answer, why };
}
export function coordinates(move: Attempt) {
  return [move.from, move.to].map(p => String.fromCharCode(97 + p.col) + (8 - p.row)).join('–');
}
export function boardTask(topic: string, prompt: string, pieces: Parameters<typeof setup>[0], side: PieceColor,
  move: string, why: string): MoveTask {
  return { kind: 'board', topic, prompt, board: setup(pieces), side, accepts: attempt => coordinates(attempt) === move, why };
}

export const stages: Stage[] = [
  {
    id: 'meadow', name: '入门', region: '新芽草原', emblem: 'pawn', goal: '看清攻击、保护和将军', lesson: '每次落子前先找两位王，再检查对方上一手攻击了什么。吃子前沿直线、斜线和马步查一遍：谁能吃回来？',
    chapters: [baseChapter('新芽草原', 'pawn'), fieldChapter('windmill', '风车哨站', '看清攻击线，保护自己的王', [[14,69],[40,40],[61,65],[86,30]])],
    practice: stations({
      'safe-capture': boardTask('安全吃子', '白方走。用象吃掉无人保护的黑车。', [['g1','white','king'],['c4','white','bishop'],['f7','black','rook'],['a8','black','king']], 'white','c4–f7','c4 象沿 d5、e6 到 f7。黑王离得很远，无法吃回。'),
      'mate-or-stalemate': choice('将死与逼和','你已经封住对方王的全部去路。哪项条件还要检查，才能判为将死？',['对方必须少一辆车','对方王正在被将军，而且无法吃子或挡住攻击','必须由后走出最后一步'],1,'被将军且无合法应对才是将死。如果轮到对方、无棋可走却没有被将军，就是逼和。'),
      'evade-check': choice('应将', '自己的王正被车将军。应先检查什么？',['能否吃掉进攻子、挡住攻击线或把王移到安全格','能否攻击对方的后','是否已经完成出子'],0,'只有解除了将军，走法才合法。骑士的跳跃攻击不能用挡子解除。'),
      'rook-capture': boardTask('沿线吃子','黑方走。用车沿同一横线吃掉白马。',[['g8','black','king'],['b6','black','rook'],['f6','white','knight'],['a1','white','king']],'black','b6–f6','车沿第六横线从 b6 到 f6，途中没有棋子。'),
      'castle-safely': choice('易位条件','短易位前，除了王车未动、路上无子，还应检查什么？',['车不能被看见','王未被将军，途经格和终点均安全','对方必须同意'],1,'王不能借易位离开将军，也不能经过或落在被攻击的格子。'),
      'block-check': boardTask('风车挡将','黑车在 a1 沿底线将军。用白象挡住攻击。',[['h1','white','king'],['g3','white','bishop'],['a1','black','rook'],['a8','black','king']],'white','g3–e1','象从 g3 经 f2 到 e1，切断 a1 车对 h1 王的攻击。'),
      'bishop-capture': boardTask('辨认安全吃子','黑方走，用象吃掉白方无保护的马。',[['a8','black','king'],['e6','black','bishop'],['b3','white','knight'],['h1','white','king']],'black','e6–b3','黑象沿 d5、c4 到 b3。白王无法吃回。'),
      'king-distance': choice('检查落点','白王能走到紧贴黑王的位置吗？',['能，只要没有兵','不能，两王会互相攻击','只在残局可以'],1,'王不能走入被攻击的格子，两王之间必须保持距离。'),
    }),
    exam: {
      'knight-capture': boardTask('安全吃子','黑方走。用马吃掉白方无保护的车。',[['g8','black','king'],['e5','black','knight'],['d3','white','rook'],['a1','white','king']],'black','e5–d3','e5 马跳到 d3 吃车，a1 的白王无法回吃。'),
      'knight-check': choice('应将','被马将军时，哪种办法一定无法解除这次攻击？',['移王','在马和王之间垫子','吃掉将军的马'],1,'马越过中间格，垫子无法挡住攻击。'),
      'stalemate': choice('将死与逼和','轮到黑方，黑方无合法着法，黑王也没有被攻击。结果是什么？',['白方将死黑方','黑方跳过一回合','逼和'],2,'没有被将军且无合法着法是逼和。'),
      'recapture': choice('棋子保护','白后能吃一枚兵，随后黑马可无偿吃后。落子前最容易漏算什么？',['黑方的回吃','己方还剩几分钟','白后走过几个格'],0,'只看自己的吃子，会漏掉对方下一手。'),
      'rook-capture': boardTask('直线吃子','白方走。用车吃掉无保护的黑象。',[['g1','white','king'],['b2','white','rook'],['b7','black','bishop'],['h8','black','king']],'white','b2–b7','b 线中间没有棋子，黑王也守不到 b7。'),
      'block-check': boardTask('挡将','黑车沿 e 线将军。白方走，用象挡住攻击。',[['e1','white','king'],['c1','white','bishop'],['e8','black','rook'],['h8','black','king']],'white','c1–e3','象到 e3 截断了黑车与白王之间的路线。'),
      'pawn-attack': choice('兵的攻击','白兵在 d4，正前方的 d5 有黑马。白兵怎样才能吃子？',['向前吃 d5','只要斜前方 c5 或 e5 有对方棋子就能在那里吃子','退到 d3 再吃'],1,'白兵直走，向斜前方吃子。'),
      'bishop-path': choice('象的路线','白象从 c1 想走到 g5。d2 被自己的兵占住时会怎样？',['能跳过 d2','只有吃子时能跳过','这条路线被堵住'],2,'象沿斜线移动，不能越过任何棋子。'),
      'king-capture': choice('王的安全','对方一枚受保护的车贴近你的王将军。你的王可以怎样应对？',['寻找安全的逃格或其他合法应将','一定能吃掉这辆车','可以也走入被攻击的格子'],0,'王不能吃掉受保护的攻击子而留在将军中。'),
      'double-check': choice('双将','车和象同时将军时，应先寻找什么？',['用兵同时挡住两条线','王的合法移动，包括王自己吃子','用后反将即可'],1,'双将需要王自己移动到安全格。'),
      'castle-through': choice('易位安全','白王和车之间已清空，但短易位途经的 f1 正被黑象攻击。白方能短易位吗？',['能，只要 g1 安全','能，只要车受保护','不能，王途经的格也必须安全'],2,'易位时王的起点、途经格、终点都要安全。'),
      'material': choice('比较交换','你用马吃掉无保护的敌后，随后对方用兵吃掉这匹马。仅按子力计算，谁获利？',['用马换后的你','双方相等','吃掉马的一方'],0,'双方各损失一个棋子，但后的价值通常明显高于马。'),
    },
  },
  {
    id: 'forest', name: '初级', region: '栗子森林', emblem: 'knight', goal: '识别双击和强制应对', lesson: '找出两个能同时攻击的目标。如果一个目标是王，对手必须先应将，你通常就有时间吃另一个目标。还要检查对手能否直接吃掉发动双击的子。',
    chapters: [baseChapter('栗子森林', 'knight'), fieldChapter('orchard', '苹果双击园', '从新局面找出同时攻击两个目标的走法', [[12,63],[35,33],[65,61],[84,26]])],
    practice: stations({
      'knight-fork': boardTask('马叉','白方走。用马同时攻击黑王和黑车。',[['b1','white','king'],['d5','white','knight'],['e8','black','king'],['a8','black','rook']],'white','d5–c7','马到 c7 将军，同时攻击 a8 的车。'),
      'avoid-fork': boardTask('避开双击','黑马威胁跳到 c2 叉王车。把 a1 的白车沿底线移到 b1，使它离开攻击目标。',[['e1','white','king'],['a1','white','rook'],['b4','black','knight'],['g8','black','king']],'white','a1–b1','黑马在 c2 能攻击 e1 和 a1，攻击不到 b1。白王若被将军，白方可以专心应将。'),
      'evaluate-fork': choice('兑现双击','马叉住王和车，但对方可以用另一个子安全吃掉这匹马。评估时应怎样处理？',['直接记为赢车','先计算这步应将，再判断能否获利','忽略对方的吃子'],1,'双击能否赢子取决于对手最好的合法应对。'),
      'pawn-fork': boardTask('兵的双击','白方走。推进 e 兵，同时攻击两匹黑马。',[['a1','white','king'],['e4','white','pawn'],['d6','black','knight'],['f6','black','knight'],['h8','black','king']],'white','e4–e5','e5 兵同时攻击 d6 和 f6。'),
      'counterplay': choice('看清反击','你准备用后双击，目标格却被敌兵控制。应该先算什么？',['对方能否吃后并解除威胁','先默认自己赢子','只算对方退王'],0,'能攻击两个目标并不保证攻击子安全。'),
      'royal-fork': boardTask('叉王与后','白方走，用马同时攻击黑王和黑后。',[['b1','white','king'],['e4','white','knight'],['h7','black','king'],['d7','black','queen']],'white','e4–f6','马到 f6 将军，同时攻击 d7 的黑后。'),
      'black-pawn-fork': boardTask('兵叉双马','黑方走，用一个兵同时攻击两匹白马。',[['h8','black','king'],['c5','black','pawn'],['b3','white','knight'],['d3','white','knight'],['a1','white','king']],'black','c5–c4','黑兵到 c4，下一手可以向 b3 或 d3 斜吃。'),
      'first-response': choice('先找反击','你发现一手双击能威胁对方的两辆车。计算时首先应排除什么？',['对方的强制将杀或能吃掉攻击子的应手','自己的兵是否在原位','两辆车是否同价值'],0,'对方有更强的强制着时，可以暂时不理会你的双击。'),
    }),
    exam: {
      'knight-fork': boardTask('马叉','黑方走。找出能同时攻击白王和白车的马步。',[['a8','black','king'],['f5','black','knight'],['g2','white','king'],['c2','white','rook']],'black','f5–e3','e3 的黑马同时攻击 g2 和 c2。'),
      'forcing-check': choice('强制着法','比较两种双击时，哪一种迫使对手立即回应？',['攻击两个有保护的兵','攻击空格和一枚兵','其中一个攻击目标是王'],2,'将军必须立即解除。'),
      'win-material': choice('赢子','你将军同时攻击对方的车。对方移王后，吃车前还应查什么？',['车的保护和对方反击','己方是否已经易位','车是否在白格'],0,'即使第一手赢得节奏，第二手仍需核算交换。'),
      'avoid-fork': choice('防守双击','对手威胁马叉王车，轮到你走。哪个方案直接消除了这个威胁？',['随便推一个边兵','安全移车，让王和车不再同时被叉','只数己方子力'],1,'移开双击的一个目标，可以消除这组战术。'),
      'pawn-fork': boardTask('兵叉','白方走。用兵同时攻击两辆黑车。',[['g1','white','king'],['d4','white','pawn'],['c6','black','rook'],['e6','black','rook'],['h8','black','king']],'white','d4–d5','兵到 d5 后同时攻击 c6 和 e6。'),
      'rook-fork': boardTask('车的双击','白方走。让车既将军又攻击 a 线上的黑象。',[['h2','white','king'],['a2','white','rook'],['h7','black','king'],['a8','black','bishop']],'white','a2–a7','车到 a7 横向将军，同时向上攻击 a8 象。'),
      'safe-fork': choice('双击的落点','一匹马可以叉王后，但在落点会被兵立即合法吃掉。应该怎样评价？',['见到叉就一定赢后','先重新计算吃马后的局面','马将军时不能被兵吃'],1,'对方可以用吃掉将军棋子的方式应将。'),
      'loose-targets': choice('寻找目标','要快速发现双击，优先查看哪两个目标？',['两个安全空格','自己的两个兵','暴露的王与无保护重子'],2,'王和无保护的重子都可能迫使对方应对威胁。'),
      'counter-check': choice('反击解围','对手同时攻击你的两枚轻子。什么情况下反将值得优先计算？',['反将能争取时间，并有后续办法救子或得子','只要将军就一定获胜','只有在开局才行'],0,'强制着法可能改变行棋顺序，但要算到反击结束。'),
      'queen-fork': choice('后的双击','后在一个落点同时攻击远处的王与车。你该验证哪件事？',['车必须与王同色格','通往两个目标的攻击线都畅通','王必须在角落'],1,'后可以同时沿不同方向攻击，但长程线路不能受阻。'),
      'remove-knight': choice('消除威胁','对手准备马叉，你可以安全吃掉那匹马。这样会怎样？',['马仍可在下一手将军','双击会变成串击','这匹马造成的双击威胁消失'],2,'消灭攻击子是防守双击的一种办法。'),
      'intermediate': choice('中间着','双方正在交换，你发现先插入一次将军可能赢车。最先要算什么？',['对方所有合法应将及之后还能否完成原交换','马上省略原交换','只算对方移王这一种'],0,'中间着的价值取决于对手最好的应对。'),
    },
  },
  {
    id: 'canyon', name: '中级', region: '萤灯石桥', emblem: 'bishop', goal: '利用牵制、串击和线路', lesson: '沿长程棋子的攻击线往后看。前面是被保护的王时，可以将军迫使它离线，吃掉后方重子；王在后面时，前面的棋子则受到绝对牵制。',
    chapters: [baseChapter('萤灯石桥', 'bishop'), fieldChapter('harbor', '灯塔港', '在变化的线路上牵制、串击和解围', [[13,60],[34,73],[56,36],[83,48]])],
    practice: stations({
      'absolute-pin': boardTask('绝对牵制','白方走。把车调到黑马所在的纵线，把马牵制在王前。',[['b2','white','king'],['a1','white','rook'],['e7','black','knight'],['e8','black','king']],'white','a1–e1','车沿 e 线对准黑王。e7 马若跳开，王就会暴露在将军中。'),
      'discovered-attack': boardTask('闪击','白车在 a1，黑后在 a8。把挡路的象移到 b4，用它将军并揭开车对后的攻击。',[['h2','white','king'],['a1','white','rook'],['a3','white','bishop'],['d2','black','king'],['a8','black','queen']],'white','a3–b4','在 b4 的象沿 c3 将军，a 线同时打开，a1 的车攻击 a8 的后。'),
      'skewer': choice('串击','你的象将军，对方王的身后还有一辆车。这种排列能产生什么机会？',['王动后沿原斜线吃车','王可以挡住象直到下一回合','象可以直接跳过王吃车'],0,'串击先攻击前方目标，等它让路后再吃后方棋子。'),
      'bishop-pin': boardTask('象的牵制','白方走。把象放到 b5，沿斜线牵制 c6 的黑马。',[['g1','white','king'],['e2','white','bishop'],['c6','black','knight'],['e8','black','king']],'white','e2–b5','b5、c6、d7、e8 在同一斜线上。'),
      'overload': choice('防守过载','一个棋子同时守两个薄弱点。怎样减轻它的负担？',['让它再守一处','不管对方威胁','增加另一名防守子或移走其中一个目标'],2,'分担防守任务能减少对方强迫它二选一的机会。'),
      'pin-knight': boardTask('牵制守门马','黑方走。用象沿对角线把白马牵制在 e1 王前。',[['g8','black','king'],['f8','black','bishop'],['c3','white','knight'],['e1','white','king']],'black','f8–b4','黑象在 b4，沿 c3、d2 对准白王。'),
      'leave-pin': boardTask('国王让线','白车在 e2 被黑车沿 e 线牵制。把白王沿底线向王翼移一格，让车恢复横向活动。',[['e1','white','king'],['e2','white','rook'],['e7','black','rook'],['a8','black','king']],'white','e1–f1','白王离开 e 线后，白车可以横移。仍要另算黑方是否能直接吃车。'),
      'gain-tempo': choice('用将军赢节奏','移动挡路的马，可以揭开车对敌后的攻击。为什么马同时将军往往更有力？',['车会获得额外一步','对方必须先解决将军','马不能被吃'],1,'应将会限制对手救后的选择，但还要算能否兼顾两个目标。'),
    }),
    exam: {
      'bishop-skewer': boardTask('串击','白方走。用象将军，让黑王和身后的黑车落在同一条攻击线上。',[['a1','white','king'],['d2','white','bishop'],['d6','black','king'],['f8','black','rook']],'white','d2–b4','象在 b4 沿 c5、d6、e7 瞄准 f8；黑王在前，车在后。'),
      'absolute-pin': choice('绝对牵制','马挡在己王和敌车之间。马跳开会暴露己王。这步能走吗？',['能，只要可以赢后','不能，会使己王被将军','只有在残局能走'],1,'己方不能主动把王留在将军中。'),
      'discovery': choice('闪击','挪开一枚己方棋子后，身后的象开始攻击敌后。这是什么？',['闪击','升变','逼和'],0,'移开遮挡子揭开了后方的攻击线。'),
      'open-file': choice('开放线','己方双车可以叠在开放线上。判断是否值得时，最重要的是？',['棋盘左边还是右边','本局走了几步','线上是否有可入侵的格子或目标'],2,'控制线路的价值来自能否进入敌阵、攻击弱点。'),
      'pin-file': boardTask('纵线牵制','黑方走，用车把白马牵制在白王前方。',[['g8','black','king'],['a8','black','rook'],['d2','white','knight'],['d1','white','king']],'black','a8–d8','车在 d8 沿 d 线攻击 d2 的马，马后方正是白王。'),
      'unmask-bishop': boardTask('闪击','白马挡在 b2 白象和 h8 黑车之间。找出既能将军、又能揭开白象攻击线的马步。',[['a1','white','king'],['b2','white','bishop'],['d4','white','knight'],['h8','black','rook'],['h6','black','king']],'white','d4–f5','马到 f5 攻击 h6 的黑王，让出 d4 后，白象沿长斜线攻击 h8 的车。'),
      'relative-pin': choice('相对牵制','被牵制的马后面是己后，移马会丢后，但己王安全。移马在规则上合法吗？',['合法，还需判断代价','永远非法','只有将军时合法'],0,'相对牵制的约束是子力损失；合法性由己王安全决定。'),
      'break-pin': choice('解除牵制','你的马被象牵制在王前。哪种计划可能恢复马的活动？',['立刻跳马暴露王','将王安全移出那条斜线','把自己的后也放到线上'],1,'王避开攻击线后，马就不再因暴露王而被限制。'),
      'deflect': choice('引离防守子','对手的车独自防守底线杀点。你将军迫使它离开原位，意图是什么？',['制造孤兵','换成同色象残局','引离守子以利用原来的杀点'],2,'引离通过强制着法让守子放弃关键职责。'),
      'overload': choice('过载','同一辆车必须同时保后和防杀。应该从哪里开始计算？',['强迫它履行一项职责，检验另一处是否失守','立即交换所有兵','假定它能连续走两次'],0,'过载的关键在于一个防守子无法同时完成两项任务。'),
      'file-entry': choice('入侵格','一条开放线上没有兵，但对方守住全部入侵格。应怎样评估叠车？',['叠车一定赢子','还要比较能否争取入口或转攻另一条线','开放线没有意义'],1,'控制线路只是手段，有效入口决定后续价值。'),
      'interpose': choice('线路防守','面对长程子串击，除移动前方棋子外，还应检查什么？',['能否把王留在将军中','只能认输','能否安全吃掉攻击子或用子挡住攻击线'],2,'串击的收益取决于对方是否有其他有效应对。'),
    },
  },
  {
    id: 'valley', name: '高级', region: '守望山谷', emblem: 'rook', goal: '用对王和兵形判断残局', lesson: '王兵残局里，先算双方王到关键格的步数。两王同线相隔一格，轮到对手走时，你取得直接对王。有兵可等着时，仍要计算对方是否能维持王的位置。',
    chapters: [baseChapter('守望山谷', 'rook'), fieldChapter('canyon', '赤岩峡谷', '用距离、行棋权和车的位置处理通路兵', [[15,62],[33,34],[60,73],[84,29]])],
    practice: stations({
      'opposition': boardTask('直接对王','白方走。让白王与黑王在 d 线上形成直接对王。',[['c3','white','king'],['a2','white','pawn'],['d6','black','king'],['h7','black','pawn']],'white','c3–d4','两王在 d4、d6，中间隔着 d5，轮到黑方行动。'),
      'support-passer': boardTask('车在通路兵身后','白方的 a 兵准备推进。把白车调到 a 线，从后方支援它。',[['f2','white','king'],['d1','white','rook'],['a5','white','pawn'],['g7','black','king'],['h6','black','rook']],'white','d1–a1','车在 a1 保护 a5。兵越往前走，车沿 a 线能发挥作用的距离越长。实战还要留意对手的侧面将军。'),
      'race': choice('通路兵','一个兵的前方及相邻纵线前方都没有敌兵。为什么仍要计算才能判断能否升变？',['兵不能在边线升变','敌王或其他棋子仍可能拦住它','通路兵每步只能吃子'],1,'通路兵不会被迎面的敌兵拦截，但对王的位置和行棋权都很敏感。'),
      'lateral-opposition': boardTask('横向对王','白方走。在第四横线上与黑王隔一格形成直接对王。',[['b3','white','king'],['e4','black','king'],['a2','white','pawn'],['h7','black','pawn']],'white','b3–c4','白王到 c4，黑王在 e4，中间隔着 d4。'),
      'activate-king': choice('活跃的王','进入无后且安全的兵残局后，为什么常要把王调向中心？',['让王协助护兵、挡兵和争夺关键格','王在中心可以一次走两格','王能从远处将军'],0,'残局中王是能直接参与攻防的重要棋子。'),
      'block-passer': boardTask('守住升变线','白方走。把车调到黑方 c 兵的正前方，沿 c 线阻挡它推进。',[['g1','white','king'],['b1','white','rook'],['c3','black','pawn'],['g7','black','king']],'white','b1–c1','车在 c1 控制兵的前进线。兵若到 c2，还没有子力保护它。'),
      'take-opposition': boardTask('横向抢对王','黑方走。把黑王移到第五横线上，与 c5 白王中间隔一个格。',[['f6','black','king'],['h6','black','pawn'],['c5','white','king'],['a3','white','pawn']],'black','f6–e5','黑王站上 e5，与 c5 的白王横向对王。'),
      'forcing-tempo': choice('赶兵要算先后','你算出敌王恰好能追上通路兵。若先插入一次将军，接下来怎样判断？',['将军必然多赚一步','忽略吃兵变化','重新计算应将后的王位与升变步数'],2,'应将可能迫使王远离兵，也可能帮王走近兵；要从变化后的局面重算。'),
    }),
    exam: {
      'opposition': boardTask('取得对王','黑方走。让两王在 e 线上相隔一格，轮到白方行动。',[['f6','black','king'],['a7','black','pawn'],['e4','white','king'],['h2','white','pawn']],'black','f6–e6','黑王到 e6，与 e4 的白王直接对王。'),
      'isolated-pawn': choice('兵形','对方有一枚孤兵。什么时候它最容易成为攻击目标？',['能借推进打开攻击线时','双方都还有王时','它被封锁且难以得到其他子的保护时'],2,'固定弱点以后，对手难以用推进摆脱压力。'),
      'simplify': choice('兑换','多一兵时，考虑把车换掉。决定前最应计算什么？',['换车后的王兵残局究竟能否取胜','是否所有多兵残局都是胜势','谁先提议和棋'],0,'一次交换就可能从胜势进入和棋；要算清关键格、步数和行棋权。'),
      'reserve-tempo': choice('保留等着','双方国王僵持时，保留一个安全的兵步有什么价值？',['让对方少走一步','可以把行棋权交给对方而维持王的位置','让王可以连续走两次'],1,'备用兵步可能改变谁被迫先让开。'),
      'rook-support': boardTask('支援通路兵','黑方走。把车调到自己 b4 通路兵的身后，沿 b 线保护它。',[['f7','black','king'],['e8','black','rook'],['b4','black','pawn'],['g2','white','king'],['h3','white','rook']],'black','e8–b8','黑兵向第一横线前进，b8 的车在它身后提供纵向支援。'),
      'king-catch': boardTask('兵的方格','白方走。黑兵正向 a1 前进。让白王沿第三横线进入兵的方格。',[['f3','white','king'],['a5','black','pawn'],['h8','black','king']],'white','f3–e3','方格的四角是 a5、e5、e1、a1。白王到 e3 刚好赶得上。'),
      'outside-passer': choice('远方通路兵','双方都有王翼兵。你在后翼制造远方通路兵，一项常见收益是什么？',['牵走对方国王，让己王入侵另一翼','所有通路兵都能直接升变','可免算兵赛跑'],0,'远方通路兵迫使守王分配时间和位置。'),
      'square-rule': choice('方格法则','用方格法则判断裸王能否赶上一路畅通的兵时，必须先确定什么？',['两王是否同色格','轮谁走，以及该兵能否首步走两格','对方上次比赛成绩'],1,'兵到升变格所需步数和先手权都会改变结果。'),
      'rook-activity': choice('车的活跃性','车残局中，你能用车持续从侧面将军。比较这项资源时应检查什么？',['自己是否先吃掉所有兵','只能从底线将军','侧将距离，以及敌王能否逼近或躲避'],2,'足够的将军距离和畅通线路可以限制敌王。'),
      'blockade': choice('封锁通路兵','对手有一枚受保护的通路兵，直接吃它会丢车。合理的防守候选是什么？',['安全占住其前方格，再调动其他子力','永远不接近它','直接送车换兵'],0,'封锁限制兵的推进，为组织防守争取时间。'),
      'stalemate-end': choice('残局收束','王后对单王，你有许多获胜手段。封住最后一个逃格之前，应特别排除什么？',['兵的双步','无将军造成的逼和','对方可主动放弃回合'],1,'多子方若让对方无棋可走且未被将军，就只能和棋。'),
      'pawn-break': choice('兵的突破','兵残局中牺牲一兵，诱使敌兵偏离原线。应以什么检验突破有效？',['只数交换前的兵','自己第一手是否吃子','算清形成的通路兵与双方升变步数'],2,'弃兵的目的在于制造能及时到达底线的通路兵。'),
    },
  },
  {
    id: 'castle', name: '大师研习', region: '王冠城堡', emblem: 'king', goal: '比较候选着，检验对手的最佳防守', lesson: '先写下对方的威胁、双方的弱点和最需要改善的棋子，再选两个候选着。逐个寻找能推翻自己计划的应对。复盘时记录漏算发生在哪一步，下次遇到相似局面再独立判断。',
    chapters: [baseChapter('王冠城堡', 'king'), fieldChapter('observatory', '星图观测台', '先找最强防守，再检验自己的判断', [[14,70],[38,48],[65,68],[83,28]])],
    practice: stations({
      'calculate': { kind: 'board', topic: '候选着计算', prompt: '白方走。找到一步，使黑方无论怎样应对，白方下一手都能将死。', ...twoMovePuzzles[0],
        accepts: (_, result) => analyzeFirst(result).forced, why: '一辆车封线，另一辆车准备在相邻线上将死。要检查黑王所有合法的逃格。' },
      'plan': choice('制定计划','双方子力相当。你的马困在角落，对手有一个不能再被兵保护的弱格。哪个计划值得先算？',['计算能否把马调到弱格，并查对手反击是否更快','立即弃后，试探对手','只要占到弱格就不必算变化'],0,'位置因素决定值得研究的方向，具体着法仍要经受对手最强应对的检验。'),
      'prophylaxis': choice('预防性思考','你准备攻击王翼，但对手下一手有强制将杀。应该先比较哪组候选着？',['自己的所有吃兵走法','只算原来的进攻','能消除威胁的防守，以及能迫使对手应对的反击'],2,'评估计划时，要同时验证对方的威胁和己方的强制手段。'),
      'evaluate-position': choice('评估终点','计算一串强制交换后局面安静下来，下一步如何评价？',['只看最后一手是否将军','重新比较子力、王安全、兵形和主动权','自动认为先手优胜'],1,'变化终点的局面评价决定候选着是否值得选择。'),
      'find-defense': choice('寻找反例','研究一种声称必胜的变化时，哪项记录对以后最有用？',['只记主变最后一步','记下对手最难处理的偏离及你的具体应对','只写胜负'],1,'把关键防守和应对配对记录，复盘时才有可检查的判断。'),
      'close-escape': { kind:'board', topic:'封锁逃格', side:'white', prompt:'白方走，找出一手，保证黑方无论怎样应对，白方都能在下一手将死。', board: setup([['f5','white','king'],['b4','white','queen'],['g8','black','king'],['g7','black','pawn']]), accepts: (_,result) => analyzeFirst(result).forced, why:'王到 g6，黑王只剩 h8，白后便能从底线将死。' },
      'back-rank': { kind:'board', topic:'占据底线', side:'black', prompt:'黑方走。黑后和黑车怎样配合，才能强制下一手将死？', board: setup([['g8','black','king'],['e8','black','rook'],['b4','black','queen'],['g1','white','king'],['d1','white','rook'],['f2','white','pawn'],['g2','white','pawn'],['h2','white','pawn']]), accepts: (_,result) => analyzeFirst(result).forced, why:'黑后或黑车先到 e1 将军，迫使 d1 白车吃回，再用另一枚重子将死。' },
      'refute-line': choice('排除伪胜线','复盘时你找到一个安静防守，足以化解原本认为必胜的进攻。最值得写进学习笔记的是什么？',['初始引擎分数','这个防守的具体作用，以及哪种候选着还能维持优势','只写自己没有下对'],1,'记录反例和替代方案，才能在不同局面中识别相似的防守资源。'),
    }),
    exam: {
      'forced-mate': { kind: 'board', topic: '强制变化', prompt: '白方走。提交能保证下一手将死的第一着，系统会检查黑方的每一种合法防守。', side: 'white',
        board: setup([['g1','white','king'],['e1','white','rook'],['b5','white','queen'],['g8','black','king'],
          ['d8','black','rook'],['f7','black','pawn'],['g7','black','pawn'],['h7','black','pawn']]),
        accepts: (_, result) => analyzeFirst(result).forced, why: '白后和白车都瞄准 e8。任选其一先到 e8 将军，迫使黑车吃回，另一子再吃车将死。' },
      'refutation': choice('反驳候选着','你分析了弃子的三条获胜变化，但发现对手另有一步可守和。此时能得出什么结论？',['已有三条胜线就能保证赢','尚不能证明弃子强制取胜','守和变化可以忽略'],1,'只要有一个有效防守，原先的强制取胜结论就不成立。'),
      'make-plan': choice('局面计划','局面平稳，暂时没有强制战术。哪种比较能帮助选择计划？',['找可攻击的弱点、最差子的位置和对方意图','只选看起来最凶的一手','总是交换最贵的子'],0,'计划应同时改善己方配置，并考虑对方能怎样阻止。'),
      'review-game': choice('实战复盘','比赛中错过了一步关键防守。哪种复盘更有助于迁移到新局面？',['背下最终引擎分数','只重看赢的棋','保存决策前的局面，写下漏算的候选着，隔日重算'],2,'重建当时的决策过程，才能判断问题出在识别威胁还是计算变化。'),
      'queen-net': { kind:'board', side:'white', topic:'安静着与强制杀', prompt:'白方走。找到能保证下一手将死的第一着。',
        board: setup([['f5','white','king'],['d3','white','queen'],['g8','black','king'],['g7','black','pawn']]),
        accepts: (_, result) => analyzeFirst(result).forced, why:'白王走到 g6，封住 f7、h7，并挡住 g 兵。黑王只能退到 f8 或 h8，白后到 d8 都能将死。' },
      'smother-net': { kind:'board', side:'black', topic:'弃子与封锁', prompt:'黑方走。在白方最强应对下，怎样确保黑方下一手将死？',
        board: setup([['a8','black','king'],['d4','black','queen'],['h3','black','knight'],['h1','white','king'],['f1','white','rook'],['g2','white','pawn'],['h2','white','pawn']]),
        accepts: (_, result) => analyzeFirst(result).forced, why:'后到 g1 将军，h3 马护住后。白车被迫到 g1 吃后，黑马再跳 f2 闷杀。' },
      'quiet-defense': choice('安静防守','你的攻击对所有将军回应都奏效。宣布强制杀之前还缺哪一步？',['检查对手的安静防守、吃子和腾出逃格等所有合法应对','只核对自己的记谱','只看引擎第一条示例'],0,'防守方可以用没有将军的走法破坏进攻。'),
      'transition': choice('转入残局','有两个候选着，一手保留进攻，一手进入多兵车残局。应如何比较？',['总选局面最简单的','分别评估对手最佳应对后的局面和实际取胜条件','总选子力最多的'],1,'需要比较具体终点，包括活跃性、王位与通路兵。'),
      'prophylaxis': choice('预防着','你想在后翼慢慢改善马，对手准备立即从中心突破。最先要算什么？',['把计划固定十步','只数马要走几步','中心突破是否迫使你改计划，以及能否提前处理'],2,'预防性思考先辨认对手最快的有效反击。'),
      'exchange-sac': choice('弃交换质量','用车换轻子后，哪类证据最能支持这笔投资？',['可验证的持续补偿，例如牢固据点、危险通路兵或强制进攻','只要看起来主动','对手上一手走得慢'],0,'要把具体补偿与对方化解它的手段一起计算。'),
      'candidate-order': choice('计算顺序','计算一个候选着时，哪种检查最容易及早淘汰错误计划？',['先写最长的配合变化','先找对手最有力的反击和简化手段','仅考虑最自然的应手'],1,'先找反驳能减少在虚假胜线上花费的时间。'),
      'postmortem': choice('局后诊断','复盘发现自己看见了正确候选着，却在第三步误算回吃。下次针对练什么？',['只背这盘的开局名','重新做所有规则题','在相似局面独立算清交换顺序，再核对变化'],2,'应针对计算链断点训练，而不是把问题误判成没看见候选着。'),
    },
  },
];
