import { RequestError, type Credentials } from './contracts';

export interface WechatTransport {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
  remove(key: string): void;
  send(
    path: string,
    header: Record<string, string>,
    body?: object,
  ): Promise<{ statusCode: number; data: unknown }>;
}
export function createWechatClient(transport: WechatTransport) {
  const sessionKey = 'chess.session';
  let generation = 0,
    refreshing: Promise<void> | null = null,
    initializing: Promise<string> | null = null;
  const credentials = () => transport.get(sessionKey) as Credentials | undefined;
  function saveSession(value?: Credentials) {
    generation++;
    if (value) transport.set(sessionKey, value);
    else transport.remove(sessionKey);
  }
  async function device() {
    const cached = transport.get('chess.device');
    if (cached) return String(cached);
    initializing ??= transport
      .send('/auth/device', {})
      .then((r) => {
        const id = (r.data as { device?: string })?.device;
        if (!id) throw new Error('账户服务无法连接。');
        transport.set('chess.device', id);
        return id;
      })
      .finally(() => {
        initializing = null;
      });
    return initializing;
  }
  async function send(path: string, data: object | undefined, before?: Credentials) {
    return transport.send(
      path,
      {
        'content-type': 'application/json',
        'x-chess-client': 'mini',
        'x-chess-device': await device(),
        ...(before ? { Authorization: 'Bearer ' + before.access } : {}),
      },
      data,
    );
  }
  async function logout() {
    const before = credentials();
    // Invalidate in-flight requests and local sign-in before waiting for the network.
    saveSession();
    if (!before) return;
    const response = await send('/auth/logout', { refresh: before.refresh }, before);
    if (response.statusCode >= 400) throw new RequestError(response.statusCode, '未能通知服务器。');
  }
  async function request<T>(path: string, data?: object, retry = true): Promise<T> {
    const before = credentials(),
      started = generation;
    const response = await send(path, data, before);
    const body = response.data as { error?: string; account?: unknown } | null;
    function checkSession() {
      if (started !== generation) throw new RequestError(409, '账户已切换，请重新操作。');
    }
    checkSession();
    if (
      retry &&
      before &&
      (response.statusCode === 401 || (response.statusCode === 200 && path === '/me' && !body?.account))
    ) {
      if (credentials()?.access === before.access) {
        refreshing ??= request<{ credentials: Credentials }>(
          '/auth/refresh',
          { refresh: before.refresh },
          false,
        )
          .then((r) => {
            if (started === generation) transport.set(sessionKey, r.credentials);
          })
          .catch((e) => {
            if (started === generation && e instanceof RequestError && e.status === 401) saveSession();
            throw e;
          })
          .finally(() => {
            refreshing = null;
          });
        await refreshing;
      }
      checkSession();
      return request<T>(path, data, false);
    }
    if (response.statusCode >= 400)
      throw new RequestError(response.statusCode, body?.error || '网络请求失败。');
    return response.data as T;
  }
  return { request, credentials, saveSession, logout };
}
