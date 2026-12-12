# 棋境冒险 · GitHub 国际象棋学习产品调研

从调研进入产品规划，可查看[棋境冒险功能优化与新增优先级](../plans/roadmap.md)，其中列出建议顺序、首版范围和验收方式。

本次收录 **18 款至少有 100 Stars 的产品**，按 2026-12-11 美国太平洋时间 23:14 核对的 GitHub Stars 降序排列。点击产品名查看学习流程、与棋境冒险的异同及对应版本的来源。

## 样本前十名

| 排名与产品 | Stars | 主要用途 | 玩家怎样练 | 如何反馈或继续练习 |
| --- | ---: | --- | --- | --- |
| [001 · Lichess](001-lichess.md) | 19,113 | 启蒙与实战 | 从单个棋子的收集任务开始，再练应将、易位、双击 | 按目标与步数分档，之后可进战术训练、真人对局或共享分析 |
| [002 · En Croissant](002-en-croissant.md) | 2,112 | 开局备赛 | 从个人棋谱检索相似局面，多引擎比较候选着法 | 把选定变化编入个人开局库，按间隔回忆 |
| [003 · chess-tui](003-chess-tui.md) | 1,241 | 对局与解题 | 在终端进入 Lichess 计分题，直接走子作答 | 逐着反馈对错，每题后更新解题等级分 |
| [004 · PyChess](004-pychess.md) | 824 | 桌面综合学习 | 从课程、习题、残局或讲座进入，也可对弈时请求提示 | 分组看完成进度，在人机对局中用箭头核对想法 |
| [005 · Nibbler](005-nibbler.md) | 769 | 局面推演 | 从棋谱定位转折，指定引擎只计算自己想试的候选着法 | 对照胜率与变化，从原局面继续和引擎下 |
| [006 · Stockfish for Mac](006-stockfish-mac.md) | 547 | 桌面复盘 | 打开多局棋谱或粘贴局面，比较多条候选路线 | 用箭头看首选，撤销或重做来验证变化 |
| [007 · Chess for Android](007-android-chess.md) | 540 | 移动端杀棋 | 练 Lichess 题或从将死棋谱倒推一步、二步杀 | 用语音或文字报起止格，也可用读屏辅助作答 |
| [008 · OpeningTree](008-openingtree.md) | 481 | 开局统计 | 过滤一批实战棋谱，在棋盘上沿分支浏览 | 比较不同续着的样本表现与胜率 |
| [009 · DroidFish](009-droidfish.md) | 458 | 移动端复盘 | 在同一盘棋中切换对局、编辑回放与引擎分析 | 保留不同变化和注释，回到原对局模式 |
| [010 · Chesskit](010-chesskit.md) | 452 | 网页复盘与陪练 | 载入线上对局，看局势曲线和逐着分类 | 在分析棋盘画箭头、试走，也可选择对手强度另开一局 |

## 其他入选产品

| 排名与产品 | Stars | 主要用途 | 玩家怎样练 | 如何反馈或继续练习 |
| --- | ---: | --- | --- | --- |
| [011 · Listudy](011-listudy.md) | 411 | 专项复习 | 回忆开局、盲算战术、与引擎走残局 | 开局间隔复习，残局靠实际应招检验 |
| [012 · WintrChess](012-wintrchess.md) | 281 | 整局报告 | 对棋局着法分类，查看双方准确率 | 结合局势曲线和各类着法次数复盘 |
| [013 · Offline Chess Puzzles](013-offline-chess-puzzles.md) | 233 | 离线选题 | 按难度、战术主题和开局筛题，翻转棋盘练防守 | 提示该动哪枚棋子，收藏难题或导出练习卷 |
| [014 · Pawn Appétit](014-pawn-appetit.md) | 204 | 训练统计与备赛 | 检索局面、分析对局、复习个人开局库 | 看练习完成比例和训练时长 |
| [015 · CheckPause](015-checkpause.md) | 188 | 互动课与错题 | 听讲解后实走，答错可看提示箭头再试 | 按主题看表现，登录同步错题，复盘时可追问原因 |
| [016 · Blitz Tactics](016-blitz-tactics.md) | 181 | 战术闯关 | 按限时、每日或重复模式连做战术题 | 重复模式要求快速准确地做完整组才能解锁 |
| [017 · Chess Endgame Training](017-chess-endgame-training.md) | 158 | 残局实战 | 选求胜或求和局面，对抗残局库或 Stockfish | 记录每个局面的个人成绩，回到任一步试别的防守 |
| [018 · Chessli2](018-chessli2.md) | 117 | 个人错题复习 | 读取 Lichess 对局和做过的题，找出本人错着 | 导出到 Anki 棋盘卡片，交由 Anki 安排复习 |

## 哪些产品和棋境冒险最接近

如果要对照孩子从认子到独立走棋的全过程，优先读 **Lichess、PyChess 和 CheckPause**。三者分别展示了怎样设计一关、怎样组织多组学习材料、怎样把讲解与纠错接起来。棋境冒险的特点是把这些过程放进同一条分级地图，家长能从背包追溯到某次验收的原题。[本地课程与学习记录](../learning-map.md)

