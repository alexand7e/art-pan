import dotenv from 'dotenv';

dotenv.config();

export interface TotvsConfig {
  host: string;
  port: number;
  baseUrl: string;
  username: string;
  password: string;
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
    baseUrl: requireEnv('Url'),
    username: requireEnv('User'),
    password: requireEnv('Pass'),
  };
}

