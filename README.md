# Chess Game

A web-based chess application built with React, TypeScript, and Vite.

已注册的微信小游戏使用 `npm run build:game` 构建，在微信开发者工具导入 `minigame/`。账户服务和两种微信客户端的启动方式、环境变量与双端验收流程见[账户与小程序设计](docs/account-and-miniprogram.md)。

## 🎮 Live Demo

[Play Chess Game Online](https://chess.couplelabs.cn/)

[Practice an opening](https://chess.couplelabs.cn/#learn)

## Features

- Human vs AI mode with a side picker and a board oriented toward the player
- Player vs Player mode
- Separate White and Black move records with two-ply engine reviews and suggested alternatives
- Guided Italian Game and Ruy Lopez lessons with move animations, original chess stories, and a memory challenge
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
├── learning/       # Opening lessons and locally saved progress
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

The production Web app is served from the root of `https://chess.couplelabs.cn/` on Tencent Cloud Lighthouse. The browser calls `/api` on that same origin. Build with `npm run build` and publish only the files in `dist/` to the Web release directory. Caddy serves the active release from `/srv/chess-web/current` and forwards API requests to the loopback account service. The GitHub Pages workflow is a manually triggered static preview.

## Development

This project follows a spec-driven development approach. See `.kiro/specs/chess-game/` for detailed requirements, design, and implementation tasks.
