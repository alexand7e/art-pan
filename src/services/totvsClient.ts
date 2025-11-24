import axios, { AxiosInstance } from 'axios';
import { createHash } from 'crypto';
import type { TotvsConfig } from '../config/env';

export interface ProductSnapshot {
  code: string;
  price: number;
  stockQuantity: number;
  availability: string;
  rawPayload: unknown;
}

interface AuthResponseVariants {
  token?: string;
  access_token?: string;
  expiresIn?: number;
  expires_in?: number;
}

export class TotvsClient {
  private readonly http: AxiosInstance;
  private readonly config: TotvsConfig;
  private token: string | null = null;
  private tokenExpiresAt: number | null = null;
  private lastMd5Upper: string | null = null;

  constructor(config: TotvsConfig) {
    this.config = config;
    this.http = axios.create({
      baseURL: this.buildBaseUrl(),
      timeout: 10_000,
    });

    if (this.config.debugAuth) {
      console.log('DebugAuth: cliente inicializado');
      console.log(' baseURL:', this.buildBaseUrl());
    }
  }

  private buildBaseUrl(): string {
    const { baseUrl, host, port, protocol } = this.config;

    if (baseUrl.startsWith('http://') || baseUrl.startsWith('https://')) {
      return baseUrl.replace(/\/+$/, '');
    }

    const normalizedBase = baseUrl.replace(/^\/+/, '').replace(/\/+$/, '');
    const base = normalizedBase ? `/${normalizedBase}` : '';
    return `${protocol}://${host}:${port}${base}`;
  }

  private interpolate(path: string, productCode: string): string {
    return path
      .replace('{code}', productCode)
      .replace('{productCode}', productCode)
      .replace(':code', productCode);
  }

