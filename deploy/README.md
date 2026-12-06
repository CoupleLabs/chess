# 生产 Web 发布维护

日常发布使用[仓库的手动工作流](../README.md#deployment)。以下步骤用于管理员首次接入服务器或更换密钥。API 的环境变量、数据库和服务配置见[账户服务说明](../docs/account-and-miniprogram.md)。

## GitHub 环境

在仓库 Settings → Environments 中创建 `production`，部署分支仅允许 branch `main`。创建专用 Ed25519 密钥对，将私钥存入环境 secret `WEB_DEPLOY_KEY`。环境变量如下。

| 变量 | 内容 |
| --- | --- |
| `WEB_HOST` | 目标 Lighthouse 的 SSH 主机名或 IP，端口 22 |
| `WEB_KNOWN_HOSTS` | 与上方主机匹配的 OpenSSH known_hosts 记录，先通过腾讯云控制台核实服务器主机密钥 |
| `WEB_DEPLOY_PUBLIC_KEY` | 与 secret 配对的单行公钥，供管理员安装或轮换 |

## 服务器接入

在已核实的服务器上准备本仓库的 `deploy/` 文件和发布公钥。可在有 GitHub 权限的电脑从仓库根目录运行以下命令，使用管理员已有、已验证的 SSH 连接传输。将 `CHESS_ADMIN_HOST` 设为该连接的目标。

```sh
(
  set -eu
  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  gh variable get WEB_DEPLOY_PUBLIC_KEY --env production > "$work/publisher.pub"
  cp deploy/install-web-publisher.sh deploy/receive-web.py "$work/"
  tar -C "$work" -czf - . | ssh -o StrictHostKeyChecking=yes "$CHESS_ADMIN_HOST" \
    'set -eu; work=$(mktemp -d); trap '\''rm -rf "$work"'\'' EXIT; tar -xzf - -C "$work"; sudo -n bash "$work/install-web-publisher.sh" "$work/publisher.pub"'
)
```

安装程序要求现有 Web 入口是指向有效版本的符号链接。它保留现有页面，创建无 sudo 权限的发布用户，并把专用 SSH 公钥限制到 `receive-web.py`。版本存放在服务器的 `/srv/chess-web/actions`。安装完成后，在 Actions 勾选 `verify_only` 运行一次，成功后即可正常发布。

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
