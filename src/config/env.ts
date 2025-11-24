import dotenv from 'dotenv';

dotenv.config();

export interface TotvsConfig {
  host: string;
  port: number;
  baseUrl: string;
  protocol: 'http' | 'https';
  username: string;
  password: string;
  loginPath: string;
  pricePath?: string;
  stockPath?: string;
  availabilityPath?: string;
  useMD5?: boolean;
  debugAuth?: boolean;
  logSensitive?: boolean;
  strictLoginOnly?: boolean;
}

function parsePort(rawPort: string | undefined): number {
  if (!rawPort) {
    throw new Error('Variável de ambiente "Port" não definida.');
  }

  const parsed = Number.parseInt(rawPort, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Valor inválido para "Port": ${rawPort}`);
  }

  return parsed;
}

function requireEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }

  return value;
}

export function getTotvsConfig(): TotvsConfig {
  return {
    host: requireEnv('Host'),
    port: parsePort(process.env.Port),
    baseUrl: process.env.Url || '',
    protocol: (process.env.Protocol === 'https' ? 'https' : 'http'),
    username: requireEnv('User'),
    password: requireEnv('Pass'),
    loginPath: process.env.LoginPath || '/winthor/autenticacao/v1/login',
    pricePath: process.env.PricePath || undefined,
    stockPath: process.env.StockPath || undefined,
    availabilityPath: process.env.AvailabilityPath || undefined,
    useMD5: process.env.UseMD5 === 'true',
    debugAuth: process.env.DebugAuth === 'true',
    logSensitive: process.env.LogSensitive === 'true',
    strictLoginOnly: process.env.StrictLoginOnly === 'true',
  };
}

