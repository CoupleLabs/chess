import { RequestError } from './contracts';

const base = '/api';
export async function api<T>(path: string, data?: object): Promise<T> {
  const response = await fetch(base + path, {
    credentials: 'include',
    method: data ? 'POST' : 'GET',
    cache: 'no-store',
    headers: data ? { 'Content-Type': 'application/json', 'X-Chess-Client': 'web' } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const value = await response.json().catch(() => {
    throw new Error('账户服务暂时无法连接。');
  });
  if (!response.ok) throw new RequestError(response.status, value.error || '请求失败，请重试。');
  return value;
}
