# 生产 Web 发布维护

日常发布使用[仓库的手动工作流](../README.md#deployment)。以下步骤用于管理员首次接入服务器或更换密钥。API 的环境变量、数据库和服务配置见[账户服务说明](../docs/account-and-miniprogram.md)。

## GitHub 环境

在仓库 Settings → Environments 中创建 `production`，部署分支仅允许 branch `main`。创建专用 Ed25519 密钥对，将私钥存入环境 secret `WEB_DEPLOY_KEY`。环境变量如下。

| 变量 | 内容 |
| --- | --- |
| `WEB_HOST` | 目标 Lighthouse 的 SSH 主机名或 IP，端口 22 |
| `WEB_DEPLOY_USER` | 本站的专用 SSH 发布账号 `chess-web-deploy` |
| `WEB_KNOWN_HOSTS` | 与上方主机匹配的 OpenSSH known_hosts 记录，先通过腾讯云控制台核实服务器主机密钥 |
| `WEB_DEPLOY_PUBLIC_KEY` | 与 secret 配对的单行公钥，供管理员安装或轮换 |

## 服务器接入

通用安装和接收程序由 [CoupleLabs/deploy-workflows](https://github.com/CoupleLabs/deploy-workflows) 维护。管理员从[本站的生产工作流](../.github/workflows/production-web.yml)中读取 `uses` 行末尾的完整提交 ID，将同一版本的共享仓库检出到本地。

1. 在 `chess` 仓库中运行 `gh variable get WEB_DEPLOY_PUBLIC_KEY --env production > publisher.pub`，取出本站公钥。
2. 通过已核实的管理员连接，将共享仓库该版本的 `server/` 目录和 `publisher.pub` 传到服务器上的临时工作目录。在该目录运行 `sudo bash server/install-web-publisher.sh chess publisher.pub`。
3. 在 Actions 勾选 `verify_only` 运行一次。确认服务器成功校验后，即可使用同一入口正式发布。

安装程序要求现有 Web 入口指向有效版本。它保留活动版本，将发布账号限制到本站的接收命令。版本目录位于服务器的 `/srv/chess-web/actions`。

## 回退

在服务器上确认要恢复的版本目录包含正确的 `index.html` 和 `assets/`。将 `RELEASE` 设为该目录的完整路径，使用管理员身份在同一个文件系统内切换。

```sh
(
  set -eu
  base=/srv/chess-web/actions
  test -s "${RELEASE:?}/index.html"
  test -d "$RELEASE/assets"
  tmp=$(mktemp -d "$base/.rollback-XXXXXXXX")
  trap 'rmdir "$tmp"' EXIT
  ln -s "$RELEASE" "$tmp/live"
  mv -Tf "$tmp/live" "$base/live"
)
```
