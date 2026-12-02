# 棋境冒险账户与微信客户端

## 已注册的微信小游戏

小游戏 AppID 为 `wx331b9ec52bd1d0e1`。在仓库根目录运行 `npm ci`、`npm run build:game`，在微信开发者工具中导入 **minigame/**。配置文件已指定 `compileType: game`，工具读取 dist 下的 game.js、game.json 和棋子、地图素材。普通小程序的 Taro 工程位于 mini/，拥有独立的项目配置。

小游戏首页可直接进行本机练习和对局。通过「我的账户 → 微信登录」后选择或创建云端学员。游客进度与账号进度分别保存。小游戏、普通小程序和 Web 复用棋规、课程、账户和进度版本协议。小游戏支持成长地图、背包错题与成绩、开局、一二步杀、同屏和人机对局。

本地 API 运行方式见下节。为小游戏配置服务端 `WX_MINI_APP_ID` 和 `WX_MINI_SECRET`；密钥仅存于 API 环境。配置共同的 `WX_PLATFORM_ID` 后，服务端可使用微信返回的 UnionID 跨应用识别账户。未配置共同命名空间时，使用已验证邮箱或配对确认关联。正式网站扫码使用网站应用自己的凭据。

小游戏默认构建地址为 `https://chess.couplelabs.cn/api`，对应的微信 request 合法域名为 `https://chess.couplelabs.cn`。本机调试可以在 minigame/.env.local 设置 CHESS_API_URL，或在构建命令前设置同名环境变量。真机预览使用公网地址并开启域名校验。运行 `npm run test:game` 可重建产物并验证 Canvas 输入与进度流程。

账户 API 由个人腾讯云 Lighthouse 上的 `chess-api.service` 运行，监听 `127.0.0.1:3040`。Caddy 从 `/srv/chess-web/current` 提供 Web 根站点，并将 `/api` 和 `/api/*` 原样转发至该服务。服务文件和站点配置在 `deploy/`，程序目录为 `/opt/chess-api/current`，数据库在 `/var/lib/chess-api/`，服务端私有配置在 `/etc/chess-api/api.env`。

## 运行与联调

Web 使用现有 React/Vite 入口，账户 API 使用 Node.js 和 SQLite。建议用 Node.js 24 或 26。同一 API 实例服务两个前端，SQLite 文件需要持久磁盘。Web 首页的「登录」打开账户中心，本机学员可继续离线使用。云端新学员从空进度开始。

1. 在仓库根目录运行 `npm ci`，复制 `.env.api.example` 为 `.env.api`。一个终端运行 `npm run api`，另一个运行 `npm run dev`，打开 `http://localhost:5173/chess/`。如果改端口，同步设置 `WEB_URL` 和 Vite 的 `CHESS_DEV_API`。
2. 配置 `SMTP_URL` 和 `MAIL_FROM` 后可收取邮箱验证码。本机可连接 Mailpit 等本地 SMTP 收件箱。部署环境使用支持 TLS 的事务邮件服务和已验证的发件地址。
3. 网站应用使用 `WX_WEB_APP_ID`、`WX_WEB_SECRET`、`WX_CALLBACK_URL`，回调路径为 `/api/auth/wechat/web/callback`。小程序使用 `WX_MINI_APP_ID`、`WX_MINI_SECRET`，两个入口配置同一个开放平台命名空间 `WX_PLATFORM_ID`。所有密钥仅放在 API 环境。
4. 运行 `npm ci --prefix mini`、`npm --prefix mini run check` 和 `npm run build:mini`。在微信开发者工具中导入 `mini/`，项目配置填写自己的小程序 AppID。默认 API 为 `https://chess.couplelabs.cn/api`；本地调试可在构建时设置 `CHESS_API_URL=http://127.0.0.1:8787/api`。
5. 对外运行时设置固定随机 `AUTH_SECRET`、HTTPS `WEB_URL`、持久化的 `ACCOUNT_DB` 并备份 SQLite。线上 `WEB_URL=https://chess.couplelabs.cn/`，浏览器使用相对路径 `/api`。限流默认使用直连地址；自管反向代理覆盖 X-Real-IP 时，可将其直连地址填入 `TRUSTED_PROXY_IP`。
6. 回归命令为 `npm test`、`npm run test:api`、`npm run lint`、`npm run build` 与小程序类型检查和构建。API 测试使用临时数据库和测试身份提供方，真实微信授权与邮件投递需要使用上述配置联调。

小程序本期覆盖微信登录、账户关联与合并、网页登录确认、学员管理、地图练习、城堡验收、错题与成绩、开局训练、一步杀与二步杀。Web 保留故事演示动画、AI 和同屏对局。云端共享题库与学习记录；小程序的开局教学使用逐步棋盘提示。

## 产品约定

每个人用自己的产品账户登录。同一账户可以创建多个学员，课程、错题、草稿和成绩归学员所有。首次注册进入学员创建页，已有一个学员时直接续学，多个学员时可切换。新版从空档案开始，无需导入本机历史数据。

## 登录与绑定

| 入口 | 用户操作 | 服务端行为 |
| --- | --- | --- |
| 小程序 | 点「微信登录」，由小程序调用 `wx.login` | 接收临时 code，调用 `code2Session`，验证返回结果并解析微信身份 |
| 桌面 Web | 点「微信登录」，用手机微信扫描网站应用授权二维码 | 创建一次性授权事务，用网站应用 AppID 发起 OAuth。校验回调后服务端换取身份，只给发起登录的浏览器签发会话 |
| Web 邮箱 | 输入邮箱，提交邮件中的一次性验证码 | 验证成功后查找账户。已验证的邮箱可直接登录，新邮箱可选择创建账户或关联已有微信账户 |
| 邮箱账户绑定微信 | 在「我的 → 登录方式」重新验证邮箱，点「绑定微信」并完成微信授权 | 将绑定事务固定到当前账户、会话、用途和有效期。回调成功后写入身份；重复绑定到同一账户返回成功 |
| 小程序首次遇到未知微信 | 选择「关联已有邮箱账户」或「创建新账户」 | 第一条路径用邮箱验证码证明已有账户归属，和本次微信证明一起提交。第二条路径经确认后才创建账户 |

网站应用与小程序分别使用自己的 AppID、回调和密钥，归属同一微信开放平台账号。网站扫码依赖网站应用及微信登录权限审核，回调域名必须匹配。首版 Web 微信登录覆盖桌面扫码。手机 Web 同时提供邮箱和「通过小程序确认」：浏览器创建短期登录请求并显示配对码；用户在已登录的小程序输入配对码，核对网站、设备和操作用途后确认。只有持有原浏览器事务凭证的页面可以消费确认结果并建立会话。配对码限制尝试次数，过期或取消后作废。如后续接入具备网页授权能力的公众号，可为微信内浏览器增加同机授权入口。上线前用实际 AppID、已配置的 HTTPS 域名和 iOS、Android 微信分别联调。

参考 [网站应用微信登录](https://developers.weixin.qq.com/doc/oplatform/Website_App/WeChat_Login/Wechat_Login.html)、[小程序登录](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/login.html)、[UnionID 机制](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/union-id.html)。

## 数据与身份归属

| 实体 | 约束及用途 |
| --- | --- |
| accounts | 服务端生成 account_id，保存状态及创建时间 |
| login_identities | account_id 外键；唯一键 (kind, issuer, subject)。邮箱使用 email、产品命名空间、规范化后的邮箱；微信应用身份使用 wechat_openid、appid、openid；跨端身份使用 wechat_unionid、开放平台账号标识、unionid。只有服务端验证后的身份可以入表 |
| learners | learner_id 主键，account_id 外键，保存显示名。允许不同账户使用相同学员昵称 |
| learning_progress | (learner_id, module, content_id) 唯一，存储版本和进度。题目、课程使用稳定的内容 ID。考试使用独立 attempt_id 保存题单、逐题作答和提交状态 |
| sessions、auth_challenges | 会话记录支持撤销和过期；挑战记录保存用途、发起方、到期时间、验证次数和消费状态 |

身份解析在一个事务中完成。通过微信验证后，同时查该 AppID 的 OpenID 和可用的 UnionID。命中同一账户就补齐已验证的缺失标识。二者均未命中时走首次登录选择。缺少 UnionID 且只有另一端的身份时，让用户通过已绑定邮箱关联；对于纯微信账户，可在已登录端发起短期配对，由两端确认后绑定新端身份。并发首次登录遇唯一键冲突时回读并重新判断归属。

若凭据分别属于账户 A 和 B，绑定操作停在冲突确认页，保留两个账户的数据。提供「合并我的两个账户」，分别重新验证两个账户，展示学员清单和目标账户。两边确认后在事务中重新检查归属，迁移身份及学员，保留 learner_id 和各自进度，撤销旧会话并签发新会话。同名学员继续独立存在。记录合并操作 ID，超时重试可查询结果。

## 接口与会话

- 微信网站端提供 `/auth/wechat/web/start` 和 `/auth/wechat/web/callback`。服务端生成高熵一次性 state，绑定发起浏览器、login/link 用途和允许的回跳路径；绑定操作另外校验原登录会话。小程序通过 `POST /auth/wechat/mini` 提交临时登录凭证。AppSecret、微信令牌和 session_key 仅留服务端。
- 邮箱提供 `POST /auth/email/challenges` 和 `POST /auth/email/verify`。建议验证码有效期 5 分钟、最多尝试 5 次，按邮箱与来源限流并限制重发。验证码使用服务端密钥计算校验摘要，原子消费。发送响应统一，避免暴露邮箱注册状态。
- Web 优先部署到同站的应用与 API 域名，使用 Secure、HttpOnly、SameSite=Lax 会话 Cookie，写操作验证请求来源并提供 CSRF 防护。Web 与 API 均由腾讯云站点 chess.couplelabs.cn 提供。小程序使用短期访问令牌及可轮换、可撤销的刷新令牌。绑定、合并和解绑要求近期认证，最后一种可用登录方式需先替换再移除。
- `GET /me`、`GET /me/learners`、`POST /me/learners` 和学员进度接口均从会话解析账户。进度读写按 account_id 与 learner_id 联合检查归属。写入携带版本及操作 ID，网络重试只提交一次。对草稿并发修改返回冲突。两端都可以把本端待同步的内容另存为学员副本，再载入原学员的云端进度。已提交考试按 attempt_id 去重。退出或换号时按账户隔离并清理本机会话缓存及同步队列。

## 双端界面与项目边界

沿用 Web 的 React/Vite 入口。小程序新增独立 Taro/React 入口。共享 TypeScript 棋规、题库、判题、学习动作、接口类型、颜色与间距等设计值。导航、存储、网络、后台计算和页面渲染由各端实现。现有 App.tsx 的 hash 路由留在 Web；把 Academy 和 StoryLesson 中能脱离页面的学习状态转换抽出来，供两端使用。

| 界面 | Web | 微信小程序 |
| --- | --- | --- |
| 登录 | 桌面展示微信登录与邮箱选项；窄屏可直接输入邮箱和验证码 | 主操作「微信登录」；识别为新身份后展示「关联已有邮箱账户」和「创建新账户」 |
| 我的 | 从首页账户入口查看登录方式、学员和退出 | 独立「我的」页；验证码或邮箱键盘弹出后，输入框与提交按钮仍可见 |
| 登录方式 | 列出已验证邮箱（脱敏）、微信绑定状态和可执行操作 | 相同信息层级，使用原生输入和确认交互；冲突时明确列出可保留的学员 |
| 学习、棋盘与地图 | 键盘焦点可见；地图支持鼠标、触控和方向键 | 棋盘用 8×8 格组件，地图用触摸手势与按需测量。点地面行走、点地标进入、拖动后抑制点击。错题和成绩从背包进入 |

登录和绑定均覆盖等待、取消、授权过期、验证码重发、已绑定与归属冲突。只有服务端确认后才展示「已绑定」。保存学习过程中触发重新登录时，返回原学员与课程并恢复待提交操作。账户切换后仅恢复属于当前账户的操作。

## 首个端到端验收

1. Web 邮箱注册，创建学员并完成一道题。在「我的」绑定微信。
2. 同一微信在小程序登录，直接看到该学员和原成绩。再完成一题，Web 刷新能看到更新。
3. 退出 Web，改用网站微信扫码，仍进入原账户。反向测试小程序首登后绑定邮箱、再从 Web 邮箱登录。
4. 两个已有账户绑定冲突时校验双方证明，确认合并后学员和成绩齐全。取消、过期、并发回调、重复提交和缺少 UnionID 均有独立用例。
5. Web 验收桌面、手机竖横屏和小屏键盘导航；小程序验收 iOS、Android 的安全区、键盘遮挡、地图拖动误触、棋盘可操作尺寸、弹层关闭和弱网重试。
