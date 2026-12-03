"""Natáčení hudebních klipů: hrdina tancuje podle skladby ve scéně, ke které patří (js/klip.js).

Pro každý klip: spustí server (port 8011), headless Chrome s adresou index.html?test&scena=…&skript=…&klip=…,
ten po snímcích přetáčí hru a posílá snímky (JPEG) sem, pak ffmpeg složí video 1920×1080, 30 fps s původní
skladbou od Jana (sounds/hudba/), nafadované na začátku a na konci. Snímky jsou v %TEMP% (ne v OneDrivu), hotová
videa v klipy/<jméno>.mp4.

Předpoklad: klipy/<jméno>.json z  python tools/klip_analyza.py
Spuštění z kořene projektu:  python tools/klip.py <jméno ...|vse> [--max 20]   (--max = jen prvních 20 s, na zkoušku)
"""
import http.server
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.parse

import imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
PORT = 8011
FPS = 30
# jméno klipu (= jméno skladby v sounds/hudba) -> (scéna, příprava scény z tools/testy.js)
KLIPY = {
    'louka': ('louka', 'klipLouka'),
    'pochod': ('louka', 'klipPochod'),
    'hlavni': ('les', 'klipLes'),
    'kantorska-kour': ('kantorska', 'klipKour'),
    'kantorska-ohen': ('kantorska', 'klipOhen'),
    'muka-zaba': ('kriz', 'klipZaba'),
    'muka-utekla': ('kriz', 'klipUtekla'),
    'vrchol': ('vrchol', 'klipVrchol'),
    'vrchol-kytka': ('vrchol', 'klipKytka'),
    'finale': ('finale', None),  # bez přípravy: od začátku časové osy
}

state = {'dims': None, 'n': 0, 'got': 0, 'done': threading.Event(), 'dir': None, 'max': None}


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a):
        pass

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        if u.path == '/klip-start':
            state['dims'] = (int(q['w'][0]), int(q['h'][0]))
            state['n'] = int(q['n'][0])
        elif u.path == '/klip-frame':
            i = int(q['i'][0])
            with open(os.path.join(state['dir'], '%05d.jpg' % i), 'wb') as f:
                f.write(body)
            state['got'] = i + 1
            if state['max'] and (i + 1) / FPS >= state['max']:
                state['done'].set()
        elif u.path == '/klip-done':
            state['done'].set()
        self.send_response(200)
        self.send_header('Content-Length', '2')
        self.end_headers()
        self.wfile.write(b'ok')


def record(name, ff, max_s=None, tries=0):
    scena, skript = KLIPY[name]
    frames = os.path.join(tempfile.gettempdir(), 'klip-snimky', name)
    shutil.rmtree(frames, ignore_errors=True)
    os.makedirs(frames)
    state.update(dims=None, n=0, got=0, dir=frames, max=max_s)
    state['done'].clear()
    prof = tempfile.mkdtemp(prefix='klip-chrome-')
    url = f'http://localhost:{PORT}/index.html?test&scena={scena}&klip={name}' + (f'&skript={skript}' if skript else '')
    if os.environ.get('KLIP_POHYB'):
        url += '&pohyb=' + os.environ['KLIP_POHYB']  # ladění: jen jeden pohyb
    if os.environ.get('KLIP_DBG'):
        url += '&dbg'
    log = open(os.environ['KLIP_LOG'], 'w') if os.environ.get('KLIP_LOG') else subprocess.DEVNULL  # ladění: hlášky stránky
    chrome = subprocess.Popen([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--enable-logging=stderr',
                               f'--user-data-dir={prof}', '--window-size=1920,1080', url],
                              stdout=subprocess.DEVNULL, stderr=log)
    t0 = last = time.time()
    seen = -1
    stalled = False
    try:
        while not state['done'].wait(10):
            if chrome.poll() is not None and not state['done'].is_set():
                sys.exit('Chrome skončil dřív než klip')
            n = state['got']
            if n != seen:
                seen, last = n, time.time()
            elif time.time() - last > 240:  # počítač bez paměti: Chrome někdy uvízne, natočí se znovu
                stalled = True
                break
            print(f'  {name}: {n}/{state["n"] or "?"} snímků, {time.time() - t0:.0f} s', flush=True)
    finally:
        subprocess.run(['taskkill', '/F', '/T', '/PID', str(chrome.pid)], capture_output=True)
    if stalled:
        if tries >= 2:
            sys.exit(f'{name}: Chrome opakovaně uvízl, končím')
        print(f'  {name}: Chrome uvízl na snímku {seen}, natáčím znovu', flush=True)
        return record(name, ff, max_s, tries + 1)
    print(f'{name}: {state["got"]} snímků, rozměr plátna {state["dims"]}, {time.time() - t0:.0f} s', flush=True)
    if state['dims'] != (1920, 1080):
        print('  POZOR: plátno není 1920×1080, snímky se doladí na 16:9')
    dur = state['got'] / FPS
    audio = os.path.join(ROOT, 'sounds', 'hudba', name + '.mp3')
    out = os.path.join(ROOT, 'klipy', name + ('-zkouska' if max_s else '') + '.mp4')
    fade_out = max(0, dur - 1.2)
    cmd = [ff, '-y', '-v', 'error', '-framerate', str(FPS), '-i', os.path.join(frames, '%05d.jpg'), '-i', audio,
           '-vf', f'scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fade=t=in:st=0:d=0.6,fade=t=out:st={fade_out:.2f}:d=1.2',
           '-af', f'afade=t=in:d=0.3,afade=t=out:st={fade_out:.2f}:d=1.2', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
           '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-t', f'{dur:.3f}', out]
    subprocess.run(cmd, check=True)
    if not max_s:
        shutil.rmtree(frames, ignore_errors=True)
    shutil.rmtree(prof, ignore_errors=True)
    print(f'  -> {out} ({os.path.getsize(out) / 1e6:.1f} MB)', flush=True)


if __name__ == '__main__':
    args = sys.argv[1:]
    max_s = None
    if '--max' in args:
        i = args.index('--max')
        max_s = float(args[i + 1])
        del args[i:i + 2]
    names = list(KLIPY) if args == ['vse'] else args
    for n in names:
        if n not in KLIPY:
            sys.exit(f'neznámý klip {n}, k dispozici: {", ".join(KLIPY)}')
    os.chdir(ROOT)
    os.makedirs('klipy', exist_ok=True)
    srv = http.server.ThreadingHTTPServer(('', PORT), Handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    for n in names:
        record(n, ff, max_s)
    srv.shutdown()
