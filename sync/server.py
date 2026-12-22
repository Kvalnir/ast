#!/usr/bin/env python3
"""The other end of sync: a few numbered boxes, each holding one parcel.

A device puts its games and its record in a box, and the next device takes them
out, adds its own and puts them back. The parcels are locked before they leave the
browser (assets/js/sync.js) with a code this server is never given, so what is kept here
can't be read here. It never has to be: all it does is hand back the last thing
put in, and refuse a parcel from a device that hadn't seen the one before it.

    GET /v1/<box>?have=<version>    200 and the parcel, 204 if that is the
                                    one you have, 404 if the box is empty
    PUT /v1/<box>?after=<version>   200 once it is in, 409 if it isn't the
                                    version you started from

A box is 64 hex digits, worked out from the code. The version is in the
Sync-Version header. No packages, one file, one table.
"""
import os
import re
import secrets
import signal
import sqlite3
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

ORIGINS = {o.strip().rstrip('/') for o in os.environ.get('ORIGINS', 'https://kvalnir.github.io').split(',') if o.strip()}
DATA = os.environ.get('DATA', '/data')
PORT = int(os.environ.get('PORT', '8787'))
BOXES = int(os.environ.get('BOXES', '20'))              # how many there can be
LIMIT = int(os.environ.get('LIMIT', str(2 * 1024 * 1024)))   # bytes in a parcel
BOX = re.compile(r'/v1/([0-9a-f]{64})')
VERSION = re.compile(r'[0-9a-f]{16}')


class Store:
    def __init__(self, path):
        self.lock = threading.Lock()
        self.db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.db.execute('CREATE TABLE IF NOT EXISTS box (id TEXT PRIMARY KEY, version TEXT NOT NULL, at INTEGER NOT NULL, parcel BLOB NOT NULL)')

    def get(self, box):
        with self.lock:
            return self.db.execute('SELECT version, parcel FROM box WHERE id = ?', (box,)).fetchone()

    def put(self, box, after, parcel):
        """The new version, or None if somebody got there first, or False if there is no room."""
        with self.lock:
            had = self.db.execute('SELECT version FROM box WHERE id = ?', (box,)).fetchone()
            if (had[0] if had else '') != after:
                return None
            if not had and self.db.execute('SELECT count(*) FROM box').fetchone()[0] >= BOXES:
                return False
            # Not a number that goes up: a box emptied and filled again would
            # come back round to one that some device thinks it has.
            version = secrets.token_hex(8)
            self.db.execute('INSERT OR REPLACE INTO box VALUES (?, ?, ?, ?)', (box, version, int(time.time()), parcel))
            return version


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    server_version = 'ast-sync'
    sys_version = ''
    timeout = 20
    store = None

    def answer(self, status, body=b'', version=None, kind='application/octet-stream'):
        self.send_response(status)
        origin = self.headers.get('Origin')
        if origin in ORIGINS:
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Access-Control-Expose-Headers', 'Sync-Version')
            if self.command == 'OPTIONS':
                self.send_header('Access-Control-Allow-Methods', 'GET, PUT')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.send_header('Access-Control-Max-Age', '86400')
                # A page on the public internet asking for a machine at home:
                # Chrome wants to hear that the machine doesn't mind.
                if self.headers.get('Access-Control-Request-Private-Network') == 'true':
                    self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Vary', 'Origin')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        if version:
            self.send_header('Sync-Version', version)
        if status != 204:
            self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if body and self.command != 'HEAD':
            self.wfile.write(body)

    def refuse(self, status):
        # What was sent may still be on its way in, so this connection is done.
        self.close_connection = True
        self.answer(status)

    def asked(self, name):
        """The box this is about and the version in the address, or None."""
        url = urlsplit(self.path)
        box = BOX.fullmatch(url.path)
        version = parse_qs(url.query).get(name, [''])[0]
        return (box[1], version) if box and (not version or VERSION.fullmatch(version)) else None

    def do_GET(self):
        if urlsplit(self.path).path in ('/', '/health'):
            return self.answer(200, b'Sync is running.\n', kind='text/plain; charset=utf-8')
        ask = self.asked('have')
        had = ask and self.store.get(ask[0])
        if not had:
            return self.answer(404)
        if had[0] == ask[1]:
            return self.answer(204, version=had[0])
        self.answer(200, had[1], had[0])

    do_HEAD = do_GET

    def do_PUT(self):
        ask = self.asked('after')
        size = self.headers.get('Content-Length', '')
        if not ask:
            return self.refuse(404)
        if self.headers.get('Origin') not in ORIGINS:
            return self.refuse(403)
        if not re.fullmatch(r'[0-9]{1,12}', size) or self.headers.get('Transfer-Encoding'):
            return self.refuse(411)
        if not 0 < int(size) <= LIMIT:
            return self.refuse(413)
        parcel = self.rfile.read(int(size))
        if len(parcel) != int(size):
            return self.refuse(400)
        version = self.store.put(ask[0], ask[1], parcel)
        self.answer(409 if version is None else 507 if version is False else 200, version=version or None)

    def do_OPTIONS(self):
        self.answer(204 if self.headers.get('Origin') in ORIGINS else 403)

    def log_message(self, form, *args):
        # A box's number is as good as a key to it, so only what was asked for
        # and how it went.
        if self.command in ('PUT', 'OPTIONS') or '/v1/' in getattr(self, 'path', ''):
            print(time.strftime('%Y-%m-%d %H:%M:%S'), self.command, args[1] if len(args) > 1 else '', flush=True)


def main():
    os.makedirs(DATA, exist_ok=True)
    Handler.store = Store(os.path.join(DATA, 'sync.sqlite'))
    server = ThreadingHTTPServer(('', PORT), Handler)
    server.daemon_threads = True
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
    print(f'Listening on {PORT}, for {", ".join(sorted(ORIGINS))}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
