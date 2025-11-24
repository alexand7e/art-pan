import { getTotvsConfig } from './config/env';
import { TotvsClient } from './services/totvsClient';

interface CliArgs {
  mode: 'product' | 'health' | 'options' | 'auth';
  productCode?: string;
  path?: string;
  dry?: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  const [firstArg, secondArg] = argv;

  if (!firstArg) {
    return { mode: 'product' };
  }

  if (firstArg === '--health') {
    return {
      mode: 'health',
      path: secondArg ?? '/',
    };
  }

  if (firstArg === '--options') {
    return {
      mode: 'options',
      path: secondArg ?? '/',
    };
  }

  if (firstArg === '--auth') {
    return {
      mode: 'auth',
      dry: secondArg === '--dry',
    };
  }

  if (firstArg === 'auth') {
    return {
      mode: 'auth',
      dry: secondArg === 'dry' || secondArg === '--dry',
    };
  }

  return {
    mode: 'product',
    productCode: firstArg,
  };
}

function printUsage(): void {
  console.log('Uso: npm run dev -- <código_produto>');
  console.log('      npm run dev -- --health [/caminho]');
  console.log('      npm run dev -- --options [/caminho]');
}

async function main(): Promise<void> {
  const config = getTotvsConfig();
  const client = new TotvsClient(config);
  const args = parseArgs(process.argv.slice(2));

  if (config.debugAuth) {
    const base = (config.baseUrl && (config.baseUrl.startsWith('http://') || config.baseUrl.startsWith('https://'))) ? config.baseUrl : `${config.protocol}://${config.host}:${config.port}`;
    const preview = (v: string) => `${v.slice(0, 2)}...${v.slice(-2)} (len ${v.length})`;
    console.log('DebugAuth: configuração carregada');
    console.log(' host:', config.host);
    console.log(' port:', config.port);
    console.log(' protocol:', config.protocol);
    console.log(' baseURL:', base);
    console.log(' loginPath:', config.loginPath);
    console.log(' username:', preview(config.username));
    console.log(' useMD5:', config.useMD5 === true);
  }

  if (args.mode === 'product') {
    if (!args.productCode) {
      printUsage();
      throw new Error('Informe o código do produto como primeiro argumento.');
    }

    const snapshot = await client.getProductSnapshot(args.productCode);
    console.log(JSON.stringify(snapshot, null, 2));
    return;
  }

  if (args.mode === 'health') {
    const result = await client.ping(args.path);
    console.log(`Status: ${result.status}`);
    console.log('Resposta:');
    console.log(result.data);
    return;
  }

  if (args.mode === 'options') {
    const result = await client.options(args.path);
    console.log(`Status: ${result.status}`);
    if (result.allow && result.allow.length > 0) {
      console.log('Métodos permitidos:', result.allow.join(', '));
    } else {
      console.log('Nenhum header Allow retornado.');
    }
    return;
  }

  if (args.mode === 'auth') {
    if (args.dry) {
      const scenarios = client.debugAuthScenarios();
      console.log('Base URL:', (config.baseUrl && (config.baseUrl.startsWith('http://') || config.baseUrl.startsWith('https://'))) ? config.baseUrl : `${config.protocol}://${config.host}:${config.port}`);
      console.log('Login Path:', config.loginPath);
      console.log('Cenários de autenticação:');
      scenarios.forEach((s, i) => {
        console.log(`-${i + 1} ${s.method}`);
        if (s.headers) console.log(' headers:', s.headers);
        console.log(' body:', s.body);
      });
      return;
    }
    await client.authenticate();
    console.log('Autenticado com sucesso.');
    return;
  }
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

