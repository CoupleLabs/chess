# 007 · Chess for Android

样本排名第 7，GitHub Stars **540**（2026-12-11，美国太平洋时间）。[项目仓库](https://github.com/jcarolus/android-chess) · [返回横向对照](README.md)

这个 Android 项目把杀棋题的起点和作答方式都做成了可选择的环节。

## 玩家怎样学

1. **选择局面**　玩家可做 Lichess 题或二步杀合集，也可用开局浏览器和本地棋局库查找材料。

2. **从终局往回选题**　对以将死结束的完整练习棋谱，程序优先检查能否从将死前三个半回合开始练二步杀。条件不合适时退到最后一手，练一步杀。

3. **用坐标作答**　应用支持 TalkBack。开启文字走子后，在 Lichess 解题等界面可以输入起点和终点，也可使用键盘的听写功能报出两个格子。

## 与棋境冒险的异同

两者都把将死前还需几步当成选题条件。棋境冒险按一步至三步杀及最后将军的棋子组织题库，孩子可以集中练马或象。这个应用还会从一盘完整棋的结尾寻找练习起点，并让报格子成为可用的作答方式。

相关产品可对照[Offline Chess Puzzles](013-offline-chess-puzzles.md)。

## 核查来源

- [GitHub 仓库元数据](https://api.github.com/repos/jcarolus/android-chess)
- [调研版本的项目说明](https://github.com/jcarolus/android-chess/blob/01e127a3929b34b70b2e9913b3eceb6a55e5c1db/README.md)
- [练习起始位置选择](https://github.com/jcarolus/android-chess/blob/01e127a3929b34b70b2e9913b3eceb6a55e5c1db/app/src/main/java/jwtc/android/chess/matecollection/PracticePositionSelector.java)
- [棋境冒险课程与进度规则](../learning-map.md)