| 教学环节 | 棋境冒险 | 同一环节的其他做法 | 最能区分两者的问题 |
| --- | --- | --- | --- |
| 零基础入门 | 六个单元、32 个微课，棋盘示范后实走 | [Lichess](001-lichess.md) 按解法步数给奖励，[CheckPause](015-checkpause.md) 每讲一步就让玩家走一步 | 同一关答对以后，还能否尝试更省步数的路线？ |
| 闯关与验收 | 地区内自选练习，城堡抽四题，至少 75 分且棋盘题正确才晋级 | [PyChess](004-pychess.md) 显示各组进度，[Blitz Tactics](016-blitz-tactics.md) 要求快速准确完成整组 | 通关代表练完、通过独立测验，还是已经熟练到能限时完成？ |
| 开局学习 | 按中文家族、ECO 编号或棋谱选线，可分执白、执黑练习 | [OpeningTree](008-openingtree.md) 用实战分支和胜率选线，[En Croissant](002-en-croissant.md) 和 [Listudy](011-listudy.md) 支持间隔复习 | 下次练什么由课程目录、实际遇到的应手，还是个人复习安排决定？ |
| 战术选题 | 按一步至三步杀和最后将军的棋子选题 | [Chess for Android](007-android-chess.md) 从将死棋谱倒推起点，[Offline Chess Puzzles](013-offline-chess-puzzles.md) 按主题和难度组题 | 同样是二步杀，想反复练一枚棋子，还是识别某类威胁？ |
| 残局验证 | 专项与所在级别共用完成和错题记录 | [Chess Endgame Training](017-chess-endgame-training.md) 可以改走另一种防守，[Listudy](011-listudy.md) 让引擎陪练 | 对手换一种走法后，学员还能赢下来或守住和棋吗？ |
| 错题复习 | 背包回到原题，正式交卷才更新掌握星 | [CheckPause](015-checkpause.md) 按主题汇总表现，[Chessli2](018-chessli2.md) 从本人的棋局提取失误并交给 Anki 复习 | 复习的起点是课程答错、某类题薄弱，还是自己实战中漏算的一手？ |

## 沿着一次失误看复盘深度

假设孩子刚走了一步棋，让对手有机会将死。不同产品能帮助他回答不同的问题。

1. **我漏看了什么？** 棋境冒险在棋手卡片上标出“对手可将死”，展示推荐走法和对方应招。CheckPause 还能结合引擎数据，回答棋手针对某一步的追问。[本地评价实现](../../src/components/MatchArena.tsx) · [CheckPause](015-checkpause.md)
2. **这一步对整盘棋影响多大？** Chesskit 在局势曲线上展示变化，支持在棋盘上画出原先的计划。WintrChess 将曲线、双方准确率和各类着法次数放进同一份报告。[Chesskit](010-chesskit.md) · [WintrChess](012-wintrchess.md)
3. **换我想到的另一招能守住吗？** Nibbler 可以限定引擎只看指定着法，再从该位置续下。Stockfish for Mac 能并排计算多条变化，DroidFish 让玩家在手机上切换对弈和分析模式。[Nibbler](005-nibbler.md) · [Stockfish for Mac](006-stockfish-mac.md) · [DroidFish](009-droidfish.md)
4. **过几天还能认出这个威胁吗？** Chessli2 可以把本人实战中的失误导入 Anki 重练。棋境冒险的掌握星依据同一题在历次已提交验收中的连续答对情况计算，原题订正和再次通过验收各有记录。[Chessli2](018-chessli2.md) · [本地验收规则](../../src/learning/assessment.ts)

## 怎样读这些数字

- **选样范围**　使用 GitHub 仓库搜索及 README 关键词补查，覆盖 `chess`、`topic:chess`、`lichess`、`chess training`、`chess puzzle`、`chess opening`、`chess analysis`、`chess gui` 等。首轮合并去重得到 181 个候选仓库。选取有公开证据说明玩家如何上课、解题、练开局、走残局或复盘的代表性产品。仅提供匹配对局、底层引擎、组件、数据或模型训练的仓库均未入选。排名仅覆盖以上样本。
- **计数单位**　用 GitHub GraphQL 的 `stargazerCount` 读取产品主仓库计数。每篇提供对应仓库和 REST 元数据链接，可查最新的 `stargazers_count`。同一产品的多端与旧版不累加，已归档或作者明确弃用的版本不参评。Lichess 计 Web 主仓库，Stockfish for Mac 计桌面应用仓库，WintrChess 计重写后的现行仓库。[旧版停止维护说明](https://github.com/WintrCat/freechess#readme)
- **证据范围**　逐篇链接到调研时的固定提交，依据项目说明和部分功能源码分析，未逐一安装实测。Stars 表示仓库关注度，与教学适配度分开看。举例来说，chess-tui 的分数是 Lichess 解题等级分，Pawn Appétit 的进度显示练习完成比例和时长，两者都不能直接换算成棋境冒险的验收分。[chess-tui](003-chess-tui.md) · [Pawn Appétit](014-pawn-appetit.md)
- **本地基准**　以本仓库 `26e5730` 的 Web 成长路线、专项训练和对局评价作比较。微信小游戏分级训练营另有晋级条件。[项目说明](../../README.md) · [双端课程规则](../learning-map.md)
