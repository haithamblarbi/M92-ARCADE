// تشغيل بأمر واحد:  node start.mjs
// أول مرة يسألك عن التوكن ومفتاح الصور ويحفظهم في .env ، وبعدها يشتغل على طول.
// لتغييرهم:  node start.mjs --reset
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));

const fail = message => { console.error(`\n✗ ${message}`); process.exit(1); };
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 12)) fail(`Node.js ${process.versions.node} is old. Install 22.12 or newer (24 recommended): https://nodejs.org`);

// قراءة .env الحالي
const env = {};
if (existsSync('.env')) for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const found = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
  if (found) env[found[1]] = found[2].replace(/^["']|["']$/g, '');
}

// الإدخال مخفي: ما يظهر اللي تلصقه على الشاشة
let muted = false;
const output = new Writable({ write(chunk, _, done) { if (!muted) process.stdout.write(chunk); done(); } });
const rl = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
const lines = rl[Symbol.asyncIterator]();
rl.on('SIGINT', () => process.exit(130));
async function ask(question) {
  process.stdout.write(question);
  muted = true;
  const { value = '' } = await lines.next();
  muted = false;
  process.stdout.write(value ? '✓\n' : '-\n');
  return value.trim().replace(/^["']|["']$/g, '');
}
const clean = value => /^[\w.\-]*$/.test(value);

const reset = process.argv.includes('--reset');
let changed = false;
if (reset || !env.DISCORD_TOKEN) {
  console.log('(الصق ثم اضغط Enter. النص مخفي)');
  const token = (await ask('Discord bot token: ')) || env.DISCORD_TOKEN || '';
  if (!token) fail('No token entered.');
  if (!clean(token)) fail('The token has spaces or strange characters. Copy it again from the Developer Portal.');
  env.DISCORD_TOKEN = token;
  changed = true;
}
if (reset || env.SERPER_API_KEY === undefined) {
  const key = (await ask('Serper API key (اختياري، Enter للتخطي): ')) || env.SERPER_API_KEY || '';
  if (!clean(key)) fail('The API key has spaces or strange characters.');
  env.SERPER_API_KEY = key;
  changed = true;
}
rl.close();

// فحص التوكن قبل الحفظ. لو ما فيه اتصال نكمل ويطلع الخطأ من البوت نفسه
const check = await fetch('https://discord.com/api/v10/users/@me', {
  headers: { Authorization: `Bot ${env.DISCORD_TOKEN}` }, signal: AbortSignal.timeout(8000),
}).catch(() => null);
if (check?.status === 401) fail('Discord rejected the token. Run:  node start.mjs --reset');

if (changed) {
  writeFileSync('.env', `${Object.entries(env).map(([k, v]) => `${k}=${v}`).join('\n')}\n`, { mode: 0o600 });
  try { chmodSync('.env', 0o600); } catch {}
  console.log('✓ saved to .env');
}

if (!['discord.js', '@napi-rs/canvas', 'flag-icons', 'world-atlas', 'topojson-client', '@fontsource/cairo']
  .every(name => existsSync(`node_modules/${name}/package.json`))) {
  console.log('Installing packages...');
  if (spawnSync('npm install', { stdio: 'inherit', shell: true }).status !== 0) fail('npm install failed.');
}

const bot = spawn(process.execPath, ['--env-file=.env', 'src/index.js'], { stdio: 'inherit', env: { ...process.env, ...env } });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => bot.kill(signal));
bot.on('exit', code => process.exit(code ?? 0));
