import axios, { AxiosInstance } from 'axios';
import type { TotvsConfig } from '../config/env';

export interface ProductSnapshot {
  code: string;
  price: number;
  stockQuantity: number;
  availability: string;
  rawPayload: unknown;
}

interface AuthResponse {
  token: string;
  expiresIn: number;
}

export class TotvsClient {
  private readonly http: AxiosInstance;
  private readonly config: TotvsConfig;
  private token: string | null = null;
  private tokenExpiresAt: number | null = null;

  constructor(config: TotvsConfig) {
    this.config = config;
    this.http = axios.create({
      baseURL: this.buildBaseUrl(),
      timeout: 10_000,
    });
  }

  private buildBaseUrl(): string {
    const { baseUrl, host, port } = this.config;

    if (baseUrl.startsWith('http://') || baseUrl.startsWith('https://')) {
      return baseUrl.replace(/\/+$/, '');
    }

    const normalizedBase = baseUrl.replace(/^\/+/, '').replace(/\/+$/, '');
    return `http://${host}:${port}/${normalizedBase}`;
  }

  public async authenticate(): Promise<void> {
    if (this.token && this.tokenExpiresAt && Date.now() < this.tokenExpiresAt) {
      return;
    }

    const response = await this.http.post<AuthResponse>('/api/auth/login', {
      username: this.config.username,
      password: this.config.password,
    });

    this.token = response.data.token;
    this.tokenExpiresAt = Date.now() + response.data.expiresIn * 1000;
    this.http.defaults.headers.common.Authorization = `Bearer ${this.token}`;
  }

  public async getProductSnapshot(productCode: string): Promise<ProductSnapshot> {
    await this.authenticate();

    const [priceRes, stockRes, availabilityRes] = await Promise.all([
      this.http.get(`/api/products/${productCode}/price`),
      this.http.get(`/api/products/${productCode}/stock`),
      this.http.get(`/api/products/${productCode}/availability`),
    ]);

    return {
      code: productCode,
      price: Number(priceRes.data?.price ?? 0),
      stockQuantity: Number(stockRes.data?.quantity ?? 0),
      availability: String(availabilityRes.data?.status ?? 'desconhecida'),
      rawPayload: {
        price: priceRes.data,
        stock: stockRes.data,
        availability: availabilityRes.data,
      },
    };
  }

  public async ping(path: string = '/'): Promise<{ status: number; data: unknown }> {
    await this.authenticate();

    const response = await this.http.get(path);

    return {
      status: response.status,
      data: response.data,
    };
  }

  public async options(path: string = '/'): Promise<{ status: number; allow?: string[] }> {
    await this.authenticate();

    const response = await this.http.options(path);
    const allowHeader = response.headers?.allow as string | undefined;

    return {
      status: response.status,
      allow: allowHeader?.split(',').map((method) => method.trim()),
    };
  }
}