  public async authenticate(): Promise<void> {
    if (this.token && this.tokenExpiresAt && Date.now() < this.tokenExpiresAt) {
      return;
    }

    if (this.config.debugAuth) {
      console.log('DebugAuth: início da autenticação');
      console.log(' loginPath:', this.config.loginPath);
      console.log(' useMD5:', this.config.useMD5 === true);
      console.log(' usernameOriginal:', this.preview(this.config.username));
      console.log(' usernameUsado:', this.preview(this.loginId()));
    }

    if (this.config.strictLoginOnly) {
      if (this.config.debugAuth) console.log('DebugAuth: modo estrito login/senha');
      const body = { login: this.loginId(), senha: this.hashIfNeeded(this.config.password) };
      const res = await this.http.post<AuthResponseVariants>(this.config.loginPath, body).catch((err) => {
        if (this.config.debugAuth) {
          console.log('DebugAuth: erro login/senha', {
            status: err?.response?.status,
            data: err?.response?.data,
          });
        }
        throw err;
      });
      const token = res.data.access_token ?? res.data.token ?? '';
      const expires = res.data.expires_in ?? res.data.expiresIn ?? 3600;
      this.token = token;
      this.tokenExpiresAt = Date.now() + expires * 1000;
      this.http.defaults.headers.common.Authorization = `Bearer ${this.token}`;
      if (this.config.debugAuth) {
        console.log('DebugAuth: token recebido');
        console.log(' expiresIn:', expires);
      }
      return;
    }

    const tryJsonUsernamePassword = async () => {
      if (this.config.debugAuth) {
        console.log('DebugAuth: tentando username/password');
      }
      return this.http.post<AuthResponseVariants>(this.config.loginPath, {
        username: this.loginId(),
        password: this.hashIfNeeded(this.config.password),
      });
    };

    const tryJsonUsuarioSenha = async () => {
      if (this.config.debugAuth) {
        console.log('DebugAuth: tentando usuario/senha');
      }
      return this.http.post<AuthResponseVariants>(this.config.loginPath, {
        usuario: this.loginId(),
        senha: this.hashIfNeeded(this.config.password),
      });
    };

    const tryJsonLoginSenha = async () => {
      if (this.config.debugAuth) {
        console.log('DebugAuth: tentando login/senha');
      }
      return this.http.post<AuthResponseVariants>(this.config.loginPath, {
        login: this.loginId(),
        senha: this.hashIfNeeded(this.config.password),
      });
    };

    const tryFormGrant = async () => {
      if (this.config.debugAuth) {
        console.log('DebugAuth: tentando form grant_type=password');
      }
      const form = new URLSearchParams();
      form.append('grant_type', 'password');
      form.append('username', this.loginId());
      form.append('password', this.hashIfNeeded(this.config.password));
      return this.http.post<AuthResponseVariants>(this.config.loginPath, form.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
    };

    const tryBasicAuth = async () => {
      if (this.config.debugAuth) {
        console.log('DebugAuth: tentando Basic Auth');
      }
      const basic = Buffer.from(`${this.config.username}:${this.config.password}`).toString('base64');
      return this.http.post<AuthResponseVariants>(this.config.loginPath, {}, {
        headers: { Authorization: `Basic ${basic}` },
      });
    };

    let response;
    try {
      response = await tryJsonLoginSenha();
    } catch (e1: any) {
      if (this.config.debugAuth) console.log('DebugAuth: falha login/senha', { status: e1?.response?.status, data: e1?.response?.data });
      try {
        response = await tryJsonUsuarioSenha();
      } catch (e2: any) {
        if (this.config.debugAuth) console.log('DebugAuth: falha usuario/senha', { status: e2?.response?.status, data: e2?.response?.data });
        try {
          response = await tryJsonUsernamePassword();
        } catch (e3: any) {
          if (this.config.debugAuth) console.log('DebugAuth: falha username/password', { status: e3?.response?.status, data: e3?.response?.data });
          try {
            response = await tryFormGrant();
          } catch (e4: any) {
            if (this.config.debugAuth) console.log('DebugAuth: falha form grant', { status: e4?.response?.status, data: e4?.response?.data });
            response = await tryBasicAuth();
          }
        }
      }
    }

    const token = response.data.access_token ?? response.data.token ?? '';
    const expires = response.data.expires_in ?? response.data.expiresIn ?? 3600;
    this.token = token;
    this.tokenExpiresAt = Date.now() + expires * 1000;
    this.http.defaults.headers.common.Authorization = `Bearer ${this.token}`;

    if (this.config.debugAuth) {
      console.log('DebugAuth: token recebido');
      console.log(' expiresIn:', expires);
    }
  }

  private hashIfNeeded(value: string): string {
    if (!this.config.useMD5) return value;
    const md5 = createHash('md5').update(value.toUpperCase()).digest('hex').toUpperCase();
    this.lastMd5Upper = md5;
    if (this.config.debugAuth) {
      console.log('DebugAuth: MD5 convertido');
      console.log(' originalPreview:', this.preview(value));
      console.log(' md5Preview:', this.preview(md5));
      if (this.config.logSensitive) {
        console.log(' md5Full:', md5);
      }
    }
    return md5;
  }

  private preview(v: string): string {
    if (!v) return '';
    if (v.length <= 4) return v;
    return `${v.slice(0, 2)}...${v.slice(-2)} (len ${v.length})`;
  }

  private loginId(): string {
    return this.config.useMD5 ? this.config.username.toUpperCase() : this.config.username;
  }

  public debugAuthScenarios(): { method: 'json' | 'form' | 'basic'; body?: unknown; headers?: Record<string, string> }[] {
    const scenarios: { method: 'json' | 'form' | 'basic'; body?: unknown; headers?: Record<string, string> }[] = [];
    scenarios.push({ method: 'json', body: { username: this.loginId(), password: this.hashIfNeeded(this.config.password) } });
    scenarios.push({ method: 'json', body: { usuario: this.loginId(), senha: this.hashIfNeeded(this.config.password) } });
    scenarios.push({ method: 'json', body: { login: this.loginId(), senha: this.hashIfNeeded(this.config.password) } });
    const form = new URLSearchParams();
    form.append('grant_type', 'password');
    form.append('username', this.loginId());
    form.append('password', this.hashIfNeeded(this.config.password));
    scenarios.push({ method: 'form', body: form.toString(), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
    const basic = Buffer.from(`${this.config.username}:${this.config.password}`).toString('base64');
    scenarios.push({ method: 'basic', body: {}, headers: { Authorization: `Basic ${basic}` } });
    return scenarios;
  }

  public async getProductSnapshot(productCode: string): Promise<ProductSnapshot> {
    await this.authenticate();

    const pricePath = this.config.pricePath ? this.interpolate(this.config.pricePath, productCode) : null;
    const stockPath = this.config.stockPath ? this.interpolate(this.config.stockPath, productCode) : `/winthor/estoque/v1/produtos`;
    const availabilityPath = this.config.availabilityPath ? this.interpolate(this.config.availabilityPath, productCode) : null;

    const requests: Promise<any>[] = [];
    const keys: string[] = [];

    if (pricePath) {
      requests.push(this.http.get(pricePath));
      keys.push('price');
    } else {
      requests.push(Promise.resolve({ data: {} }));
      keys.push('price');
    }

    if (stockPath) {
      const pathWithQuery = stockPath.includes('?') ? `${stockPath}&codigoproduto=${encodeURIComponent(productCode)}` : `${stockPath}?codigoproduto=${encodeURIComponent(productCode)}`;
      requests.push(this.http.get(pathWithQuery));
      keys.push('stock');
    } else {
      requests.push(Promise.resolve({ data: {} }));
      keys.push('stock');
    }

    if (availabilityPath) {
      requests.push(this.http.get(availabilityPath));
      keys.push('availability');
    } else {
      requests.push(Promise.resolve({ data: {} }));
      keys.push('availability');
    }

    const responses = await Promise.all(requests);
    const byKey: Record<string, any> = {};
    responses.forEach((res, idx) => {
      byKey[keys[idx]] = res.data;
    });

    const priceValue = Number(byKey.price?.price ?? byKey.price?.valor ?? 0);
    const stockValue = Array.isArray(byKey.stock) ? Number(byKey.stock[0]?.saldo ?? byKey.stock[0]?.quantity ?? 0) : Number(byKey.stock?.saldo ?? byKey.stock?.quantity ?? 0);
    const availabilityValue = String(byKey.availability?.status ?? byKey.availability?.disponibilidade ?? 'desconhecida');

    return {
      code: productCode,
      price: Number.isFinite(priceValue) ? priceValue : 0,
      stockQuantity: Number.isFinite(stockValue) ? stockValue : 0,
      availability: availabilityValue,
      rawPayload: byKey,
    };
  }

  public async ping(path: string = '/'): Promise<{ status: number; data: unknown }> {
    const response = await this.http.get(path);

    return {
      status: response.status,
      data: response.data,
    };
  }

  public async options(path: string = '/'): Promise<{ status: number; allow?: string[] }> {
    const response = await this.http.options(path);
    const allowHeader = response.headers?.allow as string | undefined;

    return {
      status: response.status,
      allow: allowHeader?.split(',').map((method) => method.trim()),
    };
  }
}

