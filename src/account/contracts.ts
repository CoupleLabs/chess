export interface Learner {
  id: string;
  name: string;
}
export interface Account {
  id: string;
  emails: string[];
  wechat: boolean;
  learners: Learner[];
}
export interface Methods {
  email: boolean;
  mini: boolean;
  web: boolean;
}
export interface Credentials {
  access: string;
  refresh: string;
}
export interface Finish {
  next: 'choose' | 'merge' | 'done' | 'relogin';
  mergeToken?: string;
  account?: Account;
  accounts?: Account[];
  credentials?: Credentials;
}
export interface ProgressValue {
  version: number;
  value: string;
}
export type Snapshot = Record<string, ProgressValue>;
export type SaveStorage = Pick<Storage, 'getItem' | 'setItem'>;
export interface Write {
  slot: string;
  version: number;
  op: string;
  value: string;
}
export class RequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
