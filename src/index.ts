import { getTotvsConfig } from './config/env';
import { TotvsClient } from './services/totvsClient';

interface CliArgs {
  mode: 'product' | 'health' | 'options';
  productCode?: string;
  path?: string;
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
}

main()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

