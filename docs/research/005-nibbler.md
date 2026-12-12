# 005 · Nibbler

样本排名第 5，GitHub Stars **769**（2026-12-11，美国太平洋时间）。[项目仓库](https://github.com/rooklift/nibbler) · [返回横向对照](README.md)

棋手常有一个具体疑问。“这里我想用马挡一下，为什么引擎不推荐？”Nibbler 允许棋手点名要算的着法，再从该局面亲自验证。

## 玩家怎样学

1. **找到转折**　导入棋谱或单个局面。自动分析整局时，胜率图帮助棋手找到局势明显变化的位置，棋盘图示引擎的优先选择。

2. **检验自己的候选着法**　启用搜索限制后，棋手可以指定一手或几手让 Leela 集中计算。即使原本的首选列表里没有这手，也能查看后续变化。

3. **实际走一遍**　可以从指定局面挑战 Leela，或观察它自行对弈。棋谱允许多层分支，适合保留不同防守应对。

## 与棋境冒险的异同

棋境冒险逐手比较本手和对方应招，给出推荐着法，尤其会标出漏杀和被杀。Nibbler 允许玩家反过来提出候选着法，再看引擎怎样回应。前者适合迅速指出问题，后者需要玩家自己提出并验证假设。

相关产品可对照[Stockfish for Mac](006-stockfish-mac.md)。

## 核查来源

- [GitHub 仓库元数据](https://api.github.com/repos/rooklift/nibbler)
- [调研版本的项目说明](https://github.com/rooklift/nibbler/blob/772a0235fc3151fc2f78287ab41dd24c31b6051d/README.md)
- [棋境冒险逐手评价](../../src/components/MatchArena.tsx)
