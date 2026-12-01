/**
 * Print the .env address lines that follow from the GachaMachine address.
 *   npx tsx scripts/env-from-gacha.ts 0xGachaAddress
 * The machine names its own certificate and vault, so those are read from the
 * chain rather than copied by hand. Needs RPC_URL (or TESTNET_RPC_URL) set.
 */
import 'dotenv/config';
import { parseAbi, getAddress } from 'viem';
import { publicClient } from '../src/chain/elysium';

const arg = process.argv[2];
if (!arg || !/^0x[0-9a-fA-F]{40}$/.test(arg)) { console.error('usage: npx tsx scripts/env-from-gacha.ts 0xGachaAddress'); process.exit(1); }
const gacha = getAddress(arg);
const abi = parseAbi(['function certificate() view returns (address)', 'function vault() view returns (address)']);
const [cert, vault] = await Promise.all([
  publicClient.readContract({ address: gacha, abi, functionName: 'certificate' }),
  publicClient.readContract({ address: gacha, abi, functionName: 'vault' }),
]);
console.log(`GACHA_ADDRESS=${gacha}\nCERT_ADDRESS=${cert}\nVAULT_ADDRESS=${vault}`);
process.exit(0);
