# Chess Game

网页、微信小游戏和微信小程序共用棋规与课程。云上浮岛首页通过地图、训练与对弈切换。点左上角小马头进入个人中心，点右上角背包查看记录。普通微信小程序登录后提供成长路线、开局训练、一步杀和二步杀。

- [地图](https://chess.couplelabs.cn/#home) · [训练大厅](https://chess.couplelabs.cn/#training) · [对弈大厅](https://chess.couplelabs.cn/#arena)
- 用手指、鼠标或方向键浏览关卡。网页与小游戏的「全部」可回看已通过的精选关卡。
- 网页可以选择人机难度和执色。入门与进阶可逐步查看提示，挑战模式在局内关闭提示。

已注册的微信小游戏使用 `npm run build:game` 构建，在微信开发者工具导入 `minigame/`。账户服务和两种微信客户端的启动方式、环境变量与双端验收流程见[账户与小程序设计](docs/account-and-miniprogram.md)。

## 🎮 Live Demo

[Play Chess Game Online](https://chess.couplelabs.cn/)

[Practice an opening](https://chess.couplelabs.cn/#learn)

## Features

- Human vs AI mode with a side picker and a board oriented toward the player
- Player vs Player mode
- Separate White and Black move records with two-ply engine reviews and suggested alternatives
- Open-access beginner village (6 progressive units, 32 micro-lessons from board setup to castling, en passant & promotion) with move demonstrations, hints, and an illustrated rulebook
- Eleven course levels from 十级 to 大师级, with board exercises, exams and a per-learner mistake book
- Twelve introductory opening courses and a searchable, playable reference of 3,865 named Lichess opening lines across all 500 ECO codes
- 1,500 mate-in-one, mate-in-two and mate-in-three puzzles grouped by the checking piece, plus the original 36 challenges and direct middlegame and endgame practice
- [Chinese curriculum and training guide](docs/learning-map.md)
- Full chess rules implementation
- Responsive design

## Tech Stack

- **Frontend Framework**: React 18+
- **Type System**: TypeScript 5+
- **Build Tool**: Vite 5+
- **State Management**: React Context API + useReducer
- **Styling**: CSS Modules

## Project Structure

```
src/
├── components/     # React UI components
├── context/        # State management (Context API)
├── engine/         # Chess game logic
├── learning/       # Curriculum, training activities and learner progress
├── types/          # TypeScript type definitions
└── styles/         # Global styles and CSS modules
```

## Getting Started

### Install Dependencies

```bash
npm install
```

### Development

```bash
npm run dev
```

### Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

### Testing

```bash
npm run test
```

## Deployment

正式站点为 [chess.couplelabs.cn](https://chess.couplelabs.cn/)。在任意电脑上，具有仓库写权限的协作者均可打开 [Deploy production Web](https://github.com/CoupleLabs/chess/actions/workflows/production-web.yml)，选择 **Run workflow → main → Run workflow**。勾选 `verify_only` 可测试同一条上传链路并保留线上版本。

本站工作流测试并构建选中的 `main` 提交，随后调用固定版本的 [CoupleLabs 共享发布动作](https://github.com/CoupleLabs/deploy-workflows) 将 `dist/` 传给腾讯云 Lighthouse。服务器核对归档摘要和静态入口后原子切换版本。账户 API 与微信客户端各自独立发布。Pages 预览由 **Manual GitHub Pages preview** 单独触发。

本地开发可将仓库克隆到任意目录，运行 `npm ci` 和 `npm run build`。生产发布所需的 SSH 凭据由 GitHub Actions 注入。更换服务器、轮换发布密钥和回退版本见[生产发布维护说明](deploy/README.md)。

## Development

This project follows a spec-driven development approach. See `.kiro/specs/chess-game/` for detailed requirements, design, and implementation tasks.
