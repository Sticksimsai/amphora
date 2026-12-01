#!/usr/bin/env python3
"""A stand-in Elysium RPC for testing the site's live path without a chain.

  python3 tools/mock-rpc.py [port]        # default 8545
  node tools/connect.mjs 0x00000000000000000000000000000000000000aa --rpc http://127.0.0.1:8545

It answers the read calls the site makes for one machine: 0.4 HYPE box, the
standard odds, Olympian deliberately out of stock, artwork 1 = S1-01. It is a
development aid only and holds no state."""
import json, sys
from http.server import BaseHTTPRequestHandler, HTTPServer

w = lambda n: format(int(n), '064x')
E = 10**18
GACHA, CERT, VAULT, TOKEN = ('0x' + '00' * 19 + x for x in ('aa', 'bb', 'cc', 'dd'))
def string(s): b = s.encode(); return w(32) + w(len(b)) + b.hex().ljust(64, '0')
CALLS = {
    '65a08916': lambda a: w(4 * E // 10) + w(1) + w(1),                                   # machines
    'ad51dd1d': lambda a: w(0) + w(978392) + w(19608) + w(2000) + w(0),                   # machineOdds
    '44a408c7': lambda a: (w(0) + w(28 * E // 100) + w(84 * E // 100) + w(28 * E // 10) + w(0)) * 2,   # machineBands
    '25f256e4': lambda a: w({1: 900 * E, 2: 40 * E, 3: 0}.get(int(a[64:128], 16), 0)),    # tierDepthWei
    '2148f18a': lambda a: w(296 * E // 1000),                                             # expectedValueWei
    '9d36b431': lambda a: 'ab' * 32,                                                      # committedHash
    '3d309e02': lambda a: w(99990),                                                       # seedCursor
    '22482f64': lambda a: w(11),                                                          # nextDrawId
    '2dbf7b98': lambda a: w(int(CERT, 16)), 'fbfa77cf': lambda a: w(int(VAULT, 16)),      # certificate, vault
    '18160ddd': lambda a: w(10), '70a08231': lambda a: w(0),                              # totalSupply, balanceOf
    '4b602673': lambda a: w(int(TOKEN, 16)) + w(0) * 8,                                   # artworks -> shareToken first
    '95d89b41': lambda a: string('S1-01'),                                                # symbol
    '0cc36c36': lambda a: w(0) * 11,                                                      # draws: none
}
class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*'); self.send_header('Access-Control-Allow-Headers', 'content-type')
    def do_OPTIONS(self): self.send_response(204); self._cors(); self.end_headers()
    def do_POST(self):
        q = json.loads(self.rfile.read(int(self.headers['content-length']))); m, p = q['method'], q.get('params', [])
        if m == 'eth_chainId': r = hex(99901)
        elif m == 'eth_getCode': r = '0x6080' if p[0].lower() in (GACHA, CERT, VAULT, TOKEN) else '0x'
        elif m == 'eth_getBalance': r = hex(2 * E)
        elif m == 'eth_call':
            d = p[0]['data'][2:]; f = CALLS.get(d[:8]); r = '0x' + f(d[8:]) if f else '0x'
        else: r = None
        body = json.dumps({'jsonrpc': '2.0', 'id': q.get('id'), 'result': r}).encode()
        self.send_response(200); self._cors(); self.send_header('content-type', 'application/json'); self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass
HTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8545), H).serve_forever()
