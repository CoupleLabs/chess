import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { accountServer } from './http.ts';
import { openStore, token } from './store.ts';
import { providers } from './providers.ts';

const file = process.env.ACCOUNT_DB ?? '.account-data/chess.sqlite';
mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
const webUrl = process.env.WEB_URL ?? 'http://localhost:5173/chess/';
const local = ['localhost', '127.0.0.1'].includes(new URL(webUrl).hostname);
const store = openStore(file);
const server = accountServer({
  store,
  providers: providers(process.env),
  webUrl,
  trustedProxy: process.env.TRUSTED_PROXY_IP,
  secret: process.env.AUTH_SECRET || (local ? token() : ''),
});
const port = Number(process.env.PORT || 8787);
server.listen(port, process.env.BIND_HOST || '127.0.0.1', () =>
  console.log('棋境账户 API 已启动，端口 ' + port),
);
