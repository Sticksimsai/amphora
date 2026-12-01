/* Amphora chain access: wallet discovery, the handful of contract calls the
   site makes, and a simulated chain for ?preview so every flow can be walked
   before the contracts exist. Needs config.js and keccak.js first. */
(() => {
  const C = window.AMPHORA, { keccak256, fromHex, toHex } = window.K;
  const qs = new URLSearchParams(location.search);
  const preview = qs.has('preview'), stuck = qs.get('preview') === 'stuck';
  const isAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(a || '');
  const GACHA = preview ? '0x' + 'a1'.repeat(20) : C.GACHA;
  const live = preview || isAddr(C.GACHA);
  const HEX = '0x' + C.chainId.toString(16);
  const SEL = { machines: '0x65a08916', draws: '0x0cc36c36', revealedSeed: '0xa98f6c63', refund: '0x0e38cf0b', open: '0xfc834bcb',
    certificate: '0x2dbf7b98', vault: '0xfbfa77cf', artworks: '0x4b602673', symbol: '0x95d89b41', odds: '0xad51dd1d', bands: '0x44a408c7', depth: '0x25f256e4',
    committedHash: '0x9d36b431', seedCursor: '0x3d309e02', ev: '0x2148f18a', nextDrawId: '0x22482f64', totalSupply: '0x18160ddd', balanceOf: '0x70a08231', tokenOfOwnerByIndex: '0x2f745c59', certificateOf: '0xf8cc41b0', redeemed: '0x7ed0f1c1' };
  const BOX_OPENED = '0xbfa3ea46ec2fc50ec02de3ef25c478e4ec16f1a834792a8e600cba47103273f9';
  const w64 = (v) => BigInt(v).toString(16).padStart(64, '0');
  const strip = (h) => h.replace(/^0x/, '');
  const word = (hexStr, i) => BigInt('0x' + strip(hexStr).slice(i * 64, i * 64 + 64).padStart(64, '0'));
  const rand = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: carry on without it */ } } };

  let worksP = null;
  const works = () => worksP || (worksP = fetch('works.json').then((r) => r.json()).then((a) => a.map(([id, title, cls, chapter, material]) => ({ id, title, cls, chapter, material }))));
  let mapP = null;
  /* On-chain artwork ids are assigned at registration. artworks.json maps them
     to register ids once that has happened; in preview they are list positions. */
  async function workFor(artworkId) {
    const all = await works();
    if (preview) return all[Number(artworkId) - 1] || null;
    mapP = mapP || fetch('artworks.json').then((r) => r.ok ? r.json() : {}).catch(() => ({}));
    let id = (await mapP)[String(artworkId)];
    if (!id) {
      // No map shipped: ask the chain. Each work's share token carries its register id as its symbol.
      const key = 'amphora.art.' + C.chainId + '.' + GACHA.slice(2, 10), cache = store.get(key, {});
      id = cache[artworkId];
      if (!id) try {
        const token = '0x' + strip(await call(await vaultAddr(), SEL.artworks + w64(artworkId))).slice(24, 64);
        id = str(await call(token, SEL.symbol)); if (id) { cache[artworkId] = id; store.set(key, cache); }
      } catch (e) { /* unnamed for now; the class and mark still show */ }
    }
    return all.find((x) => x.id === id) || null;
  }
  const str = (hexStr) => { const h = strip(hexStr), len = Number(word(h, 1)); return new TextDecoder().decode(fromHex(h.slice(128, 128 + len * 2))); };
  const addrOf = (hexStr) => '0x' + strip(hexStr).slice(24, 64);
  let sherdP = null, vaultP = null;
  /* One address is enough: the machine names its own certificate and vault. */
  const sherdAddr = () => preview ? Promise.resolve('0x' + 'b2'.repeat(20)) : isAddr(C.SHERD) ? Promise.resolve(C.SHERD) : (sherdP = sherdP || call(GACHA, SEL.certificate).then(addrOf));
  const vaultAddr = () => (vaultP = vaultP || call(GACHA, SEL.vault).then(addrOf));

  // ── a simulated chain, for ?preview only ───────────────────────────────
  function mock() {
    const KEY = 'amphora.preview', me = '0x' + '5e'.repeat(20);
    const fresh = !store.get(KEY, null);
    const S = store.get(KEY, null) || { bal: (3n * 10n ** 18n).toString(), draws: {}, certs: {}, nextDraw: 1, nextCert: 1, tx: {} };
    // A simulated room: a few boxes already opened by other wallets, and one more every so often.
    const stranger = (ago) => { const id = S.nextDraw++; S.draws[id] = { id, user: '0x' + strip(rand(20)), clientSeed: rand(32), seedIndex: 100000 - id, openedAt: Math.floor(Date.now() / 1000) - ago, settleAt: 0, settled: false }; };
    if (fresh) [3100, 2500, 1900, 1420, 980, 610, 380, 190, 95, 30].forEach(stranger);
    setInterval(() => { if (Math.random() < 0.55) { stranger(2); save(); } }, 9000);
    const save = () => store.set(KEY, S), price = BigInt(Math.round(C.boxPriceHype * 1e6)) * 10n ** 12n;
    async function settle(d) {
      if (d.settled || stuck || Date.now() < d.settleAt) return;
      const all = await works(), seed = rand(32);
      const who = d.user || me, result = keccak256(fromHex(strip(seed) + strip(d.clientSeed) + w64(who) + w64(d.id)));
      const roll = Number(BigInt(toHex(result)) % 1000000n);
      let acc = 0, cls = 0; for (let i = 0; i < C.classes.length; i++) { acc += C.classes[i].ppm; if (roll < acc) { cls = i; break; } }
      const pool = all.map((x, i) => [x, i]).filter(([x]) => x.cls === cls), art = keccak256(new Uint8Array([...result, 65, 82, 84]));
      const pick = pool[Number(BigInt(toHex(art)) % BigInt(pool.length))][1] + 1, certId = S.nextCert++;
      const value = (price * BigInt(Math.round(C.classes[cls].markX * 1000)) / 1000n).toString();
      Object.assign(d, { settled: true, seed, tier: cls + 1, artworkId: pick, certificateId: certId, shares: 1 });
      S.certs[certId] = { owner: who, artworkId: pick, value, mintedAt: Math.floor(Date.now() / 1000), serial: 1 + Number(BigInt(toHex(art)) % BigInt(C.classes[cls].edition)) };
      save();
    }
    const owned = () => Object.entries(S.certs).filter(([, c]) => c.owner === me).map(([id]) => id);
    async function call(data) {
      const sel = data.slice(0, 10), a = strip(data).slice(8);
      if (sel === SEL.machines) return '0x' + w64(price) + w64(1) + w64(1);
      if (sel === SEL.draws) { const d = S.draws[Number(word(a, 0))]; if (!d) return '0x' + w64(0).repeat(11); await settle(d);
        return '0x' + w64(d.user || me) + w64(1) + w64(d.seedIndex) + strip(d.clientSeed) + w64(price) + w64(d.openedAt) + w64(d.settled ? 1 : 0) + w64(d.certificateId || 0) + w64(d.artworkId || 0) + w64(d.shares || 0) + w64(d.tier || 0); }
      if (sel === SEL.revealedSeed) { const d = Object.values(S.draws).find((x) => x.seedIndex === Number(word(a, 0))); return d && d.seed ? d.seed : '0x' + w64(0); }
      if (sel === SEL.nextDrawId) return '0x' + w64(S.nextDraw);
      if (sel === SEL.totalSupply) return '0x' + w64(S.nextCert - 1);
      if (sel === SEL.depth) return '0x' + w64([0, 900, 40, 12][Number(word(a, 1))] * 1e18);
      if (sel === SEL.balanceOf) return '0x' + w64(owned().length);
      if (sel === SEL.tokenOfOwnerByIndex) return '0x' + w64(owned()[Number(word(a, 1))] || 0);
      if (sel === SEL.certificateOf) { const c = S.certs[Number(word(a, 0))] || {}; return '0x' + w64(c.artworkId || 0) + w64(1) + w64(c.value || 0) + w64(c.mintedAt || 0) + w64(1) + w64(c.serial || 0); }
      if (sel === SEL.redeemed) { const c = S.certs[Number(word(a, 0))]; return '0x' + w64(c && c.redeemed ? 1 : 0); }
      return '0x';
    }
    return { preview: true, me, request: async ({ method, params }) => {
      await sleep(180);
      if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [me];
      if (method === 'eth_chainId') return HEX;
      if (method === 'wallet_switchEthereumChain' || method === 'wallet_addEthereumChain') return null;
      if (method === 'eth_getBalance') return '0x' + BigInt(S.bal).toString(16);
      if (method === 'eth_call') return call(params[0].data);
      if (method === 'personal_sign') return rand(65);
      if (method === 'eth_sendTransaction') {
        const { data, value } = params[0], sel = data.slice(0, 10), hash = rand(32); await sleep(700);
        if (sel === SEL.open) {
          if (BigInt(value) !== price) throw new Error('WrongPayment');
          const id = S.nextDraw++; S.bal = (BigInt(S.bal) - price - 10n ** 14n).toString();
          S.draws[id] = { id, clientSeed: '0x' + strip(data).slice(72, 136), seedIndex: 100000 - id, openedAt: Math.floor(Date.now() / 1000) - (stuck ? 660 : 0), settleAt: Date.now() + 2600, settled: false };
          S.tx[hash] = { id, clientSeed: S.draws[id].clientSeed, seedIndex: S.draws[id].seedIndex };
        } else if (sel === SEL.refund) {
          const d = S.draws[Number(word(strip(data).slice(8), 0))]; if (!d || d.settled) throw new Error('AlreadySettled');
          d.settled = true; d.refunded = true; S.bal = (BigInt(S.bal) + price).toString(); S.tx[hash] = {};
        }
        save(); return hash;
      }
      if (method === 'eth_getTransactionReceipt') { const t = S.tx[params[0]]; if (!t) return null;
        return { status: '0x1', logs: t.id ? [{ address: GACHA, topics: [BOX_OPENED, '0x' + w64(t.id), '0x' + w64(me), '0x' + w64(1)], data: '0x' + strip(t.clientSeed) + w64(t.seedIndex) }] : [] }; }
      throw new Error('preview: ' + method + ' is not simulated');
    },
    sell(id) { const c = S.certs[id]; const pay = BigInt(c.value) * BigInt(Math.round(C.deskRate * 100)) / 100n; c.owner = 'ferryman'; S.bal = (BigInt(S.bal) + pay).toString(); save(); return pay; },
    redeem(id) { S.certs[id].redeemed = true; S.orders = S.orders || []; S.orders.unshift({ id: S.orders.length + 1, token_id: id, status: 'PLACED', created_at: new Date().toISOString() }); save(); },
    orders() { return S.orders || []; },
    reset() { try { localStorage.removeItem(KEY); } catch (e) { /* nothing stored */ } } };
  }

  // ── wallet ────────────────────────────────────────────────────────────
  const found = [];
  addEventListener('eip6963:announceProvider', (e) => { if (!found.some((f) => f.info.uuid === e.detail.info.uuid)) found.push(e.detail); });
  dispatchEvent(new Event('eip6963:requestProvider'));
  let provider = null, account = null; const M = preview ? mock() : null;
  const rpc = (method, params) => provider.request({ method, params: params || [] });
  /* Reading needs no wallet: until one is connected, reads go to the public RPC. */
  const ro = { request: async ({ method, params }) => { const r = await fetch(C.rpcUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
    const j = await r.json(); if (j.error) throw new Error(j.error.message || 'The network refused that request.'); return j.result; } };
  const read = (method, params) => (provider || M || ro).request({ method, params: params || [] });
  async function ensureChain() {
    try { await rpc('wallet_switchEthereumChain', [{ chainId: HEX }]); }
    catch (e) {
      if (e.code !== 4902 && !/unrecognized|not been added|unknown chain/i.test(e.message || '')) throw e;
      await rpc('wallet_addEthereumChain', [{ chainId: HEX, chainName: C.chainName, nativeCurrency: { name: 'HYPE', symbol: 'HYPE', decimals: 18 }, rpcUrls: [C.rpcUrl], blockExplorerUrls: [C.explorer] }]);
    }
    // Several wallets resolve the switch without switching. Read it back.
    if (parseInt(await rpc('eth_chainId'), 16) !== C.chainId) throw new Error('Switch your wallet to Elysium to continue.');
  }
  async function connect() {
    provider = M || (found[0] && found[0].provider) || window.ethereum;
    if (!provider) throw new Error('No wallet found. Install one, then reload.');
    [account] = await rpc('eth_requestAccounts'); await ensureChain();
    if (provider.on) { provider.on('chainChanged', () => location.reload()); provider.on('accountsChanged', () => location.reload()); }
    return account;
  }
  const call = (to, data) => read('eth_call', [{ to, data }, 'latest']);
  const send = (to, data, value) => rpc('eth_sendTransaction', [{ from: account, to, data, value: '0x' + (value || 0n).toString(16) }]);
  async function receipt(hash, tries = 80) { for (let i = 0; i < tries; i++) { const r = await read('eth_getTransactionReceipt', [hash]); if (r) return r; await sleep(750); } throw new Error('The transaction has not been confirmed yet. Check the explorer.'); }

  async function machine() { const o = await call(GACHA, SEL.machines + w64(C.machineId)); return { priceWei: word(o, 0), active: word(o, 1) === 1n }; }
  async function draw(id) {
    const o = await call(GACHA, SEL.draws + w64(id));
    return { id: Number(id), user: '0x' + strip(o).slice(24, 64), seedIndex: word(o, 2), clientSeed: '0x' + strip(o).slice(192, 256), pricePaid: word(o, 4), openedAt: Number(word(o, 5)),
      settled: word(o, 6) === 1n, certificateId: Number(word(o, 7)), artworkId: Number(word(o, 8)), tier: Number(word(o, 10)), exists: word(o, 0) !== 0n };
  }
  async function openBox(priceWei) {
    const clientSeed = rand(32), hash = await send(GACHA, SEL.open + w64(C.machineId) + strip(clientSeed), priceWei);
    const rc = await receipt(hash); if (rc.status !== '0x1') throw new Error('The transaction reverted. Nothing was taken apart from gas.');
    const log = rc.logs.find((l) => l.topics[0] === BOX_OPENED && l.address.toLowerCase() === GACHA.toLowerCase());
    if (!log) throw new Error('The box opened but its draw number could not be read. Check the explorer.');
    const id = Number(BigInt(log.topics[1])); remember(id, hash); return { id, hash, clientSeed };
  }
  const refund = async (id) => { const hash = await send(GACHA, SEL.refund + w64(id)); await receipt(hash); return hash; };
  const seedOf = (seedIndex) => call(GACHA, SEL.revealedSeed + w64(seedIndex));
  const balance = async (a) => BigInt(await read('eth_getBalance', [a || account, 'latest']));
  async function sherds(owner) {
    const SHERD = await sherdAddr();
    const n = Number(word(await call(SHERD, SEL.balanceOf + w64(owner)), 0)), out = [];
    for (let i = 0; i < n; i++) {
      const id = word(await call(SHERD, SEL.tokenOfOwnerByIndex + w64(owner) + w64(i)), 0);
      const c = await call(SHERD, SEL.certificateOf + w64(id)), red = word(await call(SHERD, SEL.redeemed + w64(id)), 0) === 1n;
      out.push({ id: Number(id), artworkId: Number(word(c, 0)), mintValueWei: word(c, 2), mintedAt: Number(word(c, 3)), serial: Number(word(c, 5)), redeemed: red });
    }
    return out.reverse();
  }
  /* The latest draws by anyone, newest first, straight from the machine. */
  async function recent(n) {
    if (!live) return { total: 0, draws: [] };
    const next = Number(word(await call(GACHA, SEL.nextDrawId), 0)), ids = [];
    for (let i = next - 1; i >= 1 && ids.length < n; i--) ids.push(i);
    return { total: next - 1, draws: (await Promise.all(ids.map((i) => draw(i).catch(() => null)))).filter((d) => d && d.exists) };
  }
  const issued = async () => live ? Number(word(await call(await sherdAddr(), SEL.totalSupply), 0)) : 0;
  const stock = async () => live ? Promise.all(C.classes.map((k, i) => call(GACHA, SEL.depth + w64(C.machineId) + w64(i + 1)).then((d) => Number(word(d, 0)) / 1e18).catch(() => null))) : C.classes.map(() => null);
  /* A mark is fixed per class, so the class of a Sherd is the one whose mark it was minted at. */
  function classOfValue(valueWei, priceWei) { const x = Number(valueWei) / Number(priceWei); let best = 0; C.classes.forEach((k, i) => { if (Math.abs(k.markX - x) < Math.abs(C.classes[best].markX - x)) best = i; }); return best; }
  const KEY = 'amphora.draws.' + (preview ? 'preview' : C.chainId);
  const mine = () => store.get(KEY, []);
  function remember(id, hash) { const a = mine().filter((d) => d.id !== id); a.unshift({ id, hash, at: Date.now() }); store.set(KEY, a.slice(0, 60)); }

  /* When live, the ladder comes from the contract, not from config.js: price,
     odds, marks and whether each class has stock. Config is the fallback. */
  let syncError = null;
  async function sync() {
    if (!live || preview) return;
    const id = w64(C.machineId), [m, o, b] = await Promise.all([call(GACHA, SEL.machines + id), call(GACHA, SEL.odds + id), call(GACHA, SEL.bands + id)]);
    const price = word(m, 0); if (price === 0n) throw new Error('machine ' + C.machineId + ' is not configured');
    const depth = await Promise.all(C.classes.map((k, i) => call(GACHA, SEL.depth + id + w64(i + 1)).then((d) => word(d, 0)).catch(() => 1n)));
    C.boxPriceHype = Number(price) / 1e18; C.machineActive = word(m, 1) === 1n;
    C.classes.forEach((k, i) => { k.ppm = Number(word(o, i + 1)); k.markX = Number(word(b, i + 1)) / Number(price); k.stocked = depth[i] > 0n; });
    C.fromChain = true;
  }
  const ready = Promise.race([sync(), new Promise((r, x) => setTimeout(() => x(new Error('the network did not answer in time')), 6000))]).catch((e) => { syncError = e.message; });

  window.CH = { preview, stuck, live, GACHA, sherdAddr, vaultAddr, ready, SEL, call, word, recent, issued, stock, addrOf, read: (m, p) => read(m, p), get syncError() { return syncError; }, hasSherd: live, connect, machine, draw, openBox, refund, seedOf, balance, sherds, classOfValue, workFor, works, mine, rpc,
    get account() { return account; }, mock: M, DEADLINE: 600, hype: (wei) => Number(wei) / 1e18,
    link: (href) => preview ? href + (href.includes('?') ? '&' : '?') + 'preview' + (stuck ? '=stuck' : '') : href };
  if (live && !preview) document.querySelectorAll('footer .dim').forEach((e) => { e.textContent = e.textContent.replace(/Preview build · contracts not yet deployed( · )?/, ''); if (!e.textContent.trim()) e.remove(); else e.textContent = e.textContent.replace(/^the/, 'The'); });
  if (preview) { const b = document.createElement('p'); b.className = 'preview-bar'; b.innerHTML = 'Preview on a simulated chain. No wallet, no real HYPE. <a href="' + location.pathname + '">Leave preview</a>'; document.body.prepend(b);
    document.querySelectorAll('a[href]').forEach((a) => { const h = a.getAttribute('href'); if (/^(index|open|sherds|verify|collection|docs)\.html/.test(h) && a.parentElement !== b) a.setAttribute('href', h.replace(/(\.html)(\?[^#]*)?/, '$1?preview' + (stuck ? '=stuck' : ''))); }); }
})();
