// Amphora site configuration. Everything on the page is driven from here.
// The site is a preview until GACHA is set: the buy button stays "Opening soon".
window.AMPHORA = {
  // Elysium (Kinetiq's L2 for Hyperliquid). Mainnet 99901, testnet 99801.
  // Define the chain by hand; wallets' built-in "Elysium" may be a different network.
  chainId: 99901,
  chainName: 'Elysium',
  rpcUrl: 'https://rpc.elysium.kinetiq.xyz',          // confirm at elysium.kinetiq.xyz/docs
  explorer: 'https://elysium.kinetiq.xyz/explorer',
  bridge: 'https://elysium.kinetiq.xyz/bridge',

  // Hero: a still and a short looping film of the same picture.
  heroImage: 'img/hero.jpg',
  heroVideo: 'img/hero.mp4',

  // ── GOING LIVE: this one line. ─────────────────────────────────────────
  // Paste the GachaMachine address the deploy script prints (GACHA_ADDRESS).
  // The site reads everything else from that contract: its certificate and
  // vault, the box price, the odds, the marks and what is in stock.
  // Or run:  node tools/connect.mjs 0xYourAddress     Then open /status.html.
  GACHA: '',
  machineId: 1,

  // The backend's public URL. Only selling to the Ferryman and redemption need it.
  api: '',

  // Shown until GACHA is set, and as the fallback if the network does not answer.
  // Once live these are overwritten from the contract. Marks are ratios of the box price.
  boxPriceHype: 0.35,
  classes: [
    { name: 'Mortal', work: 'The Rise and the Fall',   edition: 300, ppm: 978392, markX: 0.7, stars: 0 },
    { name: 'Hero', work: 'The Gift of Fortune',     edition: 25,  ppm: 19608,  markX: 2.1, stars: 1 },
    { name: 'Olympian', work: 'Ascent of the Winged Horse', edition: 5,   ppm: 2000,   markX: 7.0, stars: 2 },
  ],
  deskRate: 0.8,
};
