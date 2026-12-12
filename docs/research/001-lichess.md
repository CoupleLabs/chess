# 001 · Lichess

样本排名第 1，GitHub Stars **19,113**（2026-12-11，美国太平洋时间）。[项目仓库](https://github.com/lichess-org/lila) · [返回横向对照](README.md)

同一平台同时服务第一次认子的玩家和已经开始打比赛的棋手。与棋境冒险最值得对照的是 Learn 里的单项关卡，以及学会走子后可以接上的实战。

## 玩家怎样学

1. **从一枚棋子开始**　Learn 把车、象、后、王、马、兵各自做成一组可操作的小关。后续再单列将军、应将、逼和、易位、吃过路兵和双击。孩子可以先在简化局面里验证一条规则。

2. **同一关还能怎样走**　部分关卡让玩家用棋子收集目标。计分同时考虑收集、吃子或完成指定动作，以及用了多少步。走通后再少走几步，同一关就有了第二个练习目标。

3. **从规定局面走进实战**　基础关之外，玩家可进入战术训练或真人对局，再用电脑分析回看棋谱。Study 提供共享分析棋盘，可以围绕同一局面讨论变化。

## 与棋境冒险的异同

双方都将规则拆成棋盘上的短任务，也都把训练与对局放在同一产品里。Lichess 的关内得分能反映解法效率。棋境冒险的城堡验收从本级题库抽题，决定能否进入下一区域，掌握星还会随历次验收答案变化。前者回答“这关走得怎样”，后者回答“这个知识点能否再次做对”。

相关产品可对照[PyChess](004-pychess.md)。

## 核查来源

- [GitHub 仓库元数据](https://api.github.com/repos/lichess-org/lila)
- [调研版本的项目说明](https://github.com/lichess-org/lila/blob/adeb31ed265a0dc7a3aa9aa3dc87f52f52376510/README.md)
- [Learn 关卡定义](https://github.com/lichess-org/lila/tree/adeb31ed265a0dc7a3aa9aa3dc87f52f52376510/ui/learn/src/stage)
- [关卡计分](https://github.com/lichess-org/lila/blob/adeb31ed265a0dc7a3aa9aa3dc87f52f52376510/ui/learn/src/score.ts)
- [棋境冒险课程与进度规则](../learning-map.md)
