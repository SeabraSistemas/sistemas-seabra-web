/**
 * Senha nova de administrador SÓ para o /olx. O /adm continua com a dele: o /olx passa a usar
 * OLX_ADMIN_PASSWORD_HASH, que tem precedência sobre ADM_PASSWORD_HASH (ver src/lib/olx/contas.ts).
 *
 * Pede a senha duas vezes sem mostrar na tela, gera o hash scrypt e grava na Vercel (Production,
 * sensível). A senha não sai deste terminal: só o hash vai para a Vercel. Vale depois de publicar de novo.
 *
 *   cd ~/Projects/sistemas-seabra-web-olx
 *   node --import ./scripts/testes/alias-hook.mjs --conditions=react-server scripts/olx-senha-admin.ts
 */
import { spawnSync } from 'node:child_process';
import { gerarHash } from '@/lib/adm/password';

const MINIMO = 12;

function perguntarEscondido(rotulo: string): Promise<string> {
  return new Promise((resolve) => {
    const entrada = process.stdin;
    if (!entrada.isTTY) {
      console.error('Rode este comando num terminal (ele precisa ler a senha sem mostrar).');
      process.exit(1);
    }
    process.stdout.write(rotulo);
    entrada.setRawMode(true);
    entrada.resume();
    entrada.setEncoding('utf8');
    let senha = '';
    const tecla = (pedaco: string) => {
      for (const c of pedaco) {
        if (c === '\r' || c === '\n') {
          entrada.setRawMode(false);
          entrada.pause();
          entrada.off('data', tecla);
          process.stdout.write('\n');
          resolve(senha);
          return;
        }
        if (c === '\u0003') {
          process.stdout.write('\nCancelado. Nada foi gravado.\n');
          process.exit(130);
        }
        if (c === '\u007f' || c === '\b') senha = senha.slice(0, -1);
        else senha += c;
      }
    };
    entrada.on('data', tecla);
  });
}

const senha = await perguntarEscondido(`Senha nova do administrador do /olx (${MINIMO} caracteres ou mais): `);
if (senha.length < MINIMO) {
  console.error(`Curta demais: use ${MINIMO} caracteres ou mais. Nada foi gravado.`);
  process.exit(1);
}
if ((await perguntarEscondido('Repita a senha: ')) !== senha) {
  console.error('As duas não conferem. Nada foi gravado.');
  process.exit(1);
}

const hash = await gerarHash(senha);
const r = spawnSync('vercel', ['env', 'add', 'OLX_ADMIN_PASSWORD_HASH', 'production', '--sensitive', '--force'], { input: hash, stdio: ['pipe', 'inherit', 'inherit'] });
if (r.status !== 0) {
  console.error('A Vercel recusou a gravação. Nada mudou no site.');
  process.exit(1);
}
console.log('\nPronto: o hash da senha nova está na Vercel. Avise o Claude para publicar de novo; a senha passa a valer no /olx depois disso.');
