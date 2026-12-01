#!/usr/bin/env node
/* Point the site at a deployed machine.

     node tools/connect.mjs 0xGachaMachineAddress [--api https://api.example] [--rpc https://…] [--testnet] [--no-check]

   Checks the address against the chain (right network, a contract is there,
   the machine is configured and open, the odds sum to a million), prints what
   it found, and writes it into web/config.js. Then commit and push: the site
   redeploys itself. Open /status.html afterwards for the full checklist.     */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), flag = (n) => args.includes(n), val = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const addr = args.find((a) => /^0x[0-9a-fA-F]{40}$/.test(a));
if (!addr) { console.error('usage: node tools/connect.mjs 0xGachaMachineAddress [--api URL] [--rpc URL] [--testnet] [--no-check]'); process.exit(1); }
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'config.js');
let cfg = fs.readFileSync(file, 'utf8');
const get = (k) => (cfg.match(new RegExp(`\\b${k}:\\s*'([^']*)'`)) || [])[1];
const set = (k, v) => { const re = new RegExp(`(\\b${k}:\\s*)'[^']*'`); if (!re.test(cfg)) throw new Error(`config.js has no ${k}`); cfg = cfg.replace(re, `$1'${v}'`); };
const chainId = flag('--testnet') ? 99801 : Number((cfg.match(/chainId:\s*(\d+)/) || [])[1]);
const rpc = val('--rpc') || (flag('--testnet') ? 'https://testnet-rpc.elysium.kinetiq.xyz' : get('rpcUrl'));
const machineId = Number((cfg.match(/machineId:\s*(\d+)/) || [])[1] || 1), id = machineId.toString(16).padStart(64, '0');
const call = async (method, params) => { const r = await fetch(rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result; };
const ethCall = (to, data) => call('eth_call', [{ to, data }, 'latest']);
const word = (h, i) => BigInt('0x' + h.slice(2).slice(i * 64, i * 64 + 64).padStart(64, '0'));

if (!flag('--no-check')) {
  const problems = [];
  try {
    const got = parseInt(await call('eth_chainId', []), 16);
    if (got !== chainId) throw new Error(`${rpc} is chain ${got}, expected ${chainId}`);
    if ((await call('eth_getCode', [addr, 'latest'])).length <= 2) throw new Error(`there is no contract at ${addr} on chain ${chainId}`);
    const m = await ethCall(addr, '0x65a08916' + id), price = word(m, 0), open = word(m, 1) === 1n;
    if (price === 0n) throw new Error(`machine ${machineId} is not configured on this contract (is this the GachaMachine address?)`);
    const o = await ethCall(addr, '0xad51dd1d' + id), b = await ethCall(addr, '0x44a408c7' + id); let sum = 0n; for (let i = 0; i < 5; i++) sum += word(o, i);
    if (sum !== 1000000n) problems.push(`odds sum to ${sum}, not 1,000,000`);
    if (!open) problems.push('the machine is paused: the site will show "Closed" until setActive(1, true)');
    if (word(await ethCall(addr, '0x9d36b431'), 0) === 0n) problems.push('no seed chain is committed: draws cannot settle yet');
    const cert = '0x' + (await ethCall(addr, '0x2dbf7b98')).slice(26), names = ['Mortal', 'Hero', 'Olympian'];
    console.log(`\n  chain ${chainId} · machine ${machineId} at ${addr}\n  box ${Number(price) / 1e18} HYPE · ${open ? 'open' : 'PAUSED'}\n  certificate ${cert}`);
    for (let i = 0; i < 3; i++) {
      const depth = word(await ethCall(addr, '0x25f256e4' + id + (i + 1).toString(16).padStart(64, '0')), 0);
      if (depth === 0n) problems.push(`${names[i]} has no stock: a draw landing there cannot settle`);
      console.log(`  ${names[i].padEnd(9)} ${String(word(o, i + 1)).padStart(7)} ppm · mark ${Number(word(b, i + 1)) / 1e18} HYPE · stock ${Number(depth) / 1e18} HYPE`);
    }
  } catch (e) { console.error(`\n  Not connected: ${e.message}\n  Nothing was changed. Use --no-check to write the address anyway.\n`); process.exit(1); }
  if (problems.length) console.log('\n  Connected, but:\n' + problems.map((p) => '   - ' + p).join('\n'));
}
set('GACHA', addr);
if (flag('--testnet')) { cfg = cfg.replace(/chainId:\s*\d+/, 'chainId: 99801'); set('chainName', 'Elysium Testnet'); set('rpcUrl', rpc); }
else if (val('--rpc')) set('rpcUrl', rpc);
if (val('--api')) set('api', val('--api').replace(/\/$/, ''));
fs.writeFileSync(file, cfg);
console.log(`\n  web/config.js updated. Commit and push to deploy, then open /status.html.\n`);
