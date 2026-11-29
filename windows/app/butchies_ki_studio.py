"""Butchies KI Studio – Windows-Programm.

Fenster (WebView2 über pywebview) + Symbol unten rechts in der Taskleiste (pystray) mit Live-Werten
und Schnell-Fenster. Spricht mit dem Mini-PC (Butchies KI Studio Server) im Heimnetz.

Aufbau:
  * Ein kleiner lokaler Server (nur 127.0.0.1, mit Zufalls-Schlüssel) liefert die Oberfläche (ui/) und
    reicht Anfragen unter /mini/... an den Mini-PC weiter. Die Anmeldung (Cookie) bleibt hier im Programm
    gespeichert – einmal Passwort eingeben, dann dauerhaft angemeldet.
  * Ein Hintergrund-Faden fragt alle 3 Sekunden den Status ab und merkt sich den Verlauf (1 Std. fein,
    24 Std. minütlich) für Cockpit, Taskleisten-Symbol und Schnell-Fenster.

Start ohne Fenster zum Testen:  python butchies_ki_studio.py --no-window [--port 8765]
"""
import base64, collections, ctypes, http.client, json, os, re, secrets, socket, subprocess, sys, threading, time
import urllib.error, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP_NAME = 'Butchies KI Studio'
VERSION = '0.8.76'
BASE = Path(getattr(sys, '_MEIPASS', Path(__file__).resolve().parent))
UI = BASE / 'ui'
HOME = Path(os.environ.get('BKS_HOME') or (Path(os.environ.get('APPDATA') or Path.home()) / 'ButchiesKI'))
CONF = HOME / 'studio.json'
CHATS = HOME / 'chats.json'
TOKEN = secrets.token_urlsafe(24)
QUIT_KEY = secrets.token_urlsafe(16)  # nur für den Installer: laufendes Programm sauber beenden
LOCK = threading.RLock()

DEFAULTS = {
    'host': 'butchies-ki', 'ip': '', 'mac': '', 'cookie': '',
    'theme': 'himmel', 'anim_start': True, 'anim_end': True, 'seasons': True, 'fontsize': 'normal',
    'start_page': 'chat', 'close_to_tray': True, 'sidebar': 'open', 'notify': True,
    'levels': {}, 'tools': {'web': False, 'images': True, 'rea': False},
    'power_ct': 32, 'gpu_images': True, 'gpu_music': True, 'gpu_q8': False, 'gpu_code': False, 'gpu_pause_games': True, 'gpu_device': 'auto', 'yue_mem': 'auto', 'yue_quant': 'Q8_0', 'mu_guide': False, 'mu_autosave': False, 'yue_ram': False, 'yue_where': 'pc', 'img_model': 'sd', 'img_where': 'auto', 'img_size': 'auto', 'img_max_gb': 50, 'screen': -1, 'fast_on': False, 'use_fast': False, 'fast_key': '',
    'auto_update': True,
}
PUBLIC_KEYS = [k for k in DEFAULTS if k != 'cookie']


# ---------------------------------------------------------------- Einstellungen
def load_config():
    cfg = dict(DEFAULTS)
    try:
        cfg.update(json.loads(CONF.read_text(encoding='utf-8')))
    except (OSError, ValueError):
        # Übernahme aus dem alten PowerShell-Taskleisten-Programm (Name/IP/MAC des Mini-PCs)
        try:
            old = json.loads((HOME / 'taskleiste.json').read_text(encoding='utf-8-sig'))
            cfg.update({k: old.get(k) or cfg[k] for k in ('host', 'ip', 'mac')})
        except (OSError, ValueError):
            pass
    return cfg


def save_config(cfg):
    HOME.mkdir(parents=True, exist_ok=True)
    tmp = CONF.with_suffix('.tmp')
    tmp.write_text(json.dumps(cfg, indent=1, ensure_ascii=False), encoding='utf-8')
    os.replace(tmp, CONF)


CFG = load_config()


def update_config(**kw):
    with LOCK:
        CFG.update(kw)
        save_config(CFG)


# ---------------------------------------------------------------- Mini-PC
def host_candidates():
    host = (CFG.get('host') or 'butchies-ki').strip()
    out = []
    if CFG.get('ip'):
        out.append(CFG['ip'])
    if re.fullmatch(r'[\d.:]+', host) or '.' in host or ':' in host:
        out.append(host)
    else:
        out += [host, host + '.local']
    out.append('192.168.178.86')          # feste Adresse aus der FRITZ!Box
    ip = arp_lookup(CFG.get('mac'))       # IP geändert? Über die MAC-Adresse wiederfinden
    if ip:
        out.append(ip)
    return list(dict.fromkeys(out))


_arp_cache = [0, '']


def arp_lookup(mac):
    if not mac or os.name != 'nt' or time.time() - _arp_cache[0] < 60:
        return _arp_cache[1] if mac else ''
    _arp_cache[0] = time.time()
    try:
        import subprocess
        out = subprocess.run(['arp', '-a'], capture_output=True, text=True, timeout=5, creationflags=0x08000000).stdout
        want = mac.lower().replace(':', '-')
        for line in out.splitlines():
            parts = line.split()
            if len(parts) >= 2 and parts[1].lower() == want:
                _arp_cache[1] = parts[0]
                return parts[0]
    except Exception:  # noqa: BLE001
        pass
    return ''


_good_host = [None]


def mini_request(method, path, body=None, headers=None, timeout=6):
    """Anfrage an den Mini-PC. Gibt (HTTPConnection, HTTPResponse) zurück – Aufrufer schließt."""
    last = None
    hosts = ([_good_host[0]] if _good_host[0] else []) + [h for h in host_candidates() if h != _good_host[0]]
    for h in hosts:
        hn, _, hp = h.partition(':')
        conn = http.client.HTTPConnection(hn, int(hp or 80), timeout=timeout)
        try:
            hdr = {'User-Agent': 'ButchiesKI-Taskleiste/' + VERSION}
            if CFG.get('cookie'):
                hdr['Cookie'] = 'bki=' + CFG['cookie']
            hdr.update(headers or {})
            conn.request(method, path, body=body, headers=hdr)
            resp = conn.getresponse()
            _good_host[0] = h
            remember_cookie(resp.getheader('Set-Cookie') or '')
            return conn, resp
        except (OSError, http.client.HTTPException) as e:
            last = e
            conn.close()
    raise ConnectionError(str(last) if last else 'Mini-PC nicht erreichbar')


def remember_cookie(header):
    m = re.search(r'bki=([A-Za-z0-9_\-]*)', header or '')
    if m and m.group(1) != CFG.get('cookie'):
        update_config(cookie=m.group(1))


def mini_json(method, path, data=None, timeout=6):
    body = json.dumps(data).encode() if data is not None else None
    conn, resp = mini_request(method, path, body, {'Content-Type': 'application/json'} if body else None, timeout)
    try:
        raw = resp.read()
        try:
            return resp.status, json.loads(raw or b'{}')
        except ValueError:
            return resp.status, {}
    finally:
        conn.close()


def wake():
    """Wake-on-LAN: Magisches Paket an die MAC des Mini-PCs (Broadcast im Heimnetz)."""
    mac = re.sub(r'[^0-9a-fA-F]', '', CFG.get('mac') or '')
    if len(mac) != 12:
        return False
    packet = b'\xff' * 6 + bytes.fromhex(mac) * 16
    targets = {'255.255.255.255'}
    if re.fullmatch(r'(\d+\.\d+\.\d+)\.\d+', CFG.get('ip') or ''):
        targets.add(CFG['ip'].rsplit('.', 1)[0] + '.255')
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
        for t in targets:
            for port in (9, 7):
                try:
                    s.sendto(packet, (t, port))
                except OSError:
                    pass
    STATE['waking'] = time.time()
    return True


# ---------------------------------------------------------------- Status + Verlauf
STATE = {'online': False, 'logged_in': None, 'status': None, 'error': '', 'since': 0, 'waking': 0, 'job_done': ''}
HIST = collections.deque(maxlen=1200)        # 1 Std. alle 3 s
HIST_MIN = collections.deque(maxlen=1440)    # 24 Std. pro Minute
EVENTS = collections.deque(maxlen=60)        # Verlauf (Aufgewacht, Schlafen, Update …)
_minute = {'key': 0, 'acc': []}


def event(text, kind='info'):
    EVENTS.appendleft({'t': time.time(), 'text': text, 'kind': kind})


def sample_from(st):
    mem = (st.get('mem_used') or 0) / max(1, st.get('mem_total') or 1) * 100
    llama = st.get('llama') or {}
    busy = (st.get('idle_seconds') or 99) < 10 and llama.get('state') == 'bereit'
    net = st.get('net') or {}
    return [round(time.time()), round(st.get('cpu') or 0, 1), round(mem, 1), st.get('temp') or 0,
            (llama.get('tps') or 0) if busy else 0, round((net.get('rx') or 0) / 1e6, 2), round((net.get('tx') or 0) / 1e6, 2)]


def poll_loop(on_change=None):
    prev_online, prev_job = None, ''
    while True:
        try:
            code, st = mini_json('GET', '/api/status', timeout=4)
            if code == 401:
                with LOCK:
                    STATE.update(online=True, logged_in=False, error='')
                _, pub = mini_json('GET', '/api/state', timeout=4)
                STATE['needs_password'] = bool(pub.get('needs_password'))
            elif code == 200 and st.get('ok'):
                s = sample_from(st)
                with LOCK:
                    STATE.update(online=True, logged_in=True, status=st, error='')
                    HIST.append(s)
                    key = s[0] // 60
                    if _minute['key'] != key and _minute['acc']:
                        acc = _minute['acc']
                        HIST_MIN.append([_minute['key'] * 60] + [round(sum(x[i] for x in acc) / len(acc), 1) for i in range(1, 5)])
                        _minute['acc'] = []
                    _minute['key'] = key
                    _minute['acc'].append(s)
                if st.get('mac') and st['mac'] != CFG.get('mac') or st.get('ip') and st['ip'] != CFG.get('ip'):
                    update_config(mac=st.get('mac') or CFG.get('mac'), ip=st.get('ip') or CFG.get('ip'))
                job = (st.get('job') or {})
                jname = job.get('name') or ''
                if prev_job and not job.get('running') and jname == prev_job:
                    STATE['job_done'] = jname
                    event(jname + ' fertig', 'ok')
                    if on_change:
                        on_change('job', jname)
                prev_job = jname if job.get('running') else ''
            else:
                with LOCK:
                    STATE.update(online=True, error='Fehler %s' % code)
        except ConnectionError as e:
            with LOCK:
                STATE.update(online=False, error=str(e))
        if prev_online is not None and prev_online != STATE['online']:
            event('Mini-PC ' + ('erreichbar' if STATE['online'] else 'schläft oder ist aus'), 'ok' if STATE['online'] else 'sleep')
        prev_online = STATE['online']
        if on_change:
            on_change('status', None)
        time.sleep(3 if STATE['online'] else 6)


def history(seconds):
    with LOCK:
        if seconds <= 3600:
            cut = time.time() - seconds
            return [x for x in HIST if x[0] >= cut]
        cut = time.time() - seconds
        return [x for x in HIST_MIN if x[0] >= cut] + ([list(HIST[-1])] if HIST else [])


def local_state():
    with LOCK:
        st = STATE.get('status') or {}
        return {
            'app_version': VERSION, 'app_update': dict(APP_UPDATE),
            'ok': True, 'version': VERSION, 'online': STATE['online'], 'logged_in': STATE['logged_in'],
            'needs_password': STATE.get('needs_password', False), 'error': STATE['error'],
            'waking': time.time() - STATE['waking'] < 120, 'status': st,
            'config': {k: CFG.get(k) for k in PUBLIC_KEYS}, 'events': list(EVENTS)[:20],
            'native': NATIVE[0], 'gpus': GPUS[0], 'gpu_ready': gpu_ready(), 'flux_ready': flux_ready(), 'zimage_ready': zimage_ready(), 'img_files': {'flux': [bool((FLUX_DIR / n).exists()) for n, _ in FLUX_FILES], 'zimage': [bool((ZIMG_DIR / n).exists()) for n, _ in ZIMG_FILES], 'exe': bool(sd_exe())}, 'fast': fast_state(), 'music_ready': music_ready(), 'yue_ready': yue_ready(), 'gjob': dict(GJOB),
        }


# ---------------------------------------------------------------- Grafikkarten in diesem PC
GPUS = [None]


def detect_gpus():
    if os.name != 'nt':
        return []
    try:
        import subprocess
        out = subprocess.run(['powershell', '-NoProfile', '-Command',
                              'Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json'],
                             capture_output=True, text=True, timeout=20, creationflags=0x08000000).stdout
        data = json.loads(out or '[]')
        data = data if isinstance(data, list) else [data]
        res = []
        for g in data:
            name = (g.get('Name') or '').strip()
            if not name or 'Basic' in name:
                continue
            dedicated = bool(re.search(r'RX\s*\d{4}|GeForce|RTX|GTX|Arc', name))
            res.append({'name': name, 'dedicated': dedicated, 'index': len(res), 'ram': int(g.get('AdapterRAM') or 0)})
        return res
    except Exception:  # noqa: BLE001
        return []



# ---------------------------------------------------------------- Grafikkarte-Helfer (Bilder auf diesem PC)
GPU_DIR = HOME / 'gpu'
IMG_DIR = HOME / 'bilder'
GJOB = {'running': False, 'name': '', 'percent': 0, 'text': '', 'error': ''}


def gjob(p=None, text=None):
    if p is not None:
        GJOB['percent'] = int(max(0, min(100, p)))
    if text is not None:
        GJOB['text'] = text


def http_get_json(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'ButchiesKIStudio/' + VERSION, 'Accept': 'application/json'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode('utf-8'))


def fetch(url, dest, p_from, p_to, label):
    tmp = Path(str(dest) + '.part')
    req = urllib.request.Request(url, headers={'User-Agent': 'ButchiesKIStudio/' + VERSION})
    with urllib.request.urlopen(req, timeout=60) as r, open(tmp, 'wb') as f:
        total = int(r.headers.get('Content-Length') or 0)
        done = 0
        while True:
            chunk = r.read(1 << 20)
            if not chunk:
                break
            f.write(chunk)
            done += len(chunk)
            if total:
                gjob(p_from + (p_to - p_from) * done / total, '%s: %.1f / %.1f GB' % (label, done / 1e9, total / 1e9))
    os.replace(tmp, dest)


def sd_exe():
    for name in ('sd-cli.exe', 'sd.exe'):
        hits = list((GPU_DIR / 'sd').rglob(name)) if (GPU_DIR / 'sd').exists() else []
        if hits:
            return hits[0]
    return None


def sd_model():
    hits = [h for h in GPU_DIR.glob('*.safetensors') if 'taesd' not in h.name.lower()] if GPU_DIR.exists() else []
    return hits[0] if hits else None


FLUX_DIR = GPU_DIR / 'flux'
FLUX_FILES = [
    ('flux-2-klein-4b-Q4_K.gguf', 'https://huggingface.co/adithya-balaji/FLUX.2-klein-4B-GGUF/resolve/main/flux-2-klein-4b-Q4_K.gguf'),
    ('flux2-vae.safetensors', 'https://huggingface.co/Comfy-Org/flux2-dev/resolve/main/split_files/vae/flux2-vae.safetensors'),
    ('Qwen3-4B-Q4_K_M.gguf', 'https://huggingface.co/unsloth/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf'),
]


ZIMG_DIR = GPU_DIR / 'zimage'
ZIMG_FILES = [
    ('z_image_turbo-Q4_K.gguf', 'https://huggingface.co/leejet/Z-Image-Turbo-GGUF/resolve/main/z_image_turbo-Q4_K.gguf'),
    ('ae.safetensors', 'https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors'),
    ('Qwen3-4B-Instruct-2507-Q4_K_M.gguf', 'https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/main/Qwen3-4B-Instruct-2507-Q4_K_M.gguf'),
]
ESRGAN_FILE = GPU_DIR / 'RealESRGAN_x4plus_anime_6B.pth'
ESRGAN_URL = 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth'


def flux_ready():
    return bool(sd_exe() and all((FLUX_DIR / n).exists() for n, _ in FLUX_FILES))


def zimage_ready():
    return bool(sd_exe() and all((ZIMG_DIR / n).exists() for n, _ in ZIMG_FILES))


def cur_model():
    m = CFG.get('img_model')
    if m == 'flux' and flux_ready():
        return 'flux'
    if m == 'zimage' and zimage_ready():
        return 'zimage'
    return 'sd'


def use_flux():
    return cur_model() == 'flux'


def img_model_args():
    """Modell-Parameter für sd-cli / sd-server: FLUX.2 klein, Z-Image Turbo (je Diffusion + VAE + Qwen3) oder SD Turbo."""
    m = cur_model()
    if m in ('flux', 'zimage'):
        d, fl = (FLUX_DIR, FLUX_FILES) if m == 'flux' else (ZIMG_DIR, ZIMG_FILES)
        return ['--diffusion-model', str(d / fl[0][0]), '--vae', str(d / fl[1][0]), '--llm', str(d / fl[2][0]),
                '--offload-to-cpu', '--vae-tiling', '--sampling-method', 'euler', '--diffusion-fa']
    a = ['-m', str(sd_model()), '--diffusion-fa']
    if CFG.get('gpu_q8'):
        a += ['--type', 'q8_0']
    taesd = GPU_DIR / 'taesd.safetensors'
    if taesd.exists():
        a += ['--taesd', str(taesd)]
    return a


def gpu_ready():
    return bool(sd_exe() and (sd_model() or flux_ready() or zimage_ready()))


def http_get_text(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'ButchiesKIStudio/' + VERSION})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode('utf-8', 'replace')


def find_asset(repo, ok):
    """Erstes passendes Release-Paket aus den letzten Releases. Ohne GitHub-API (die hat ein Abruf-Limit und lieferte HTTP 403):
    Release-Liste über die Atom-Seite, Dateien über die Release-Webseite; die API ist nur der Notnagel."""
    try:
        tags = re.findall(r'/releases/tag/([^"<\s]+)', http_get_text('https://github.com/%s/releases.atom' % repo))
        seen = []
        for t in tags:
            if t not in seen:
                seen.append(t)
        for tag in seen[:15]:
            page = http_get_text('https://github.com/%s/releases/expanded_assets/%s' % (repo, tag))
            for href in re.findall(r'href="([^"]+/releases/download/[^"]+)"', page):
                name = urllib.parse.unquote(href.rsplit('/', 1)[-1])
                if ok(name):
                    return {'name': name, 'browser_download_url': 'https://github.com' + href if href.startswith('/') else href}
    except (OSError, ValueError):
        pass
    try:
        for rel in http_get_json('https://api.github.com/repos/%s/releases?per_page=15' % repo):
            a = next((x for x in rel.get('assets', []) if ok(x['name'])), None)
            if a:
                return a
    except OSError as e:
        raise RuntimeError('GitHub ist gerade nicht erreichbar oder sperrt kurz (%s). Bitte in ein paar Minuten nochmal versuchen.' % e)
    return None


def gpu_setup(with_model=True):
    """stable-diffusion.cpp (Vulkan, läuft auf AMD/NVIDIA/Intel) + SD-Turbo-Modell auf diesen PC holen."""
    import zipfile
    GPU_DIR.mkdir(parents=True, exist_ok=True)
    gjob(2, 'Suche stable-diffusion.cpp für Windows (Vulkan) …')
    asset = find_asset('leejet/stable-diffusion.cpp', lambda n: re.search(r'win', n, re.I) and re.search(r'vulkan', n, re.I)
                       and re.search(r'x64', n, re.I) and n.endswith('.zip'))
    if not asset:
        raise RuntimeError('Kein Windows-Vulkan-Paket im neuesten stable-diffusion.cpp-Release gefunden')
    z = GPU_DIR / asset['name']
    fetch(asset['browser_download_url'], z, 3, 12, 'stable-diffusion.cpp')
    target = GPU_DIR / 'sd'
    if target.exists():
        import shutil
        shutil.rmtree(target, ignore_errors=True)
    with zipfile.ZipFile(z) as zf:
        zf.extractall(target)
    z.unlink()
    if not sd_exe():
        raise RuntimeError('sd-cli.exe nicht im Paket gefunden')
    if not with_model:
        return
    gjob(13, 'Suche Bildmodell (SD Turbo) …')
    info = http_get_json('https://huggingface.co/api/models/stabilityai/sd-turbo')
    names = [x.get('rfilename', '') for x in info.get('siblings', [])]
    pick = next((n for n in names if n.endswith('.safetensors') and '/' not in n and 'fp16' in n), None) or \
        next((n for n in names if n.endswith('.safetensors') and '/' not in n), None)
    if not pick:
        raise RuntimeError('SD-Turbo-Modell nicht gefunden')
    if not (GPU_DIR / pick).exists():
        fetch('https://huggingface.co/stabilityai/sd-turbo/resolve/main/' + pick, GPU_DIR / pick, 14, 99, 'Bildmodell')
    try:
        if not (GPU_DIR / 'taesd.safetensors').exists():
            gjob(97, 'Lade den Schnell-Dekoder (TAESD) …')
            fetch('https://huggingface.co/madebyollin/taesd/resolve/main/diffusion_pytorch_model.safetensors', GPU_DIR / 'taesd.safetensors', 97, 99, 'TAESD')
    except Exception:  # noqa: BLE001  – optional, ohne ihn geht es nur etwas langsamer
        pass
    gjob(100, 'Fertig – Bilder entstehen jetzt auf deiner Grafikkarte')


def flux_setup():
    """FLUX.2 klein 4B (Q4_K) + VAE + Qwen3-4B holen; stable-diffusion.cpp wird dafür auf die neueste Version gebracht."""
    FLUX_DIR.mkdir(parents=True, exist_ok=True)
    gpu_setup(with_model=False)
    n = len(FLUX_FILES)
    for i, (fn, url) in enumerate(FLUX_FILES):
        dest = FLUX_DIR / fn
        if not dest.exists():
            fetch(url, dest, 14 + 85 * i / n, 14 + 85 * (i + 1) / n, 'FLUX.2 klein: ' + fn)
    update_config(img_model='flux')
    gjob(100, 'Fertig – FLUX.2 klein ist jetzt das Bildmodell')


def zimage_setup():
    ZIMG_DIR.mkdir(parents=True, exist_ok=True)
    gpu_setup(with_model=False)
    n = len(ZIMG_FILES)
    for i, (fn, url) in enumerate(ZIMG_FILES):
        dest = ZIMG_DIR / fn
        if dest.exists():
            continue
        if fn.endswith('.gguf') and fn.startswith('z_image'):          # Dateiname der Quantisierung notfalls abwandeln
            for alt in (fn, fn.replace('Q4_K', 'Q4_0')):
                try:
                    fetch(url.replace(fn, alt), dest, 14 + 85 * i / n, 14 + 85 * (i + 1) / n, 'Z-Image: ' + alt)
                    break
                except Exception:  # noqa: BLE001
                    dest.unlink(missing_ok=True)
            else:
                raise RuntimeError('Z-Image-Modell konnte nicht geladen werden')
        else:
            fetch(url, dest, 14 + 85 * i / n, 14 + 85 * (i + 1) / n, 'Z-Image: ' + fn)
    update_config(img_model='zimage')
    gjob(100, 'Fertig – Z-Image Turbo ist jetzt das Bildmodell')


# ---------------------------------------------------------------- Schnell-KI (gpt-oss-20b auf dieser Grafikkarte, für den ganzen Haushalt)
FAST_DIR = HOME / 'schnell'
FAST_PORT = 8082
FAST = {'proc': None, 'registered': False, 'paused': False, 'hold': False, 'idle': False, 'last': 0.0}
FAST_IDLE = 600       # Sekunden ohne Anfrage, dann gibt die Schnell-KI Grafik- und Arbeitsspeicher frei


def fast_exe():
    hits = list((FAST_DIR / 'llama').rglob('llama-server.exe')) if (FAST_DIR / 'llama').exists() else []
    return hits[0] if hits else None


def fast_model():
    hits = list(FAST_DIR.glob('*.gguf')) if FAST_DIR.exists() else []
    return hits[0] if hits else None


def fast_running():
    return bool(FAST['proc'] and FAST['proc'].poll() is None)


def fast_state():
    return {'ready': bool(fast_exe() and fast_model()), 'running': fast_running(), 'paused': FAST['paused'], 'registered': FAST['registered'],
            'idle': FAST['idle']}


def fast_busy():
    """True, solange die Schnell-KI gerade rechnet (llama-server /slots)."""
    c = http.client.HTTPConnection('127.0.0.1', FAST_PORT, timeout=2)
    try:
        c.request('GET', '/slots', headers={'Authorization': 'Bearer ' + str(CFG.get('fast_key', ''))})
        r = c.getresponse()
        d = json.loads(r.read() or b'[]') if r.status == 200 else []
        return any(x.get('is_processing') for x in d if isinstance(x, dict))
    except Exception:  # noqa: BLE001
        return False
    finally:
        c.close()


def fast_wake():
    """Chat aus dem Windows-Programm: entladene Schnell-KI wieder laden (der Mini-PC rechnet, bis sie bereit ist)."""
    FAST['last'] = time.time()
    FAST['idle'] = False


def lan_ip():
    import socket
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('192.168.178.1', 9))
        return s.getsockname()[0]
    except OSError:
        return ''
    finally:
        s.close()


def fast_setup():
    import zipfile
    import shutil
    FAST_DIR.mkdir(parents=True, exist_ok=True)
    gjob(2, 'Suche llama.cpp für Windows (Vulkan) …')
    asset = find_asset('ggml-org/llama.cpp', lambda n: re.search(r'bin-win-vulkan-x64\.zip$', n))
    if not asset:
        raise RuntimeError('Kein Windows-Vulkan-Paket im neuesten llama.cpp-Release gefunden')
    z = FAST_DIR / asset['name']
    fetch(asset['browser_download_url'], z, 3, 8, 'llama.cpp')
    target = FAST_DIR / 'llama'
    shutil.rmtree(target, ignore_errors=True)
    with zipfile.ZipFile(z) as zf:
        zf.extractall(target)
    z.unlink()
    if not fast_exe():
        raise RuntimeError('llama-server.exe nicht im Paket gefunden')
    gjob(9, 'Suche gpt-oss-20b …')
    info = http_get_json('https://huggingface.co/api/models/ggml-org/gpt-oss-20b-GGUF')
    names = [x.get('rfilename', '') for x in info.get('siblings', [])]
    pick = next((n for n in names if n.endswith('.gguf') and '/' not in n and 'mxfp4' in n.lower()), None) or \
        next((n for n in names if n.endswith('.gguf') and '/' not in n), None)
    if not pick:
        raise RuntimeError('gpt-oss-20b nicht gefunden')
    if not (FAST_DIR / pick).exists():
        fetch('https://huggingface.co/ggml-org/gpt-oss-20b-GGUF/resolve/main/' + pick, FAST_DIR / pick, 10, 99, 'gpt-oss-20b')
    update_config(fast_on=True)
    gjob(100, 'Fertig – die Schnell-KI läuft jetzt auf deiner Grafikkarte')


def fast_start():
    import subprocess
    if fast_running() or not (fast_exe() and fast_model()):
        return
    if not CFG.get('fast_key'):
        update_config(fast_key=secrets.token_urlsafe(18))
    env = dict(os.environ)
    idx = gpu_device_index()
    if idx is not None:
        env['GGML_VK_VISIBLE_DEVICES'] = str(idx)
    exe = fast_exe()
    cmd = [str(exe), '-m', str(fast_model()), '--host', '0.0.0.0', '--port', str(FAST_PORT), '--api-key', CFG['fast_key'],
           '-ngl', '99', '--n-cpu-moe', '16', '-c', '16384', '--jinja', '--alias', 'schnell-ki']
    FAST['proc'] = subprocess.Popen(cmd, cwd=str(exe.parent), env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                    creationflags=0x08000000 if os.name == 'nt' else 0)
    FAST['registered'] = False
    FAST['last'] = time.time()
    event('Schnell-KI gestartet', 'ok')


def fast_stop(paused=False):
    p = FAST['proc']
    FAST['proc'] = None
    FAST['registered'] = False
    FAST['paused'] = paused
    if p and p.poll() is None:
        p.terminate()
        try:
            p.wait(10)
        except Exception:  # noqa: BLE001
            p.kill()
    try:
        mini_json('POST', '/api/helper', {'off': True})
    except Exception:  # noqa: BLE001
        pass


def fast_loop():
    """Hält die Schnell-KI an/aus (Schalter, Spiele-Pause) und meldet sie beim Mini-PC an."""
    while True:
        time.sleep(5)
        try:
            want = bool(CFG.get('fast_on')) and bool(fast_exe() and fast_model())
            gaming = game_running()
            if SDSRV.get('proc') and not GJOB['running'] and time.time() - SDSRV.get('last', 0) > SD_IDLE:
                sd_server_stop()                      # Bildmodell aus dem Grafikspeicher nehmen
                event('Bildmodell entladen – Grafikspeicher frei', 'ok')
            if fast_running() and fast_busy():
                FAST['last'] = time.time()
            if fast_running() and want and not gaming and time.time() - FAST['last'] > FAST_IDLE:
                fast_stop(paused=False)               # nichts zu tun -> Speicher freigeben
                FAST['idle'] = True
                event('Schnell-KI entladen (10 min nichts zu tun) – Speicher frei', 'ok')
            elif fast_running() and (not want or gaming):
                fast_stop(paused=gaming)
            elif want and not gaming and not FAST['hold'] and not FAST['idle'] and not fast_running():
                FAST['paused'] = False
                fast_start()
            elif not want:
                FAST['paused'] = False
            if fast_running() and not FAST['registered']:
                c = http.client.HTTPConnection('127.0.0.1', FAST_PORT, timeout=2)
                try:
                    c.request('GET', '/health')
                    ok = c.getresponse().status == 200
                except OSError:
                    ok = False
                finally:
                    c.close()
                ip = lan_ip()
                if ok and ip:
                    st, _ = mini_json('POST', '/api/helper', {'url': 'http://%s:%d' % (ip, FAST_PORT), 'key': CFG['fast_key'], 'name': socket_name()})
                    FAST['registered'] = st == 200
        except Exception:  # noqa: BLE001
            pass


JOB_H = [None]


def kill_children_with_me():
    """Windows-Job: alle Hilfsprogramme (KI, Musik, Bilder) enden automatisch mit dem Programm – auch bei Absturz/Update."""
    if os.name != 'nt':
        return
    try:
        import ctypes
        from ctypes import wintypes
        k = ctypes.windll.kernel32
        k.CreateJobObjectW.restype = wintypes.HANDLE
        h = k.CreateJobObjectW(None, None)

        class BASIC(ctypes.Structure):
            _fields_ = [('a', ctypes.c_int64), ('b', ctypes.c_int64), ('LimitFlags', wintypes.DWORD), ('c', ctypes.c_size_t), ('d', ctypes.c_size_t),
                        ('e', wintypes.DWORD), ('f', ctypes.c_size_t), ('g', wintypes.DWORD), ('h', wintypes.DWORD)]

        class IOC(ctypes.Structure):
            _fields_ = [('x%d' % i, ctypes.c_uint64) for i in range(6)]

        class EXT(ctypes.Structure):
            _fields_ = [('Basic', BASIC), ('Io', IOC), ('p', ctypes.c_size_t), ('j', ctypes.c_size_t), ('pm', ctypes.c_size_t), ('jm', ctypes.c_size_t)]

        info = EXT()
        info.Basic.LimitFlags = 0x2000          # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        k.SetInformationJobObject(h, 9, ctypes.byref(info), ctypes.sizeof(info))
        k.AssignProcessToJobObject(h, k.GetCurrentProcess())
        JOB_H[0] = h
    except Exception:  # noqa: BLE001
        pass


def kill_helpers():
    """Alle Programme aus dem Programmordner (KI-Server, yue/ace/sd) hart beenden."""
    if os.name != 'nt':
        return
    import subprocess
    try:
        ps = ("Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -and $_.ExecutablePath -like '%s*' -and $_.ProcessId -ne %d } "
              "| ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" % (str(HOME).replace("'", "''"), os.getpid()))
        subprocess.run(['powershell', '-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps], timeout=15, creationflags=0x08000000)
    except Exception:  # noqa: BLE001
        pass


def hard_exit():
    kill_helpers()
    sd_server_stop()
    try:
        p = FAST['proc']
        if p and p.poll() is None:
            p.kill()
    except Exception:  # noqa: BLE001
        pass
    os._exit(0)


def socket_name():
    import socket
    return socket.gethostname()[:40]


# ---------------------------------------------------------------- Musik (ACE-Step auf dieser Grafikkarte)
MUSIC_DIR = HOME / 'musik'
ACE_HF = 'Serveurperso/ACE-Step-1.5-GGUF'
ACE_FILES = ['acestep-5Hz-lm-1.7B-Q8_0.gguf', 'Qwen3-Embedding-0.6B-Q8_0.gguf', 'acestep-v15-turbo-Q8_0.gguf', 'vae-BF16.gguf']
ACE_ZIP = 'https://github.com/Butchies/Butchies-ki-studio/releases/download/acestep-win/acestep-win-vulkan-x64.zip'


def ace_exe(name):
    hits = list((MUSIC_DIR / 'bin').rglob(name + '.exe')) if (MUSIC_DIR / 'bin').exists() else []
    return hits[0] if hits else None


def music_ready():
    return bool(ace_exe('ace-lm') and ace_exe('ace-synth') and all((MUSIC_DIR / 'models' / f).exists() for f in ACE_FILES))


def music_setup():
    import zipfile
    import shutil
    MUSIC_DIR.mkdir(parents=True, exist_ok=True)
    gjob(2, 'Lade ACE-Step für Windows …')
    z = MUSIC_DIR / 'ace.zip'
    fetch(ACE_ZIP, z, 3, 8, 'ACE-Step')
    shutil.rmtree(MUSIC_DIR / 'bin', ignore_errors=True)
    with zipfile.ZipFile(z) as zf:
        zf.extractall(MUSIC_DIR / 'bin')
    z.unlink()
    if not (ace_exe('ace-lm') and ace_exe('ace-synth')):
        raise RuntimeError('ace-lm / ace-synth nicht im Paket gefunden')
    (MUSIC_DIR / 'models').mkdir(exist_ok=True)
    for i, fn in enumerate(ACE_FILES):
        dest = MUSIC_DIR / 'models' / fn
        if not dest.exists():
            fetch('https://huggingface.co/%s/resolve/main/%s' % (ACE_HF, fn), dest, 9 + 90 * i / len(ACE_FILES), 9 + 90 * (i + 1) / len(ACE_FILES), 'Musik-Modell')
    gjob(100, 'Fertig – Songs entstehen jetzt auf deiner Grafikkarte')


# ---------------------------------------------------------------- YuE2 (Gesangs-Songs, langsamer, dafür näher an Suno)
YUE_DIR = HOME / 'yue'
YUE_HF = 'Serveurperso/YuE2-GGUF'
YUE_QUANTS = {'Q8_0': 3.81, 'Q6_K': 2.94, 'Q5_K_M': 2.62}


def yue_files():
    q = CFG.get('yue_quant') if CFG.get('yue_quant') in YUE_QUANTS else 'Q8_0'
    return ['YuE2-3B-%s.gguf' % q, 'YuE2-Vae-F32.gguf']


YUE_FILES = ['YuE2-3B-Q8_0.gguf', 'YuE2-Vae-F32.gguf']
YUE_ZIP = 'https://github.com/Butchies/Butchies-ki-studio/releases/download/yue2-win/yue2-win-vulkan-x64.zip'


def yue_exe(name='yue-synth'):
    hits = list((YUE_DIR / 'bin').rglob(name + '.exe')) if (YUE_DIR / 'bin').exists() else []
    return hits[0] if hits else None


YUE_BUILD = 'kv1'           # Stand des gebauten YuE2 (kv1 = mit Speichergrenze YUE_KV_GB); bei neuerem Stand erscheint „Einrichten“ wieder


def yue_ready():
    try:
        if (YUE_DIR / 'bin' / 'build.txt').read_text().strip() != YUE_BUILD:
            return False
    except OSError:
        return False
    return bool(yue_exe() and all((YUE_DIR / 'models' / f).exists() for f in YUE_FILES))  # Grundausstattung; gewählte Größe wird beim Song bei Bedarf geladen


def yue_setup():
    import zipfile
    import shutil
    YUE_DIR.mkdir(parents=True, exist_ok=True)
    gjob(2, 'Lade YuE2 für Windows …')
    z = YUE_DIR / 'yue.zip'
    fetch(YUE_ZIP, z, 3, 6, 'YuE2')
    shutil.rmtree(YUE_DIR / 'bin', ignore_errors=True)
    with zipfile.ZipFile(z) as zf:
        zf.extractall(YUE_DIR / 'bin')
    z.unlink()
    if not yue_exe():
        raise RuntimeError('yue-synth nicht im Paket gefunden')
    (YUE_DIR / 'bin' / 'build.txt').write_text(YUE_BUILD)
    (YUE_DIR / 'models').mkdir(exist_ok=True)
    yf = yue_files()
    for i, fn in enumerate(yf):
        dest = YUE_DIR / 'models' / fn
        if not dest.exists():
            fetch('https://huggingface.co/%s/resolve/main/%s' % (YUE_HF, fn), dest, 7 + 92 * i / len(yf), 7 + 92 * (i + 1) / len(yf), 'YuE2-Modell')
    gjob(100, 'Fertig – YuE2 ist bereit (Songs dauern länger, klingen dafür mehr nach Gesang)')


def yue_lyrics(text):
    """Suno-Liedtext 1:1 in das YuE2-Format umwandeln (nach den YuE2-Anleitungen):
    - Abschnitts-Tags: [intro] [verse] [chorus] [bridge] [interlude] [outro]; Suno-Zusätze wie „- anthemic“ oder „1“ fallen weg
    - ein Abschnitt OHNE Textzeilen ist ein instrumentaler Teil (Break, Solo, Drop … werden zu einem leeren [interlude])
    - kein Text im Intro (sonst [verse]); Wiederholungen wie „(x2)“ oder ein leeres [Chorus] werden ausgeschrieben
    - Regieanweisungen wie „(pause)“ werden entfernt (sonst würden sie gesungen); Abschnitte mit mehr als 8 Zeilen werden geteilt (ca. 30 s je Abschnitt)
    - am Ende steht immer ein [outro], sonst findet YuE2 oft kein Ende"""
    mp = {'intro': 'intro', 'verse': 'verse', 'prechorus': 'verse', 'pre': 'verse', 'chorus': 'chorus', 'hook': 'chorus', 'postchorus': 'chorus', 'final': 'chorus',
          'refrain': 'chorus', 'strophe': 'verse', 'bridge': 'bridge', 'outro': 'outro', 'end': 'outro', 'ending': 'outro', 'interlude': 'interlude'}
    inst = ('instrumental', 'break', 'solo', 'drop', 'build', 'buildup', 'breakdown', 'inst', 'instrument', 'guitar', 'piano', 'synth', 'theme', 'riser', 'transition')
    direction = re.compile(r'\b(pause|key change|fade|beat|instrumental|whisper|spoken|silence|applause|sfx|drop|build|solo|riser|music|synth|guitar|piano|drums?)\b', re.I)
    secs = []                       # [Tag, Zeilen, instrumental?]
    for line in str(text or '').replace('\r', '').split('\n'):
        m = re.match(r'^\s*\[([^\]]*)\]\s*$', line)
        if m:
            word = re.sub(r'[^a-z]', '', re.split(r'[\s\-:,(]+', m.group(1).strip().lower() or 'verse')[0])
            if word in mp:
                secs.append([mp[word], [], False])
            elif word in inst:
                secs.append(['interlude', [], True])
            else:
                secs.append(['verse', [], False])
            continue
        if not secs:
            if not line.strip():
                continue
            secs.append(['verse', [], False])
        ln = line.strip()
        if not ln or secs[-1][2]:
            continue
        pm = re.match(r'^\((.*)\)$', ln)
        if pm and direction.search(pm.group(1)):          # Regieanweisung in Klammern
            continue
        mult = re.search(r'\s*[\(\[]?\s*(?:x|×)\s*(\d)\s*[\)\]]?\s*$', ln, re.I)
        if mult:
            ln, k = ln[:mult.start()].rstrip(), max(1, min(4, int(mult.group(1))))
        else:
            k = 1
        secs[-1][1].extend([ln] * k)
    if not secs:
        return ''
    # Intro mit Text ist instabil: als verse schreiben
    for sec in secs:
        if sec[0] == 'intro' and sec[1]:
            sec[0] = 'verse'
    # leere Wiederholungen ([Chorus] ohne Zeilen) ausschreiben – nur für verse/chorus/bridge, die schon einmal mit Text da waren
    seen = {}
    for sec in secs:
        if sec[0] in ('verse', 'chorus', 'bridge'):
            if sec[1]:
                seen[sec[0]] = list(sec[1])
            elif sec[0] in seen:
                sec[1] = list(seen[sec[0]])
    for i, sec in enumerate(secs):
        if sec[2]:                  # wortloser Teil: am Anfang intro, am Ende outro, sonst interlude
            sec[0] = 'intro' if i == 0 else 'outro' if i == len(secs) - 1 else 'interlude'
    # lange Abschnitte teilen (ca. 30 s Gesang je Abschnitt)
    out = []
    for t, l, ins in secs:
        if len(l) > 8:
            n = -(-len(l) // 6)
            size = -(-len(l) // n)
            for k in range(0, len(l), size):
                out.append([t, l[k:k + size], ins])
        else:
            out.append([t, l, ins])
    if not any(x[0] == 'outro' for x in out):
        chorus = next((x[1] for x in reversed(out) if x[0] == 'chorus' and x[1]), None)
        out.append(['outro', chorus[-2:] if chorus else [], False])
    return '\n\n'.join('[%s]\n%s' % (t, '\n'.join(l)) if l else '[%s]' % t for t, l, _ in out)


def yue_need_seconds(lyrics):
    """Grobe Länge, die YuE2 für diese Abschnitte braucht (ca. 30 s je Abschnitt mit Text, 15 s je wortlosem Abschnitt)."""
    total = 0
    for block in re.split(r'\n\s*\n', str(lyrics or '').strip()):
        total += 30 if len([x for x in block.split('\n')[1:] if x.strip()]) else 15
    return total


def yue_real_progress(path, since):
    """Echter Stand aus dem Protokoll: (Prozent, Text) – Plan 5–14 %, Gesang 15–88 %, Rest bis 92 %. None = noch nichts Lesbares."""
    try:
        with open(path, 'rb') as f:
            f.seek(0, 2)
            f.seek(max(0, f.tell() - 6000))
            txt = f.read().decode('utf-8', 'replace')
    except OSError:
        return None
    pos = max(txt.rfind('Semantic prefill'), txt.rfind('== yue-synth'))
    seg = txt[pos:] if pos >= 0 else txt
    m = re.findall(r'\[AR\] Semantic (\d+)/(\d+)', seg)
    if m:
        n, t = int(m[-1][0]), max(1, int(m[-1][1]))
        if n >= t:
            return 88, 'Gesang fertig (%d Schritte) – rechne den Klang und masteriere …' % t
        return 15 + 73 * n / t, 'Gesang: %d von %d Schritten gemacht, noch %d' % (n, t, t - n)
    if '[AR] Semantic' in seg or 'Semantic prefill' in seg:
        return 14, 'Bereite den Gesang vor …'
    m = re.findall(r'\[AR\] Score (\d+)/(\d+)', seg)
    if m:
        n, t = int(m[-1][0]), max(1, int(m[-1][1]))
        return 5 + 9 * min(1.0, n / t), 'Plane den Song: %d von bis zu %d Schritten' % (n, t)
    return None


def yue_song(caption, lyrics, duration, language, opts):
    import subprocess
    import tempfile
    if game_running():
        raise RuntimeError('Ein Spiel läuft im Vollbild – die Grafikkarte pausiert.')
    FAST['hold'] = True
    fast_stop(paused=False)
    t0 = time.time()
    try:
        with tempfile.TemporaryDirectory(prefix='yue-', dir=str(YUE_DIR)) as work:
            ylyr = '[Instrumental]' if opts.get('instrumental') else yue_lyrics(lyrics)
            dur = float(duration)
            if not opts.get('instrumental'):         # reicht die Länge nicht für alle Abschnitte, wird das Ende abgeschnitten – deshalb mindestens so lang wie nötig
                dur = float(min(360, max(dur, yue_need_seconds(ylyr))))
            req = {'style': caption, 'lyrics': ylyr, 'duration': dur,
                   'cot': 'full', 'output_format': 'wav24', 'peak_clip': 10}
            if opts.get('seed') not in (None, '', 0):
                req['seed'] = int(opts['seed'])
            if opts.get('weird') not in (None, '') and int(opts['weird']) != 50:       # Experimentierfreude -> Temperatur
                w = int(opts['weird']) / 100.0
                req['abc_sampling'] = {'temperature': round(0.4 + 0.6 * w, 2)}
                req['semantic_sampling'] = {'temperature': round(0.6 + 0.8 * w, 2)}
            if opts.get('influence') not in (None, '') and int(opts['influence']) != 50:   # Stil-Treue -> Führung
                req['cfg_scale'] = round(1.0 + 1.0 * int(opts['influence']) / 100.0, 2)
            rq = os.path.join(work, 'request.json')
            with open(rq, 'w', encoding='utf-8') as f:
                json.dump(req, f, ensure_ascii=False)
            env = dict(os.environ)
            yw = str(CFG.get('yue_where', 'pc'))
            idx = int(yw) if yw.isdigit() else gpu_device_index()
            if idx is not None:
                env['GGML_VK_VISIBLE_DEVICES'] = str(idx)
            out = os.path.join(work, 'song.wav')
            gjob(5, 'YuE2 plant und singt den Song (dauert einige Minuten) …')
            lg = open(str(HOME / 'musik.log'), 'ab')
            lg.write(('\n== yue-synth  Grafikkarte Vulkan-Nr. %s ==\n' % idx).encode())
            if str(CFG.get('yue_mem', 'auto')) == 'auto':
                gb = yue_vram_gb(idx) if idx is not None else 6.0
                lg.write(('Grafikspeicher automatisch erkannt: %.1f GB\n' % gb).encode())
            else:
                try: gb = float(CFG.get('yue_mem') or 6)
                except Exception: gb = 6.0
            # Platzbedarf = Plan (bis 4096) + Liedtext + Gesangs-Token (ca. 50 je Sekunde) + Reserve – nicht mehr (Messung: 180 s ≈ 14,5 k Token statt 24,5 k)
            need = int(4096 + len(ylyr) / 2.0 + float(dur) * 50 + 1536)
            seq = max(8192, min(24576, (need + 1023) // 1024 * 1024))
            kv_gb = max(0.3, gb - YUE_QUANTS.get(CFG.get('yue_quant'), 3.81) - 0.6 - 0.8)                               # Grenze minus Modell (ca. 4,4 GB) und Rechenpuffer (ca. 0,8 GB)
            if CFG.get('yue_ram'):                                          # nur wenn der Nutzer es will (experimentell, stürzt auf manchen Karten ab)
                env['YUE_KV_GB'] = '%.2f' % kv_gb
            lg.write(('YuE2 Grafikspeicher-Grenze %.1f GB -> Zwischenspeicher bis %.1f GB auf der Grafikkarte, Rest im RAM; --max-seq %d\n' % (gb, kv_gb, seq)).encode())
            yf = yue_files()
            mp = YUE_DIR / 'models' / yf[0]
            if not mp.exists():                                              # gewählte Modellgröße noch nicht geladen
                gjob(3, 'Lade YuE2-Modell %s …' % yf[0])
                fetch('https://huggingface.co/%s/resolve/main/%s' % (YUE_HF, yf[0]), mp, 3, 5, 'YuE2-Modell')
            base = [str(yue_exe()), '--model', str(mp), '--vae', str(YUE_DIR / 'models' / yf[1]),
                    '--request', rq, '--out', out]
            ts = time.time()
            # 1) mit Grenze (Überschuss im RAM)  2) ohne Grenze, gleicher Kontext (Windows lagert selbst aus)  3) ohne Grenze, voller Kontext
            attempts = [(['--max-seq', str(seq)], True), (['--max-seq', str(seq)], False), (['--max-seq', '24576'], False)]
            if not CFG.get('yue_ram'):
                attempts = attempts[1:]
            for n, (extra, capped) in enumerate(attempts):
                env_try = dict(env)
                if not capped:
                    env_try.pop('YUE_KV_GB', None)
                if n:
                    lg.write(('\n== Wiederholung %d (%s, %s) ==\n' % (n, ' '.join(extra), 'mit RAM-Grenze' if capped else 'ohne RAM-Grenze')).encode())
                p = track(subprocess.Popen(base + extra, cwd=work, env=env_try, stdout=lg, stderr=subprocess.STDOUT,
                                           creationflags=0x08000000 if os.name == 'nt' else 0))
                while p.poll() is None:
                    rp = yue_real_progress(str(HOME / 'musik.log'), ts)
                    if rp:
                        gjob(rp[0], rp[1] if not n else 'Versuch %d: %s' % (n + 1, rp[1]))
                    else:
                        gjob(5 + 85 * (1 - 2.718 ** (-(time.time() - ts) / max(120.0, float(duration) * 3))), 'YuE2 startet …' if not n else 'YuE2 versucht es noch einmal (Versuch %d) …' % (n + 1))
                    time.sleep(1)
                if GJOB.get('cancel'):
                    lg.close()
                    raise RuntimeError('Abgebrochen.')
                if not p.returncode or os.path.exists(out):
                    break
            lg.close()
            if p.returncode:
                raise RuntimeError('YuE2 ist mit Fehler %s beendet (Protokoll: %s)' % (p.returncode, HOME / 'musik.log'))
            wav = next((os.path.join(work, f) for f in sorted(os.listdir(work)) if f.lower().endswith('.wav')), None)
            if not wav:
                raise RuntimeError('YuE2 hat keine Audiodatei erzeugt')
            gjob(92, 'Schicke den Song zum Mini-PC (Mastering) …')
            gname = next((g['name'] for g in (GPUS[0] or []) if g.get('index') == gpu_device_index()), 'Grafikkarte') + ' (YuE2)'
            meta = {'caption': caption, 'lyrics': lyrics, 'title': opts.get('title', ''), 'duration': duration, 'seconds': round(time.time() - t0), 'gpu': gname, 'engine': 'yue'}
            with open(wav, 'rb') as f:
                body = f.read()
            conn, resp = mini_request('POST', '/api/music/import', body, {
                'Content-Type': 'application/octet-stream', 'X-Song': base64.b64encode(json.dumps(meta).encode()).decode()}, 600)
            try:
                raw = resp.read()
                if resp.status != 200:
                    raise RuntimeError('Mini-PC hat den Song nicht angenommen: ' + raw[:200].decode('utf-8', 'replace'))
            finally:
                conn.close()
        gjob(100, 'Fertig in %d s auf %s' % (time.time() - t0, gname))
        return 'ok'
    finally:
        FAST['hold'] = False



def music_song(caption, lyrics, duration, language, opts):
    import subprocess
    import tempfile
    if game_running():
        raise RuntimeError('Ein Spiel läuft im Vollbild – die Grafikkarte pausiert. Der Song kann auf dem Mini-PC entstehen.')
    FAST['hold'] = True               # Schnell-KI macht Platz im Grafikspeicher
    fast_stop(paused=False)
    t0 = time.time()
    try:
        with tempfile.TemporaryDirectory(prefix='song-', dir=str(MUSIC_DIR)) as work:
            req = {'caption': caption, 'lyrics': '[Instrumental]' if opts.get('instrumental') else lyrics, 'duration': float(duration),
                   'output_format': 'wav24', 'peak_clip': 10}
            if language:
                req['vocal_language'] = language
            for k_in, k_out in (('bpm', 'bpm'), ('key', 'keyscale'), ('timesig', 'timesignature'), ('seed', 'seed')):
                if opts.get(k_in) not in (None, '', 0):
                    req[k_out] = opts[k_in]
            r0 = os.path.join(work, 'request.json')
            with open(r0, 'w', encoding='utf-8') as f:
                json.dump(req, f, ensure_ascii=False)
            env = dict(os.environ)
            idx = int(opts['device']) if str(opts.get('device', '')).isdigit() else gpu_device_index()
            if idx is not None:
                env['GGML_VK_VISIBLE_DEVICES'] = str(idx)
            if str(opts.get('device', '')) == 'cpu':          # Test nur mit dem Prozessor
                env['GGML_VK_VISIBLE_DEVICES'] = '-1'
            steps = [(5, 40, 'Plane Melodie und Text …', 'ace-lm', r0), (40, 90, 'Singe und spiele den Song ein …', 'ace-synth', os.path.join(work, 'request0.json'))]
            for a, b, label, exe, rq in steps:
                gjob(a, label)
                lg = open(str(HOME / 'musik.log'), 'ab')
                lg.write(('\n== %s  Grafikkarte Vulkan-Nr. %s ==\n' % (exe, idx)).encode())
                p = track(subprocess.Popen([str(ace_exe(exe)), '--models', str(MUSIC_DIR / 'models'), '--request', rq], cwd=work, env=env,
                                           stdout=lg, stderr=subprocess.STDOUT, creationflags=0x08000000 if os.name == 'nt' else 0))
                ts = time.time()
                while p.poll() is None:
                    gjob(a + (b - a) * (1 - 2.718 ** (-(time.time() - ts) / max(20.0, float(duration) / 3))), label)
                    time.sleep(1)
                lg.close()
                if GJOB.get('cancel'):
                    raise RuntimeError('Abgebrochen.')
                if p.returncode:
                    raise RuntimeError('ACE-Step ist mit Fehler %s beendet (Protokoll: %s)' % (p.returncode, HOME / 'musik.log'))
            wav = next((os.path.join(work, f) for f in sorted(os.listdir(work)) if f.endswith('.wav')), None)
            if not wav:
                raise RuntimeError('ACE-Step hat keine Audiodatei erzeugt')
            gjob(92, 'Schicke den Song zum Mini-PC (Mastering) …')
            gname = next((g['name'] for g in (GPUS[0] or []) if g.get('index') == gpu_device_index()), 'Grafikkarte')
            meta = {'caption': caption, 'lyrics': lyrics, 'title': opts.get('title', ''), 'duration': duration,
                    'seconds': round(time.time() - t0), 'gpu': gname}
            with open(wav, 'rb') as f:
                body = f.read()
            conn, resp = mini_request('POST', '/api/music/import', body, {
                'Content-Type': 'application/octet-stream', 'X-Song': base64.b64encode(json.dumps(meta).encode()).decode()}, 600)
            try:
                raw = resp.read()
                if resp.status != 200:
                    raise RuntimeError('Mini-PC hat den Song nicht angenommen: ' + raw[:200].decode('utf-8', 'replace'))
            finally:
                conn.close()
        gjob(100, 'Fertig in %d s auf %s' % (time.time() - t0, gname))
        return 'ok'
    finally:
        FAST['hold'] = False


VKDEV = {}


def vk_devices(exe):
    """Die Vulkan-Nummern, wie das KI-Programm sie selbst sieht (die Nummern aus Windows stimmen oft nicht damit überein)."""
    import subprocess
    key = str(exe)
    if key in VKDEV:
        return VKDEV[key]
    devs = []
    try:
        out = subprocess.run([str(exe), '--models', str(MUSIC_DIR / 'models'), '--request', str(HOME / 'none.json')], capture_output=True, text=True,
                             timeout=25, creationflags=0x08000000 if os.name == 'nt' else 0)
        txt = (out.stdout or '') + (out.stderr or '')
        for m in re.finditer(r'ggml_vulkan:\s*(\d+)\s*=\s*(.+?)\s*\(.*?uma:\s*(\d)', txt):
            devs.append({'index': int(m.group(1)), 'name': m.group(2).strip(), 'uma': m.group(3) == '1'})
    except Exception:  # noqa: BLE001
        pass
    if devs:
        VKDEV[key] = devs
    return devs


VRAMS = []


def real_vram_list():
    """Echter Grafikspeicher je Karte aus der Windows-Registrierung (AdapterRAM kennt nur 32 Bit = höchstens 4 GB, das stimmt bei 8-GB-Karten nicht)."""
    if VRAMS:
        return VRAMS
    import subprocess
    try:
        ps = ("Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}\\0*' -ErrorAction SilentlyContinue | "
              "Where-Object { $_.'HardwareInformation.qwMemorySize' } | ForEach-Object { [pscustomobject]@{ n = $_.DriverDesc; b = [int64]$_.'HardwareInformation.qwMemorySize' } } | ConvertTo-Json")
        out = subprocess.run(['powershell', '-NoProfile', '-Command', ps], capture_output=True, text=True, timeout=25, creationflags=0x08000000 if os.name == 'nt' else 0).stdout
        j = json.loads(out or '[]')
        for g in (j if isinstance(j, list) else [j]):
            VRAMS.append({'name': g.get('n') or '', 'gb': round(int(g.get('b') or 0) / 1073741824, 1)})
    except Exception:  # noqa: BLE001
        pass
    return VRAMS


def yue_vram_gb(idx):
    """Grafikspeicher der Karte, auf der YuE2 rechnet (Vulkan-Nr. -> Name -> Registrierung). Unbekannt oder Prozessor-Grafik: 6 GB."""
    try:
        exe = ace_exe('ace-lm') or fast_exe()
        devs = vk_devices(exe) if exe else []
        name = next((d['name'] for d in devs if d['index'] == idx and not d['uma']), '')
        if name:
            for g in real_vram_list():
                if g['name'] and (g['name'].lower() in name.lower() or name.lower() in g['name'].lower()) and g['gb'] >= 2:
                    return g['gb']
    except Exception:  # noqa: BLE001
        pass
    return 8.0


def gpu_device_index():
    """Welche Grafikkarte rechnet: Einstellung 'auto' = die stärkste echte Karte (RX 7000), sonst die gewählte Nummer.
    Die Nummer kommt aus Vulkan selbst; nur wenn das nicht geht, aus der Windows-Liste."""
    sel = str(CFG.get('gpu_device', 'auto'))
    if sel.isdigit():
        return int(sel)
    gl = GPUS[0] or []
    ded = [g['name'] for g in gl if g.get('dedicated')]
    exe = ace_exe('ace-lm') or fast_exe()
    if exe:
        devs = vk_devices(exe)
        pick = next((d for d in devs if any(n.lower() in d['name'].lower() or d['name'].lower() in n.lower() for n in ded)), None) or next((d for d in devs if not d['uma']), None)
        if pick:
            return pick['index']
    best = sorted((g for g in gl if g.get('dedicated')), key=lambda g: -g.get('ram', 0))
    return best[0]['index'] if best else None


def game_running():
    """True, wenn gerade ein Programm im Vollbild läuft (Spiel) – dann rechnet die Grafikkarte nicht."""
    if os.name != 'nt' or not CFG.get('gpu_pause_games', True):
        return False
    try:
        import ctypes
        from ctypes import wintypes
        u = ctypes.windll.user32
        hw = u.GetForegroundWindow()
        if not hw or hw == u.GetDesktopWindow() or hw == u.GetShellWindow():
            return False
        r = wintypes.RECT()
        u.GetWindowRect(hw, ctypes.byref(r))
        if (r.right - r.left) < u.GetSystemMetrics(0) or (r.bottom - r.top) < u.GetSystemMetrics(1):
            return False
        if u.GetWindowLongW(hw, -16) & 0xC00000:      # Fenster mit Titelleiste (z. B. maximierter Browser) ist kein Spiel
            return False
        pid = wintypes.DWORD()
        u.GetWindowThreadProcessId(hw, ctypes.byref(pid))
        return pid.value != os.getpid()
    except Exception:  # noqa: BLE001
        return False


SDSRV = {'proc': None, 'port': 8790, 'dev': None, 'last': 0.0}
SD_IDLE = 60          # Sekunden ohne neues Bild, dann wird das Bildmodell aus dem Grafikspeicher entladen


def sd_server_stop():
    p = SDSRV.get('proc')
    if p and p.poll() is None:
        try:
            p.terminate()
            p.wait(10)
        except Exception:  # noqa: BLE001
            try:
                p.kill()
            except Exception:  # noqa: BLE001
                pass
    SDSRV['proc'] = None


def sd_server_image(prompt, width, height, steps, out, idx):
    """Schneller Weg: dauerhaft laufender sd-server (Modell bleibt geladen). Gibt True bei Erfolg zurück."""
    import subprocess, urllib.request, base64
    exe = None
    for h in (GPU_DIR / 'sd').rglob('sd-server*') if (GPU_DIR / 'sd').exists() else []:
        if h.is_file() and h.suffix.lower() in ('.exe', ''):
            exe = h
            break
    if not exe or game_running():
        return False
    try:
        p = SDSRV.get('proc')
        key = (idx, bool(CFG.get('gpu_q8')), cur_model())
        SDSRV['last'] = time.time()
        if not p or p.poll() is not None or SDSRV['dev'] != key:
            sd_server_stop()
            env = dict(os.environ)
            if idx is not None:
                env['GGML_VK_VISIBLE_DEVICES'] = str(idx)
            cmd = [str(exe)] + img_model_args() + ['--listen-port', str(SDSRV['port']), '--listen-ip', '127.0.0.1']
            SDSRV['proc'] = subprocess.Popen(cmd, cwd=str(exe.parent), env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                             creationflags=0x08000000 if os.name == 'nt' else 0)
            SDSRV['dev'] = key
            for _ in range(120):
                time.sleep(1)
                if SDSRV['proc'].poll() is not None:
                    return False
                try:
                    urllib.request.urlopen('http://127.0.0.1:%d/' % SDSRV['port'], timeout=2)
                    break
                except urllib.error.HTTPError:
                    break
                except Exception:  # noqa: BLE001
                    continue
        body = json.dumps({'prompt': '%s<sd_cpp_extra_args>{"steps": %d, "cfg_scale": 1.0}</sd_cpp_extra_args>' % (prompt, steps),
                           'size': '%dx%d' % (width, height), 'n': 1, 'response_format': 'b64_json'}).encode()
        req = urllib.request.Request('http://127.0.0.1:%d/v1/images/generations' % SDSRV['port'], body, {'Content-Type': 'application/json'})
        r = json.load(urllib.request.urlopen(req, timeout=600))
        out.write_bytes(base64.b64decode(r['data'][0]['b64_json']))
        SDSRV['last'] = time.time()
        return out.exists()
    except Exception:  # noqa: BLE001
        sd_server_stop()
        return False


def png_size(path):
    try:
        with open(path, 'rb') as f:
            h = f.read(24)
        return int.from_bytes(h[16:20], 'big'), int.from_bytes(h[20:24], 'big')
    except OSError:
        return 0, 0


def img_safe(name):
    f = (IMG_DIR / str(name)).resolve()
    return f if IMG_DIR.resolve() in f.parents and f.is_file() else None


def img_meta_path(name):
    return IMG_DIR / (Path(name).stem + '.json')


def img_meta_get(name):
    try:
        return json.loads(img_meta_path(name).read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return {}


def img_meta_set(name, **kw):
    m = img_meta_get(name)
    m.update(kw)
    img_meta_path(name).write_text(json.dumps(m, ensure_ascii=False), encoding='utf-8')
    return m


def img_dir_bytes():
    return sum(f.stat().st_size for f in IMG_DIR.glob('*') if f.is_file()) if IMG_DIR.exists() else 0


def img_trim(keep=''):
    """Bibliothek auf die eingestellte Größe (Standard 50 GB) begrenzen: älteste Bilder zuerst weg, Favoriten bleiben."""
    try:
        limit = float(CFG.get('img_max_gb') or 50) * 1e9
    except (TypeError, ValueError):
        limit = 50e9
    if img_dir_bytes() <= limit:
        return
    pics = sorted((f for f in IMG_DIR.glob('*.png') if f.name != keep and not img_meta_get(f.name).get('fav')), key=lambda f: f.stat().st_mtime)
    for f in pics:
        if img_dir_bytes() <= limit:
            break
        for g in (f, img_meta_path(f.name)):
            try:
                g.unlink()
            except OSError:
                pass


def img_list():
    out = []
    for f in sorted(IMG_DIR.glob('*.png'), key=lambda x: -x.stat().st_mtime) if IMG_DIR.exists() else []:
        m = img_meta_get(f.name)
        out.append({'name': f.name, 'bytes': f.stat().st_size, 'created': f.stat().st_mtime, 'prompt': m.get('prompt', ''), 'model': m.get('model', ''),
                    'note': m.get('note', ''), 'fav': bool(m.get('fav')), 'w': m.get('w', 0), 'h': m.get('h', 0), 'parent': m.get('parent', '')})
    return {'images': out, 'bytes': img_dir_bytes(), 'limit': float(CFG.get('img_max_gb') or 50) * 1e9, 'folder': str(IMG_DIR)}


def img_label():
    return {'flux': 'FLUX.2 klein 4B', 'zimage': 'Z-Image Turbo', 'sd': 'SD Turbo'}[cur_model()]


def gpu_image(prompt, width=512, height=512, steps=4, ref=''):
    import subprocess
    IMG_DIR.mkdir(parents=True, exist_ok=True)
    name = time.strftime('bild-%Y%m%d-%H%M%S-') + secrets.token_hex(3) + '.png'
    out = IMG_DIR / name
    exe = sd_exe()
    if game_running():
        raise RuntimeError('Ein Spiel läuft im Vollbild – die Grafikkarte pausiert. Das Bild kann der Mini-PC malen.')
    model = cur_model()
    refp = img_safe(ref) if ref else None
    if ref and model != 'flux':
        raise RuntimeError('Bilder bearbeiten geht mit FLUX.2 klein: in den Einstellungen „FLUX.2 einrichten“ und als Bildmodell wählen.')
    if ref and not refp:
        raise RuntimeError('Das Ausgangsbild wurde nicht gefunden.')
    if refp:
        rw, rh = png_size(refp)
        if rw and rh:
            sc = min(1.0, 1024.0 / max(rw, rh))
            width, height = max(256, int(rw * sc) // 64 * 64), max(256, int(rh * sc) // 64 * 64)
    elif model in ('flux', 'zimage') and width <= 512 and height <= 512:
        width, height = width * 3 // 2 // 64 * 64, height * 3 // 2 // 64 * 64      # größere Modelle: 768 statt 512
    steps = {'flux': 4, 'zimage': 8}.get(model, steps)
    gjob(5, 'Grafikkarte malt …' if not refp else 'Grafikkarte bearbeitet das Bild …')
    env = dict(os.environ)
    idx = gpu_device_index()
    if idx is not None:
        env['GGML_VK_VISIBLE_DEVICES'] = str(idx)
    t0 = time.time()
    done = False
    if not refp and sd_server_image(prompt, width, height, steps, out, idx):
        done = True
    if not done:
        extra = ['-r', str(refp)] if refp else []
        p = track(subprocess.Popen([str(exe)] + img_model_args() + ['-p', prompt, '-W', str(width), '-H', str(height),
                                   '--steps', str(steps), '--cfg-scale', '1.0'] + extra + ['-o', str(out)], cwd=str(exe.parent), env=env,
                                   stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, creationflags=0x08000000 if os.name == 'nt' else 0))
        tail = []
        for line in p.stdout:
            tail = (tail + [line])[-20:]
            m = re.search(r'(\d+)/(\d+)', line)
            if m and int(m.group(2)):
                gjob(10 + 85 * int(m.group(1)) / int(m.group(2)), 'Grafikkarte malt …')
        p.wait()
        if not out.exists():
            raise RuntimeError('Bild fehlgeschlagen: ' + ''.join(tail)[-300:])
    w, h = png_size(out)
    img_meta_set(name, prompt=prompt, model=img_label(), w=w, h=h, seconds=round(time.time() - t0, 1), parent=ref or '')
    img_trim(keep=name)
    g = [x for x in (GPUS[0] or []) if x.get('index') == idx]
    gjob(100, 'Fertig in %.1f s auf %s (%s)' % (time.time() - t0, g[0]['name'] if g else 'der Grafikkarte', img_label()))
    return name


def gpu_upscale(name):
    """ESRGAN: Bild 4× größer (stable-diffusion.cpp)."""
    import subprocess
    src = img_safe(name)
    exe = sd_exe()
    if not src or not exe:
        raise RuntimeError('Bild oder Bildprogramm nicht gefunden')
    if not ESRGAN_FILE.exists():
        gjob(3, 'Lade den Hochskalierer (ESRGAN, ca. 18 MB) …')
        fetch(ESRGAN_URL, ESRGAN_FILE, 3, 10, 'ESRGAN')
    new = Path(name).stem + '-gross.png'
    out = IMG_DIR / new
    gjob(15, 'Skaliere hoch …')
    env = dict(os.environ)
    idx = gpu_device_index()
    if idx is not None:
        env['GGML_VK_VISIBLE_DEVICES'] = str(idx)
    r = subprocess.run([str(exe), '-M', 'upscale', '--upscale-model', str(ESRGAN_FILE), '-i', str(src), '-o', str(out)], cwd=str(exe.parent), env=env,
                       capture_output=True, text=True, timeout=900, creationflags=0x08000000 if os.name == 'nt' else 0)
    if not out.exists():
        raise RuntimeError('Hochskalieren fehlgeschlagen: ' + (r.stdout + r.stderr)[-300:])
    w, h = png_size(out)
    m = img_meta_get(name)
    img_meta_set(new, prompt=m.get('prompt', ''), model='ESRGAN 4×', w=w, h=h, parent=name)
    img_trim(keep=new)
    gjob(100, 'Fertig: %d × %d Pixel' % (w, h))
    return new


# ---------------------------------------------------------------- Optimierer für diesen PC (feste Aktionen, Backup vor jeder Änderung)
OPT_DIR = HOME / 'backups'
OPT_KEYS = ('gpu_images', 'gpu_music', 'gpu_q8', 'gpu_pause_games', 'auto_update', 'gpu_device', 'fast_on')
SCHEME_MAX = '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c'


def opt_power_scheme():
    if os.name != 'nt':
        return '', ''
    try:
        import subprocess
        out = subprocess.run(['powercfg', '/getactivescheme'], capture_output=True, text=True, timeout=10, creationflags=0x08000000).stdout
        m = re.search(r'([0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})\s*\(([^)]*)\)', out)
        return (m.group(1).lower(), m.group(2)) if m else ('', '')
    except Exception:  # noqa: BLE001
        return '', ''


def opt_ram_gb():
    try:
        class MS(ctypes.Structure):
            _fields_ = [('l', ctypes.c_ulong), ('m', ctypes.c_ulong), ('t', ctypes.c_ulonglong), ('a', ctypes.c_ulonglong),
                        ('pt', ctypes.c_ulonglong), ('pa', ctypes.c_ulonglong), ('vt', ctypes.c_ulonglong), ('va', ctypes.c_ulonglong), ('e', ctypes.c_ulonglong)]
        ms = MS()
        ms.l = ctypes.sizeof(MS)
        ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(ms))
        return round(ms.t / 1e9, 1), round(ms.a / 1e9, 1)
    except Exception:  # noqa: BLE001
        return 0.0, 0.0


def opt_scan():
    import platform
    guid, pname = opt_power_scheme()
    total, free = opt_ram_gb()
    gl = (GPUS[0] or [])
    hw = {'cpu': platform.processor() or platform.machine(), 'cores': os.cpu_count() or 0, 'ram_gb': total, 'ram_free_gb': free,
          'gpus': [g['name'] for g in gl], 'power_plan': pname or 'unbekannt', 'gpu_ready': gpu_ready(),
          'gpu_tasks': {'bilder': bool(gpu_ready() and CFG.get('gpu_images', True)), 'musik': bool(music_ready() and CFG.get('gpu_music', True)),
                        'schnell_ki': bool(fast_state()['ready'] and CFG.get('fast_on')), 'schnell_ki_laeuft': bool(fast_state()['running'])}}
    f = []

    def add(fid, title, detail, cur, tgt, kind, key, value, rec=True, risk='niedrig'):
        f.append({'id': fid, 'title': title, 'detail': detail, 'current': str(cur), 'target': str(tgt), 'kind': kind, 'key': key, 'value': value,
                  'recommended': rec, 'risk': risk})
    if os.name == 'nt' and guid and guid != SCHEME_MAX and not re.search(r'h[oö]chst|high|ultimate|hochleistung', pname, re.I):
        add('power', 'Energiesparplan „Höchstleistung“', 'Im Energiesparmodus takten Prozessor und Grafikkarte herunter – Bilder, Songs und Schnell-KI werden langsamer.', pname, 'Höchstleistung', 'power', 'power', SCHEME_MAX)
    if gpu_ready() and not CFG.get('gpu_images', True):
        add('gpu_images', 'Bilder auf der Grafikkarte', 'Die Grafikkarte ist eingerichtet, wird für Bilder aber nicht genutzt.', 'aus', 'an', 'config', 'gpu_images', True)
    if os.name == 'nt' and not CFG.get('gpu_pause_games', True):
        add('gpu_pause_games', 'Bei Spielen pausieren', 'Sonst können KI-Aufgaben und ein Vollbild-Spiel um die Grafikkarte streiten.', 'aus', 'an', 'config', 'gpu_pause_games', True)
    if not CFG.get('auto_update', True):
        add('auto_update', 'Automatisch nach Updates suchen', 'Damit Fehlerbehebungen von selbst ankommen.', 'aus', 'an', 'config', 'auto_update', True)
    if any(g.get('dedicated') for g in gl) and not CFG.get('gpu_q8') and total and total <= 16:
        add('gpu_q8', 'Bildmodell sparsam (Q8)', 'Spart Grafikspeicher, falls Bilder wegen zu wenig Speicher abbrechen. Die Größe deiner Karte kann ich unter Windows nicht sicher auslesen, deshalb nur als Vorschlag.', 'aus', 'an', 'config', 'gpu_q8', True, rec=False, risk='mittel')
    fs = fast_state()
    if fs['ready'] and not CFG.get('fast_on'):
        add('fast_on', 'Schnell-KI einschalten', 'Die Schnell-KI ist auf deiner Grafikkarte eingerichtet, aber aus – Mini-PC und Werkzeuge nutzen sie dann nicht.', 'aus', 'an', 'config', 'fast_on', True)
    if gl and any(g.get('dedicated') for g in gl):
        if not gpu_ready():
            add('hint_gpu', 'Grafikkarte für Bilder einrichten', 'Deine Grafikkarte ist erkannt, aber noch nicht für Bilder eingerichtet (Einstellungen → Grafikkarte-Helfer → Einrichten). Nur Hinweis.', 'nicht eingerichtet', '-', 'info', '', '', rec=False, risk='Hinweis')
        if not music_ready():
            add('hint_music', 'Grafikkarte für Musik einrichten', 'Songs könnten auf deiner Grafikkarte entstehen, sind aber noch nicht eingerichtet (ca. 6 GB). Nur Hinweis.', 'nicht eingerichtet', '-', 'info', '', '', rec=False, risk='Hinweis')
    if total and total < 12:
        add('ram', 'Wenig Arbeitsspeicher', 'Unter 12 GB: bitte andere Programme schließen, wenn die Grafikkarte rechnet. (Nur Hinweis.)', '%.0f GB' % total, '-', 'info', '', '', rec=False, risk='Hinweis')
    return hw, f


def opt_backup(label):
    OPT_DIR.mkdir(parents=True, exist_ok=True)
    bid = time.strftime('%Y%m%d-%H%M%S-') + secrets.token_hex(2)
    guid, _ = opt_power_scheme()
    m = {'id': bid, 'time': time.time(), 'label': label, 'version': VERSION, 'config': {k: CFG.get(k) for k in OPT_KEYS}, 'power': guid}
    path = OPT_DIR / (bid + '.json')
    path.write_text(json.dumps(m, indent=2, ensure_ascii=False), encoding='utf-8')
    if json.loads(path.read_text(encoding='utf-8')).get('id') != bid:
        raise RuntimeError('Backup nicht lesbar')
    return bid


def opt_set_power(guid):
    import subprocess
    r = subprocess.run(['powercfg', '/setactive', guid], capture_output=True, text=True, timeout=15, creationflags=0x08000000)
    return r.returncode == 0


def opt_apply(ids, label='Optimierung'):
    _hw, findings = opt_scan()
    todo = [x for x in findings if x['id'] in set(ids) and x['kind'] != 'info']   # Werte kommen aus dem frischen Scan, nie vom Client
    if not todo:
        raise RuntimeError('Nichts anzuwenden.')
    bid = opt_backup(label)                                                         # ohne Backup keine Änderung
    done = []
    for x in todo:
        if x['kind'] == 'config':
            update_config(**{x['key']: x['value']})
        elif x['kind'] == 'power':
            if not opt_set_power(x['value']):
                raise RuntimeError('Energiesparplan ließ sich nicht umstellen (Backup %s ist angelegt, nichts verloren).' % bid)
        done.append(x['title'])
    event('Optimierer: %s (Backup %s)' % (', '.join(done), bid), 'ok')
    return bid, done


def opt_restore(bid):
    if not re.fullmatch(r'[0-9]{8}-[0-9]{6}-[0-9a-f]{4}', str(bid)):
        raise RuntimeError('Unbekanntes Backup')
    m = json.loads((OPT_DIR / (bid + '.json')).read_text(encoding='utf-8'))
    opt_backup('vor Zurückspielen von ' + bid)                                      # Sicherheitsnetz
    update_config(**{k: v for k, v in (m.get('config') or {}).items() if k in OPT_KEYS and v is not None})
    if m.get('power') and os.name == 'nt':
        opt_set_power(m['power'])
    event('Optimierer: Backup %s zurückgespielt' % bid, 'ok')


def opt_backups():
    rows = []
    for fn in sorted(OPT_DIR.glob('*.json'), reverse=True)[:30] if OPT_DIR.exists() else []:
        try:
            m = json.loads(fn.read_text(encoding='utf-8'))
            rows.append({'id': m['id'], 'time': m['time'], 'label': m.get('label', ''), 'version': m.get('version', '')})
        except Exception:  # noqa: BLE001
            pass
    return rows


RUNP = []          # Hilfsprogramme des laufenden Grafikkarten-Auftrags (werden am Ende immer beendet)


def track(p):
    RUNP.append(p)
    return p


def free_runp():
    """Beendet übrig gebliebene Hilfsprogramme des Auftrags, damit Grafik- und Arbeitsspeicher wieder frei sind."""
    while RUNP:
        p = RUNP.pop()
        try:
            if p.poll() is None:
                p.kill()
                p.wait(10)
        except Exception:  # noqa: BLE001
            pass
    import gc
    gc.collect()


def run_gjob(name, fn, *args):
    if GJOB['running']:
        return False
    GJOB.update(running=True, name=name, percent=0, text='', error='', result=None, started=time.time(), cancel=False)

    def go():
        try:
            GJOB['result'] = fn(*args)
        except Exception as e:  # noqa: BLE001
            GJOB['error'] = str(e)[:400]
        finally:
            free_runp()
            GJOB['running'] = False
    threading.Thread(target=go, daemon=True).start()
    return True


def job_reply(name, fn, *args):
    """Startet einen Grafikkarten-Auftrag. Ist schon einer aktiv, sagt die Antwort klar, welcher (statt nur ok=False -> »Fehler 200«)."""
    if run_gjob(name, fn, *args):
        return {'ok': True}
    return {'ok': False, 'busy': True, 'job': GJOB.get('name', ''), 'percent': round(GJOB.get('percent') or 0),
            'error': 'Die Grafikkarte ist gerade beschäftigt mit »%s« (%d %%). Bitte warten, bis das fertig ist.' % (GJOB.get('name') or 'einem Auftrag', round(GJOB.get('percent') or 0))}


# ---------------------------------------------------------------- Chats (lokal gespeichert)
def load_chats():
    try:
        return json.loads(CHATS.read_text(encoding='utf-8'))
    except (OSError, ValueError):
        return []


def save_chats(chats):
    HOME.mkdir(parents=True, exist_ok=True)
    tmp = CHATS.with_suffix('.tmp')
    tmp.write_text(json.dumps(chats[:300], ensure_ascii=False), encoding='utf-8')
    os.replace(tmp, CHATS)


# ---------------------------------------------------------------- Lokaler Server
MIME = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
        '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8'}
ACTIONS = {}      # vom Fenster-Teil gesetzt: show, hide_flyout, quit, autostart


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype='application/json; charset=utf-8', extra=None):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def _authed(self):
        if self.headers.get('X-Token') == TOKEN:
            return True
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
        return (q.get('t') or [''])[0] == TOKEN       # für <audio src> (kann keine Kopfzeilen senden)

    def _body(self):
        n = int(self.headers.get('Content-Length') or 0)
        return self.rfile.read(n) if n else b''

    def do_GET(self):
        self.route('GET')

    def do_POST(self):
        self.route('POST')

    def route(self, method):
        path = urllib.parse.urlsplit(self.path).path
        if path.startswith('/mini/'):
            target = re.sub(r'([?&])t=[^&]*&?', r'\1', self.path[5:]).rstrip('?&')
            return self.proxy(method, target) if self._authed() else self._send(403, {'ok': False})
        if path.startswith('/local/'):
            return self.local(method, path) if self._authed() or path in ('/local/ping', '/local/exit') else self._send(403, {'ok': False})
        return self.static(path)

    def static(self, path):
        if path in ('/', ''):
            path = '/index.html'
        f = (UI / path.lstrip('/')).resolve()
        if UI.resolve() not in f.parents or not f.is_file():
            return self._send(404, b'nicht gefunden', 'text/plain')
        self._send(200, f.read_bytes(), MIME.get(f.suffix, 'application/octet-stream'))

    def local(self, method, path):
        data = {}
        if method == 'POST':
            try:
                data = json.loads(self._body() or b'{}')
            except ValueError:
                data = {}
        if path == '/local/ping':
            return self._send(200, {'ok': True, 'app': APP_NAME})
        if path == '/local/show':
            (ACTIONS.get('show') or (lambda: None))()
            return self._send(200, {'ok': True})
        if path == '/local/flyout':
            (ACTIONS.get('flyout') or (lambda: None))()
            return self._send(200, {'ok': True})
        if path == '/local/exit':
            if method != 'POST' or data.get('key') != QUIT_KEY:
                return self._send(403, {'ok': False})
            self._send(200, {'ok': True})
            threading.Timer(0.3, lambda: (ACTIONS.get('quit') or (lambda d=None: hard_exit()))()).start()
            return None
        if path == '/local/state':
            return self._send(200, local_state())
        if path == '/local/history':
            q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
            secs = int((q.get('s') or ['600'])[0])
            return self._send(200, {'ok': True, 'points': history(max(60, min(86400, secs)))})
        if path == '/local/config' and method == 'POST':
            clean = {k: v for k, v in data.items() if k in PUBLIC_KEYS}
            update_config(**clean)
            if 'autostart' in data and ACTIONS.get('autostart'):
                ACTIONS['autostart'](bool(data['autostart']))
            return self._send(200, {'ok': True, 'config': {k: CFG.get(k) for k in PUBLIC_KEYS}})
        if path == '/local/logs':
            def tail(f, n=60000):
                try:
                    with open(f, 'rb') as fh:
                        fh.seek(0, 2)
                        fh.seek(max(0, fh.tell() - n))
                        return fh.read().decode('utf-8', 'replace')
                except OSError:
                    return ''
            exe = ace_exe('ace-lm') or fast_exe()
            info = {'version': VERSION, 'ordner': str(HOME), 'windows_grafikkarten': GPUS[0], 'einstellung': CFG.get('gpu_device', 'auto'),
                    'gewaehlte_vulkan_nummer': gpu_device_index(), 'vulkan_sicht_der_ki': vk_devices(exe) if exe else 'noch kein KI-Programm installiert'}
            return self._send(200, {'ok': True, 'info': json.dumps(info, ensure_ascii=False, indent=1), 'musik': tail(HOME / 'musik.log')})
        if path == '/local/opt/scan':
            hw, fl = opt_scan()
            return self._send(200, {'ok': True, 'hw': hw, 'findings': fl, 'backups': opt_backups()})
        if path == '/local/opt/plan' and method == 'POST':
            hw, fl = opt_scan()
            rule = [x['id'] for x in fl if x['recommended'] and x['kind'] != 'info']
            try:
                conn, resp = mini_request('POST', '/api/opt/plan', json.dumps({'findings': [{k: x[k] for k in ('id', 'title', 'detail', 'current', 'target', 'risk', 'recommended', 'kind')} for x in fl], 'hw': hw}).encode(),
                                          {'Content-Type': 'application/json'}, timeout=300)
                try:
                    r = json.loads(resp.read())
                finally:
                    conn.close()
                valid = {x['id'] for x in fl if x['kind'] != 'info' and x['risk'] == 'niedrig'}
                return self._send(200, {'ok': True, 'ids': [i for i in r.get('ids', []) if i in valid], 'reason': r.get('reason', ''), 'by': r.get('by', 'ki')})
            except Exception:  # noqa: BLE001
                return self._send(200, {'ok': True, 'ids': rule, 'reason': 'Regelbasierter Vorschlag (die KI auf dem Mini-PC war nicht erreichbar).', 'by': 'regeln'})
        if path == '/local/opt/apply' and method == 'POST':
            try:
                bid, done = opt_apply([str(i) for i in (data.get('ids') or [])], str(data.get('label') or 'Optimierung')[:60])
            except Exception as e:  # noqa: BLE001
                return self._send(200, {'ok': False, 'error': 'Nicht angewendet, nichts geändert: %s' % e})
            return self._send(200, {'ok': True, 'backup': bid, 'done': done})
        if path == '/local/opt/restore' and method == 'POST':
            try:
                opt_restore(str(data.get('id', '')))
            except Exception as e:  # noqa: BLE001
                return self._send(200, {'ok': False, 'error': 'Zurückspielen fehlgeschlagen: %s' % e})
            return self._send(200, {'ok': True})
        if path == '/local/app_check' and method == 'POST':
            try:
                best = app_update_check()
                APP_UPDATE['error'] = ''
                return self._send(200, {'ok': True, 'latest': best[0] if best else '', 'remote': APP_UPDATE.get('remote', ''), 'state': APP_UPDATE.get('state', ''), 'error': ''})
            except Exception as e:  # noqa: BLE001
                return self._send(200, {'ok': False, 'latest': '', 'error': str(e)[:200]})
        if path == '/local/app_update' and method == 'POST':
            def go():
                try:
                    best = app_update_check()
                    if best:
                        app_update_install(*best)
                except Exception as e:  # noqa: BLE001
                    APP_UPDATE['error'] = str(e)[:200]
                    APP_UPDATE['state'] = ''
            threading.Thread(target=go, daemon=True).start()
            return self._send(200, {'ok': True})
        if path == '/local/wake':
            return self._send(200, {'ok': wake()})
        if path == '/local/chats':
            if method == 'POST':
                save_chats(data.get('chats') or [])
                return self._send(200, {'ok': True})
            return self._send(200, {'ok': True, 'chats': load_chats()})
        if path == '/local/zimage_setup':
            return self._send(200, job_reply('Z-Image einrichten', zimage_setup))
        if path == '/local/img_list':
            return self._send(200, dict(img_list(), ok=True))
        if path == '/local/img_meta':
            n = img_safe(data.get('name', ''))
            if not n:
                return self._send(404, {'ok': False})
            kw = {k: data[k] for k in ('note', 'fav') if k in data}
            if 'note' in kw:
                kw['note'] = str(kw['note'])[:2000]
            if 'fav' in kw:
                kw['fav'] = bool(kw['fav'])
            return self._send(200, {'ok': True, 'meta': img_meta_set(n.name, **kw)})
        if path == '/local/img_delete':
            n = img_safe(data.get('name', ''))
            if n:
                for g in (n, img_meta_path(n.name)):
                    try:
                        g.unlink()
                    except OSError:
                        pass
            return self._send(200, {'ok': True})
        if path == '/local/download':
            url = str(data.get('url', ''))
            if not re.match(r'^/api/dl/[\w.\-]+\.zip$', url):
                return self._send(200, {'ok': False, 'error': 'Ungültiger Link.'})
            dl = Path(os.path.expanduser('~')) / 'Downloads'
            dl.mkdir(parents=True, exist_ok=True)
            dest = dl / url.rsplit('/', 1)[1]
            try:
                conn, resp = mini_request('GET', url, timeout=300)
            except ConnectionError:
                return self._send(200, {'ok': False, 'error': 'Mini-PC nicht erreichbar.'})
            try:
                if resp.status != 200:
                    return self._send(200, {'ok': False, 'error': 'Datei nicht mehr auf dem Mini-PC (Status %s).' % resp.status})
                with open(dest, 'wb') as f:
                    while True:
                        b = resp.read(1 << 20)
                        if not b:
                            break
                        f.write(b)
            except Exception as e:  # noqa: BLE001
                return self._send(200, {'ok': False, 'error': str(e)})
            finally:
                conn.close()
            try:
                subprocess.Popen(['explorer', '/select,', str(dest)])
            except Exception:  # noqa: BLE001
                pass
            return self._send(200, {'ok': True, 'file': str(dest), 'size': dest.stat().st_size})
        if path == '/local/img_folder':
            IMG_DIR.mkdir(parents=True, exist_ok=True)
            try:
                os.startfile(str(IMG_DIR))
            except Exception as e:  # noqa: BLE001
                return self._send(200, {'ok': False, 'error': str(e)})
            return self._send(200, {'ok': True, 'folder': str(IMG_DIR)})
        if path == '/local/img_marked':
            n = img_safe(data.get('name', ''))
            m = re.match(r'data:image/png;base64,(.+)$', str(data.get('data', '')))
            if not n or not m:
                return self._send(400, {'ok': False, 'error': 'Kein Bild'})
            new = Path(n.name).stem + '-markiert.png'
            (IMG_DIR / new).write_bytes(base64.b64decode(m.group(1)))
            old = img_meta_get(n.name)
            img_meta_set(new, prompt=old.get('prompt', ''), model=old.get('model', ''), parent=n.name, note=str(data.get('note', ''))[:2000])
            img_trim(keep=new)
            return self._send(200, {'ok': True, 'name': new})
        if path == '/local/gjob_cancel':
            if not GJOB['running']:
                return self._send(200, {'ok': False, 'error': 'Es läuft nichts.'})
            GJOB['cancel'] = True
            GJOB['text'] = 'Wird abgebrochen …'
            free_runp()
            return self._send(200, {'ok': True})
        if path == '/local/gpu_upscale':
            return self._send(200, job_reply('Bild hochskalieren', gpu_upscale, str(data.get('name', ''))))
        if path == '/local/flux_setup':
            return self._send(200, job_reply('FLUX.2 klein einrichten', flux_setup))
        if path == '/local/gpu_setup':
            return self._send(200, job_reply('Grafikkarte einrichten', gpu_setup))
        if path == '/local/fast_setup':
            return self._send(200, job_reply('Schnell-KI einrichten', fast_setup))
        if path == '/local/vk_list':
            exe = ace_exe('ace-lm') or fast_exe()
            devs = vk_devices(exe) if exe else []
            src = 'vulkan'
            if not devs:                      # Vulkan-Liste nicht lesbar -> Liste aus Windows (alle Grafikeinheiten)
                devs = [{'index': g['index'], 'name': g['name'], 'uma': not g.get('dedicated')} for g in (GPUS[0] or []) if g.get('index') is not None]
                src = 'windows'
            return self._send(200, {'ok': True, 'devs': devs, 'quelle': src})
        if path == '/local/music_setup':
            return self._send(200, job_reply('Musik einrichten', music_setup))
        if path == '/local/yue_setup':
            return self._send(200, job_reply('YuE2 einrichten', yue_setup))
        if path == '/local/music_song' and (data.get('opts') or {}).get('engine') == 'yue':
            if not yue_ready():
                return self._send(400, {'ok': False, 'error': 'YuE2 ist noch nicht eingerichtet (Einstellungen → Grafikkarte-Helfer)'})
            o = data.get('opts') or {}
            return self._send(200, job_reply('Song (YuE2)', yue_song, str(data.get('caption', ''))[:1000], str(data.get('lyrics', ''))[:6000],
                                                   max(10, min(360, int(data.get('duration') or 120))), str(data.get('language', 'de'))[:5], o))
        if path == '/local/music_song':
            if not music_ready():
                return self._send(400, {'ok': False, 'error': 'Musik auf der Grafikkarte ist nicht eingerichtet'})
            o = data.get('opts') or {}
            return self._send(200, job_reply('Song', music_song, str(data.get('caption', ''))[:1000], str(data.get('lyrics', ''))[:6000],
                                                   max(10, min(600, int(data.get('duration') or 120))), str(data.get('language', 'de'))[:5], o))
        if path == '/local/gpu_image':
            prompt = str(data.get('prompt', '')).strip()[:1000]
            if not prompt or not gpu_ready():
                return self._send(400, {'ok': False, 'error': 'Die Grafikkarte ist noch nicht für Bilder eingerichtet: Einstellungen → Grafikkarte-Helfer → „Einrichten“ (oder „FLUX.2 einrichten“).' if prompt else 'Bitte beschreiben, was auf dem Bild sein soll'})
            w, h = int(data.get('width') or 512), int(data.get('height') or 512)
            return self._send(200, job_reply('Bild', gpu_image, prompt, w, h, int(data.get('steps') or 4), str(data.get('ref', ''))))
        if path.startswith('/local/bild/'):
            f = (IMG_DIR / path.rsplit('/', 1)[1]).resolve()
            if IMG_DIR.resolve() not in f.parents or not f.is_file():
                return self._send(404, b'nicht gefunden', 'text/plain')
            return self._send(200, f.read_bytes(), 'image/png')
        if path == '/local/video':
            try:
                import webbrowser
                webbrowser.open('http://127.0.0.1:%d/token-video.html?%s' % (self.server.server_port, urllib.parse.urlencode({k: str(v)[:40] for k, v in (data.get('vars') or {}).items()})))
                return self._send(200, {'ok': True})
            except Exception as e:  # noqa: BLE001
                return self._send(200, {'ok': False, 'error': str(e)[:120]})
        if path == '/local/logout':
            update_config(cookie='')
            return self._send(200, {'ok': True})
        if path in ('/local/quit', '/local/hide', '/local/hide_flyout', '/local/open', '/local/autostart_state'):
            fn = ACTIONS.get(path.rsplit('/', 1)[1])
            res = fn(data) if fn else None
            return self._send(200, {'ok': True, 'result': res})
        return self._send(404, {'ok': False})

    def proxy(self, method, target):
        body = self._body() if method == 'POST' else None
        hdr = {'Content-Type': self.headers.get('Content-Type') or 'application/json'} if body is not None else {}
        stream = target.startswith('/api/chat') or target.startswith('/api/stt') or target.startswith('/api/music/')
        if target.startswith('/api/chat') and method == 'POST':
            fast_wake()
        try:
            conn, resp = mini_request(method, target, body, hdr, timeout=900 if stream else 30)
        except ConnectionError:
            return self._send(502, {'ok': False, 'error': 'Mini-PC nicht erreichbar – schläft er? Er wird geweckt …', 'offline': True})
        try:
            ctype = resp.getheader('Content-Type') or 'application/json'
            if 'event-stream' in ctype:
                self.send_response(resp.status)
                self.send_header('Content-Type', ctype)
                self.send_header('Cache-Control', 'no-store')
                self.send_header('Transfer-Encoding', 'chunked')
                self.end_headers()
                while True:
                    line = resp.readline()
                    if not line:
                        break
                    self.wfile.write(b'%x\r\n%s\r\n' % (len(line), line))
                    self.wfile.flush()
                self.wfile.write(b'0\r\n\r\n')
                self.wfile.flush()
            else:
                self._send(resp.status, resp.read(), ctype)
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            conn.close()


def start_server(port=0):
    srv = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    HOME.mkdir(parents=True, exist_ok=True)
    (HOME / 'studio.port').write_text('%d\n%s\n%d' % (srv.server_address[1], QUIT_KEY, os.getpid()), encoding='ascii')
    return srv.server_address[1]


def running_port():
    try:
        lines = (HOME / 'studio.port').read_text(encoding='ascii').split()
        port = int(lines[0])
        with urllib.request.urlopen('http://127.0.0.1:%d/local/ping' % port, timeout=1.5) as r:
            if json.loads(r.read()).get('app') != APP_NAME:
                return None, None
        return port, (lines[1] if len(lines) > 1 else '')
    except (OSError, ValueError, IndexError):
        return None, None


def other_instance(action='flyout'):
    """Läuft das Programm schon? Dann dort Schnell-Fenster bzw. Studio zeigen und hier beenden."""
    port, _ = running_port()
    if not port:
        return False
    try:
        urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d/local/%s' % (port, action), data=b'{}', method='POST'), timeout=2)
    except OSError:
        pass
    return True


def kill_hung_instance():
    """Altes Programm hängt (antwortet nicht mehr, Symbol bleibt in der Taskleiste)? Dann beenden, damit nicht zwei laufen."""
    if os.name != 'nt':
        return
    try:
        import subprocess
        lines = (HOME / 'studio.port').read_text(encoding='ascii').split()
        port, pid = int(lines[0]), int(lines[2]) if len(lines) > 2 else 0
        if not pid or pid == os.getpid():
            return
        for _ in range(2):  # kurz warten, falls es nur gerade beschäftigt ist
            try:
                with urllib.request.urlopen('http://127.0.0.1:%d/local/ping' % port, timeout=4) as r:
                    if json.loads(r.read()).get('app') == APP_NAME:
                        return
            except (OSError, ValueError):
                pass
        out = subprocess.run(['tasklist', '/FI', 'PID eq %d' % pid, '/FO', 'CSV', '/NH'], capture_output=True, text=True, timeout=10, creationflags=0x08000000).stdout.lower()
        if Path(sys.executable).name.lower() in out:
            subprocess.run(['taskkill', '/F', '/T', '/PID', str(pid)], capture_output=True, timeout=15, creationflags=0x08000000)
            time.sleep(1.0)
    except Exception:  # noqa: BLE001
        pass


MUTEX = [None]


def single_mutex():
    """Windows-Mutex: schon eine Kopie gestartet (auch wenn ihr Server noch hochfährt)? -> (Handle, existiert)."""
    if os.name != 'nt':
        return None, False
    try:
        import ctypes
        k = ctypes.windll.kernel32
        h = k.CreateMutexW(None, False, 'Local\\ButchiesKIStudioSingle')
        return h, k.GetLastError() == 183
    except Exception:  # noqa: BLE001
        return None, False


def quit_running():
    """Für Installer/Updates: laufendes Programm sauber beenden. 0 = beendet oder lief nicht."""
    port, key = running_port()
    if not port:
        return 0
    try:
        req = urllib.request.Request('http://127.0.0.1:%d/local/exit' % port, data=json.dumps({'key': key}).encode(),
                                     method='POST', headers={'Content-Type': 'application/json'})
        urllib.request.urlopen(req, timeout=3)
    except OSError:
        pass
    for _ in range(40):
        time.sleep(0.25)
        if not running_port()[0]:
            return 0
    return 1


# ---------------------------------------------------------------- Taskleisten-Symbol
THEME_COLORS = {'himmel': ('#0067c0', '#38a5f5'), 'sonne': ('#ea6a0c', '#ff9f43'), 'minze': ('#0b9a6d', '#2dd4a7'),
                'lavendel': ('#6d3ae6', '#e0479e'), 'nacht': ('#38bdf8', '#818cf8')}


def tray_image(text, state):
    from PIL import Image, ImageDraw, ImageFont
    size = 64
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    a, b = THEME_COLORS.get(CFG.get('theme'), THEME_COLORS['himmel'])
    if state == 'sleep':
        a, b = '#6b7280', '#9ca3af'
    elif state == 'error':
        a, b = '#c42b1c', '#ef4444'
    ca, cb = tuple(int(a[i:i + 2], 16) for i in (1, 3, 5)), tuple(int(b[i:i + 2], 16) for i in (1, 3, 5))
    grad = Image.new('RGBA', (size, size))
    for y in range(size):
        t = y / (size - 1)
        ImageDraw.Draw(grad).line([(0, y), (size, y)], fill=tuple(int(ca[i] + (cb[i] - ca[i]) * t) for i in range(3)) + (255,))
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([2, 2, size - 3, size - 3], radius=16, fill=255)
    img.paste(grad, (0, 0), mask)
    font = None
    for name in ('segoeuib.ttf', 'arialbd.ttf', 'DejaVuSans-Bold.ttf'):
        try:
            font = ImageFont.truetype(name, 34 if len(text) <= 2 else 26)
            break
        except OSError:
            continue
    font = font or ImageFont.load_default()
    box = d.textbbox((0, 0), text, font=font)
    d.text(((size - (box[2] - box[0])) / 2 - box[0], (size - (box[3] - box[1])) / 2 - box[1]), text, fill='white', font=font)
    return img


def tray_text():
    st = STATE.get('status') or {}
    if not STATE['online']:
        return 'Zz', 'sleep', 'Mini-PC schläft oder ist aus'
    if STATE['logged_in'] is False:
        return '?', 'error', 'Bitte einmal anmelden'
    cpu = int(round(st.get('cpu') or 0))
    llama = st.get('llama') or {}
    tip = '%s – Prozessor %d %%, %s' % (APP_NAME, cpu, 'KI bereit' if llama.get('state') == 'bereit' else 'KI: %s' % (llama.get('state') or '–'))
    return str(min(cpu, 99)), 'ok', tip



# ---------------------------------------------------------------- Selbst-Update (Windows-Programm)
REPO = 'Butchies/Butchies-ki-studio'
APP_UPDATE = {'latest': '', 'state': '', 'checked': 0, 'error': ''}
VISIBLE = [False]


def vtuple(v):
    return tuple(int(x) for x in re.findall(r'\d+', str(v or '0'))[:3]) or (0,)


def app_update_check():
    """Neueste app-v*-Version auf GitHub. Sperre: nur echt NEUERE Versionen zählen."""
    req = urllib.request.Request('https://api.github.com/repos/%s/releases?per_page=30' % REPO,
                                 headers={'User-Agent': 'ButchiesKIStudio/' + VERSION, 'Accept': 'application/vnd.github+json'})
    with urllib.request.urlopen(req, timeout=20) as r:
        rels = json.loads(r.read())
    best = None
    newest = ''
    for rel in rels:
        tag = rel.get('tag_name') or ''
        if not tag.startswith('app-v') or rel.get('draft') or rel.get('prerelease'):
            continue
        asset = next((a for a in rel.get('assets') or [] if a.get('name') == 'Butchies-KI-Studio-Setup.exe'), None)
        if asset and (best is None or vtuple(tag[5:]) > vtuple(best[0])):
            best = (tag[5:], asset)
    APP_UPDATE['checked'] = time.time()
    APP_UPDATE['remote'] = best[0] if best else ''
    if best and vtuple(best[0]) > vtuple(VERSION):
        APP_UPDATE['latest'] = best[0]
        return best
    APP_UPDATE['latest'] = ''
    return None


def app_update_install(ver, asset):
    import hashlib
    import subprocess
    d = HOME / 'update'
    d.mkdir(parents=True, exist_ok=True)
    f = d / ('Butchies-KI-Studio-Setup-%s.exe' % ver)
    APP_UPDATE['state'] = 'lädt'
    req = urllib.request.Request(asset['browser_download_url'], headers={'User-Agent': 'ButchiesKIStudio/' + VERSION})
    h = hashlib.sha256()
    with urllib.request.urlopen(req, timeout=300) as r, open(f, 'wb') as out:
        while True:
            b = r.read(1 << 20)
            if not b:
                break
            h.update(b)
            out.write(b)
    want = (asset.get('digest') or '').split(':')[-1].lower()
    if want and h.hexdigest() != want:
        f.unlink()
        raise RuntimeError('Prüfsumme passt nicht – Update verworfen')
    if asset.get('size') and f.stat().st_size != asset['size']:
        f.unlink()
        raise RuntimeError('Download unvollständig')
    APP_UPDATE['state'] = 'installiert'
    event('Windows-Programm wird auf %s aktualisiert …' % ver, 'ok')
    start_update_helper(f, d)


UPDATE_PS = r"""param([int]$AppPid,[string]$Setup,[string]$Exe,[string]$Log)
Add-Type -AssemblyName System.Windows.Forms,System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$f = New-Object System.Windows.Forms.Form
$f.Text = 'Butchies KI Studio – Update'; $f.StartPosition = 'CenterScreen'; $f.FormBorderStyle = 'FixedDialog'
$f.ControlBox = $false; $f.TopMost = $true; $f.ClientSize = New-Object System.Drawing.Size(420,120); $f.BackColor = [System.Drawing.Color]::White
$l = New-Object System.Windows.Forms.Label; $l.Location = '20,18'; $l.Size = '380,48'; $l.Font = New-Object System.Drawing.Font('Segoe UI',11)
$l.Text = 'Butchies KI Studio wird aktualisiert ...' + [Environment]::NewLine + 'Das Programm startet danach von selbst neu.'
$pb = New-Object System.Windows.Forms.ProgressBar; $pb.Style = 'Marquee'; $pb.MarqueeAnimationSpeed = 25; $pb.Location = '20,78'; $pb.Size = '380,18'
$f.Controls.Add($l); $f.Controls.Add($pb); $f.Show(); [System.Windows.Forms.Application]::DoEvents()
function Pump([int]$ms){ $t = [Diagnostics.Stopwatch]::StartNew(); while($t.ElapsedMilliseconds -lt $ms){ [System.Windows.Forms.Application]::DoEvents(); Start-Sleep -Milliseconds 50 } }
"start $(Get-Date -Format s)" | Out-File -FilePath $Log -Encoding utf8
# 1) altes Programm beenden (erst freundlich warten, dann hart)
$t = [Diagnostics.Stopwatch]::StartNew()
while((Get-Process -Id $AppPid -ErrorAction SilentlyContinue) -and $t.ElapsedMilliseconds -lt 12000){ Pump 200 }
Get-Process -Id $AppPid -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Get-Process -Name 'Butchies-KI-Studio' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Pump 800
# 2) installieren
$code = -1
try {
  $p = Start-Process -FilePath $Setup -ArgumentList @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/CLOSEAPPLICATIONS',"/LOG=$Log.setup") -PassThru
  while(-not $p.HasExited){ Pump 150 }
  $code = $p.ExitCode
} catch { "Fehler: $_" | Out-File -FilePath $Log -Append -Encoding utf8 }
"setup exit $code" | Out-File -FilePath $Log -Append -Encoding utf8
if($code -ne 0){ $l.Text = "Das Update ging nicht durch (Code $code)." + [Environment]::NewLine + 'Das bisherige Programm wird wieder gestartet.'; Pump 3500 }
# 3) neu starten
Start-Process -FilePath $Exe -ArgumentList '--show'
Pump 600
$f.Close()
"""


def start_update_helper(setup, d):
    """Download fertig: ein kleines Update-Fenster übernimmt – es beendet dieses Programm, installiert und startet es neu."""
    import subprocess
    ps1 = d / 'update.ps1'
    ps1.write_text(UPDATE_PS, encoding='utf-8-sig')
    exe = sys.executable if getattr(sys, 'frozen', False) else str(Path(sys.argv[0]).resolve())
    cmd = ['powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-Sta', '-WindowStyle', 'Hidden', '-File', str(ps1),
           '-AppPid', str(os.getpid()), '-Setup', str(setup), '-Exe', exe, '-Log', str(d / 'install.log')]
    for flags in (0x00000200 | 0x01000000 | 0x08000000, 0x00000200 | 0x08000000):   # eigene Gruppe, aus dem Job lösen, kein Konsolenfenster
        try:
            subprocess.Popen(cmd, creationflags=flags, close_fds=True)
            break
        except OSError:
            continue
    else:
        raise RuntimeError('Update-Fenster ließ sich nicht starten')
    q = ACTIONS.get('quit')
    threading.Timer(1.5, lambda: q() if q else os._exit(0)).start()


def app_update_loop():
    if os.name != 'nt' or not getattr(sys, 'frozen', False):
        return
    time.sleep(20)
    since = 0.0
    while True:
        wait = 1800
        if CFG.get('auto_update', True):
            try:
                best = app_update_check()
                APP_UPDATE['error'] = ''
                if best:
                    now = time.time()
                    since = since or now
                    # Fenster zu -> sofort. Fenster offen -> Hinweis im Programm, nach 5 Minuten (und wenn keine Aufgabe läuft) von selbst.
                    if not VISIBLE[0] or (now - since > 300 and not GJOB.get('running')):
                        app_update_install(*best)
                        wait = 3600
                    else:
                        APP_UPDATE['state'] = 'wartet'
                        wait = 60
                else:
                    since = 0.0
            except Exception as e:  # noqa: BLE001
                APP_UPDATE['error'] = str(e)[:200]
                APP_UPDATE['state'] = ''
                wait = 600
        time.sleep(wait)


# ---------------------------------------------------------------- Fenster (nur Windows)
NATIVE = [False]
EXTRA = []        # zusätzliche Fenster (Ansicht auf Bildschirm 2) – schließen mit dem Hauptfenster
MAXED = [False]
FULL = [False]
SAVE_T = [None]


def autostart(on=None):
    if os.name != 'nt':
        return False
    import winreg
    key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, r'Software\Microsoft\Windows\CurrentVersion\Run', 0, winreg.KEY_ALL_ACCESS)
    try:
        if on is True:
            winreg.SetValueEx(key, APP_NAME, 0, winreg.REG_SZ, '"%s" --tray' % sys.executable)
        elif on is False:
            try:
                winreg.DeleteValue(key, APP_NAME)
            except OSError:
                pass
        try:
            winreg.QueryValueEx(key, APP_NAME)
            return True
        except OSError:
            return False
    finally:
        winreg.CloseKey(key)


def work_area():
    try:
        from ctypes import wintypes
        r = wintypes.RECT()
        ctypes.windll.user32.SystemParametersInfoW(0x0030, 0, ctypes.byref(r), 0)
        scale = (ctypes.windll.user32.GetDpiForSystem() or 96) / 96
        return r.left / scale, r.top / scale, r.right / scale, r.bottom / scale
    except Exception:  # noqa: BLE001
        return 0, 0, 1920, 1040


def clipboard_text():
    """Text aus der Windows-Zwischenablage lesen – ohne die Browser-Abfrage („möchte Text und Bilder in der Zwischenablage anzeigen“)."""
    try:
        u = ctypes.windll.user32
        k = ctypes.windll.kernel32
        u.GetClipboardData.restype = ctypes.c_void_p
        k.GlobalLock.restype = ctypes.c_void_p
        k.GlobalLock.argtypes = [ctypes.c_void_p]
        k.GlobalUnlock.argtypes = [ctypes.c_void_p]
        if not u.OpenClipboard(None):
            return ''
        try:
            h = u.GetClipboardData(13)          # CF_UNICODETEXT
            if not h:
                return ''
            p = k.GlobalLock(h)
            if not p:
                return ''
            try:
                return ctypes.wstring_at(p)
            finally:
                k.GlobalUnlock(h)
        finally:
            u.CloseClipboard()
    except Exception:  # noqa: BLE001
        return ''


GEO = {}


def monitor_work_area(win):
    """Arbeitsbereich (ohne Taskleiste) des Bildschirms, auf dem das Fenster gerade liegt – in den Einheiten von pywebview."""
    try:
        from ctypes import wintypes

        class MI(ctypes.Structure):
            _fields_ = [('cbSize', wintypes.DWORD), ('rcMonitor', wintypes.RECT), ('rcWork', wintypes.RECT), ('dwFlags', wintypes.DWORD)]
        scale = (ctypes.windll.user32.GetDpiForSystem() or 96) / 96
        pt = wintypes.POINT(int((win.x + win.width / 2) * scale), int((win.y + win.height / 2) * scale))
        hmon = ctypes.windll.user32.MonitorFromPoint(pt, 2)
        mi = MI()
        mi.cbSize = ctypes.sizeof(MI)
        ctypes.windll.user32.GetMonitorInfoW(hmon, ctypes.byref(mi))
        r = mi.rcWork
        return int(r.left / scale), int(r.top / scale), int(r.right / scale), int(r.bottom / scale)
    except Exception:  # noqa: BLE001
        return None


def max_window(win, on):
    """Maximieren OHNE Vollbild: Fenster füllt den Arbeitsbereich, die Taskleiste bleibt sichtbar. (Das eingebaute Maximieren deckt bei Fenstern ohne Rahmen den ganzen Bildschirm ab.)"""
    key = id(win)
    if on:
        wa = monitor_work_area(win)
        if not wa:
            win.maximize()
            return
        GEO[key] = (int(win.x), int(win.y), int(win.width), int(win.height))
        l, t, r, b = wa
        win.resize(r - l, b - t)
        win.move(l, t)
    else:
        g = GEO.pop(key, None)
        if g:
            win.resize(g[2], g[3])
            win.move(g[0], g[1])
        else:
            win.restore()


def run_native(port, start_hidden=True, open_flyout=False):
    import webview
    import pystray
    NATIVE[0] = True
    VISIBLE[0] = not start_hidden
    url = 'http://127.0.0.1:%d/index.html#%s' % (port, TOKEN)
    furl = 'http://127.0.0.1:%d/tray.html#%s' % (port, TOKEN)
    quitting = [False]

    class Api:
        def quit(self):
            do_quit()

        def minimize(self):
            main.minimize()

        def hide(self):
            VISIBLE[0] = False
            close_extras()
            main.hide()

        def maximize(self):
            if FULL[0]:
                main.toggle_fullscreen()
                FULL[0] = False
            max_window(main, not MAXED[0])
            MAXED[0] = not MAXED[0]
            save_win()
            return MAXED[0]

        def open_view(self, view, w=None, h=None):
            """Weiteres Fenster mit einer Ansicht (Cockpit, Musik, …): öffnet sich von selbst auf dem ANDEREN Bildschirm und groß."""
            view = re.sub(r'[^a-z]', '', str(view))[:20] or 'cockpit'
            u = 'http://127.0.0.1:%d/index.html?view=%s#%s' % (port, view, TOKEN)
            x = y = None
            cw, ch = int(w or 1000), int(h or 800)
            try:
                scs = list(webview.screens)
                if len(scs) > 1:
                    mx, my = main.x + main.width // 2, main.y + main.height // 2
                    cur = next((i for i, sc in enumerate(scs) if sc.x <= mx < sc.x + sc.width and sc.y <= my < sc.y + sc.height), 0)
                    sc = scs[(cur + 1) % len(scs)]
                    x, y, cw, ch = int(sc.x + 40), int(sc.y + 40), int(sc.width - 80), int(sc.height - 120)
            except Exception:  # noqa: BLE001
                x = y = None
            kw = {'x': x, 'y': y} if x is not None else {}
            win = webview.create_window(APP_NAME, u, width=cw, height=ch, min_size=(520, 400), js_api=Api(),
                                        background_color='#f3f7fc', text_select=True, frameless=True, easy_drag=False, **kw)
            EXTRA.append(win)

            def gone(*_):
                if win in EXTRA:
                    EXTRA.remove(win)

            def big(*_):
                if x is not None:
                    try:
                        max_window(win, True)
                    except Exception:  # noqa: BLE001
                        pass
            win.events.closed += gone
            win.events.shown += big
            return True

        def win_min(self):
            webview.active_window().minimize()

        def paste_text(self):
            return clipboard_text()

        def fullscreen(self, sub=False):
            """Vollbild ohne Fensterrahmen – getrennt von „Maximieren“."""
            try:
                w = webview.active_window() if sub else main
                w.toggle_fullscreen()
                if not sub:
                    FULL[0] = not FULL[0]
                    save_win()
                return FULL[0]
            except Exception:  # noqa: BLE001
                return False

        def win_max(self, on):
            w = webview.active_window()
            max_window(w, bool(on))

        def win_close(self):
            webview.active_window().destroy()

        def screens(self):
            try:
                return [{'i': i, 'w': sc.width, 'h': sc.height} for i, sc in enumerate(webview.screens)]
            except Exception:  # noqa: BLE001
                return []

        def next_screen(self):
            """Fenster auf den nächsten Bildschirm schieben und merken."""
            try:
                scs = list(webview.screens)
                if len(scs) < 2:
                    return -1
                cur = CFG.get('screen', -1)
                nxt = (cur + 1) % len(scs) if cur >= 0 else 1
                move_to_screen(nxt)
                update_config(screen=nxt)
                return nxt
            except Exception:  # noqa: BLE001
                return -1

    mw, mh = 1400, 900                 # Startgröße: passt immer in den Bildschirm (ca. 80 % davon)
    try:
        sc0 = webview.screens[0]
        mw, mh = max(760, min(1400, int(sc0.width * 0.8))), max(520, min(900, int(sc0.height * 0.78)))
    except Exception:  # noqa: BLE001
        pass
    wkw = {}
    sv = CFG.get('win') or {}
    try:
        scs = list(webview.screens)
        w0, h0, x0, y0 = int(sv.get('w', 0)), int(sv.get('h', 0)), int(sv.get('x', 0)), int(sv.get('y', 0))
        # nur übernehmen, wenn das Fenster noch sichtbar auf einem vorhandenen Bildschirm liegt
        if w0 >= 760 and h0 >= 520 and any(sc.x - 50 <= x0 + 80 < sc.x + sc.width and sc.y - 10 <= y0 + 20 < sc.y + sc.height for sc in scs):
            mw, mh, wkw = w0, h0, {'x': x0, 'y': y0}
    except Exception:  # noqa: BLE001
        wkw = {}
    main = webview.create_window(APP_NAME, url, width=mw, height=mh, min_size=(760, 520), js_api=Api(),
                                 hidden=start_hidden, background_color='#f3f7fc', text_select=True,
                                 frameless=True, easy_drag=False, **wkw)

    def save_win(*_):
        """Fensterposition, -größe, Maximiert und Vollbild merken (kurz verzögert, damit beim Ziehen nicht ständig geschrieben wird)."""
        def work():
            try:
                cur = dict(CFG.get('win') or {})
                if not (MAXED[0] or FULL[0]) and main.width >= 760 and main.height >= 520:
                    cur.update(x=int(main.x), y=int(main.y), w=int(main.width), h=int(main.height))
                cur.update(max=bool(MAXED[0]), full=bool(FULL[0]))
                update_config(win=cur)
            except Exception:  # noqa: BLE001
                pass
        old_t = SAVE_T[0]
        if old_t:
            old_t.cancel()
        SAVE_T[0] = threading.Timer(0.8, work)
        SAVE_T[0].daemon = True
        SAVE_T[0].start()

    def on_max(*_):
        MAXED[0] = True
        save_win()

    def on_restored(*_):
        MAXED[0] = False
        FULL[0] = False
        save_win()
    try:
        main.events.moved += save_win
        main.events.resized += save_win
        main.events.maximized += on_max
        main.events.restored += on_restored
    except Exception:  # noqa: BLE001
        pass

    def move_to_screen(i):
        scs = list(webview.screens)
        if 0 <= i < len(scs):
            sc = scs[i]
            w, h = min(1400, int(sc.width * 0.8)), min(900, int(sc.height * 0.78))
            main.resize(w, h)
            main.move(sc.x + (sc.width - w) // 2, sc.y + (sc.height - h) // 2)
    fw, fh = 400, 470
    l, t, r, b = work_area()
    flyout = webview.create_window(APP_NAME + ' – Status', furl, width=fw, height=fh, x=int(r - fw - 12), y=int(b - fh - 12),
                                   frameless=True, on_top=True, hidden=True, resizable=False, js_api=Api(),
                                   background_color='#ffffff')
    fly_open = [False]

    def show_main(*_):
        hide_flyout()
        VISIBLE[0] = True
        main.show()
        main.restore()
        for w in list(EXTRA):
            try:
                w.restore()
            except Exception:  # noqa: BLE001
                pass
        try:
            if CFG.get('screen', -1) >= 0:
                move_to_screen(int(CFG['screen']))
        except Exception:  # noqa: BLE001
            pass
        try:
            main.evaluate_js('window.onShown && window.onShown()')
        except Exception:  # noqa: BLE001
            pass

    def hide_flyout(*_):
        if fly_open[0]:
            fly_open[0] = False
            flyout.hide()

    def toggle_flyout(*_):
        if fly_open[0]:
            return hide_flyout()
        l, t, r, b = work_area()
        flyout.move(int(r - fw - 12), int(b - fh - 12))
        flyout.show()
        fly_open[0] = True
        try:
            flyout.evaluate_js('window.onShown && window.onShown()')
        except Exception:  # noqa: BLE001
            pass

    def close_extras():
        for w in list(EXTRA):
            try:
                w.destroy()
            except Exception:  # noqa: BLE001
                pass
        del EXTRA[:]

    def do_quit(*_):
        quitting[0] = True
        try:
            cur = dict(CFG.get('win') or {})
            if not (MAXED[0] or FULL[0]) and main.width >= 760 and main.height >= 520:
                cur.update(x=int(main.x), y=int(main.y), w=int(main.width), h=int(main.height))
            cur.update(max=bool(MAXED[0]), full=bool(FULL[0]))
            update_config(win=cur)
        except Exception:  # noqa: BLE001
            pass
        close_extras()
        try:
            icon.stop()
        except Exception:  # noqa: BLE001
            pass
        for w in (flyout, main):
            try:
                w.destroy()
            except Exception:  # noqa: BLE001
                pass
        hard_exit()

    def quit_with_bye():
        # Abschied im Fenster zeigen, danach beendet api.quit() alles. Notbremse nach 6 s.
        threading.Timer(6.0, do_quit).start()
        if not CFG.get('anim_end', True):
            return do_quit()
        try:
            show_main()
            main.evaluate_js('window.playBye ? window.playBye() : window.pywebview.api.quit()')
        except Exception:  # noqa: BLE001
            do_quit()

    def on_closing():
        if quitting[0]:
            return True
        if CFG.get('close_to_tray', True):
            def bye_hide():
                try:
                    main.evaluate_js('window.playHide ? window.playHide() : window.pywebview.api.hide()')
                except Exception:  # noqa: BLE001
                    VISIBLE[0] = False
                    close_extras()
                    main.hide()
            threading.Thread(target=bye_hide, daemon=True).start()   # nicht im Fenster-Thread warten
            return False
        # Abschied-Animation läuft im Fenster, danach ruft es api.quit()
        threading.Thread(target=quit_with_bye, daemon=True).start()
        return False
    main.events.closing += on_closing

    def on_min(*_):
        for w in list(EXTRA):
            try:
                w.minimize()
            except Exception:  # noqa: BLE001
                pass
    try:
        main.events.minimized += on_min
    except Exception:  # noqa: BLE001
        pass

    def power(action):
        def go(*_):
            if action == 'wake':
                wake()
                return
            try:
                mini_json('POST', '/api/system/' + action, {})
            except ConnectionError:
                pass
        return go

    ACTIONS.update(show=lambda: show_main(), hide_flyout=lambda d=None: hide_flyout(), open=lambda d=None: show_main(),
                   quit=lambda d=None: do_quit(), flyout=lambda d=None: toggle_flyout() if not fly_open[0] else None, hide=lambda d=None: (VISIBLE.__setitem__(0, False), main.hide()), autostart=autostart,
                   autostart_state=lambda d=None: autostart())

    menu = pystray.Menu(
        pystray.MenuItem('Schnell-Fenster', toggle_flyout, default=True, visible=False),
        pystray.MenuItem(APP_NAME + ' öffnen', show_main),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem('Aufwecken', power('wake')),
        pystray.MenuItem('Schlafen legen', power('sleep')),
        pystray.MenuItem('Neu starten', power('reboot')),
        pystray.MenuItem('Herunterfahren', power('shutdown')),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem('Beenden', lambda *_: quit_with_bye()),
    )
    icon = pystray.Icon('ButchiesKI', tray_image('…', 'ok'), APP_NAME, menu)
    last = [None]

    def on_change(kind, info):
        if kind == 'job' and CFG.get('notify', True):
            try:
                icon.notify(str(info) + ' ist fertig.', APP_NAME)
            except Exception:  # noqa: BLE001
                pass
        txt, state, tip = tray_text()
        key = (txt, state, CFG.get('theme'))
        if key != last[0]:
            last[0] = key
            try:
                icon.icon = tray_image(txt, state)
            except Exception:  # noqa: BLE001
                pass
        icon.title = tip[:120]
    POLL_HOOK[0] = on_change
    icon.run_detached()

    def first_show():
        sv2 = CFG.get('win') or {}
        try:
            if sv2.get('full') and not start_hidden:
                time.sleep(0.6)
                main.toggle_fullscreen()
                FULL[0] = True
            elif sv2.get('max') and not start_hidden:
                time.sleep(0.6)
                max_window(main, True)
                MAXED[0] = True
        except Exception:  # noqa: BLE001
            pass
        if open_flyout:
            time.sleep(1.5)
            toggle_flyout()
    try:
        webview.settings['ALLOW_DOWNLOADS'] = True      # sonst blockiert pywebview jeden Download (Songs, Bilder, Dateien)
    except Exception:  # noqa: BLE001
        pass
    webview.start(first_show, gui='edgechromium', private_mode=False, storage_path=str(HOME / 'webview'))


POLL_HOOK = [None]


def check_native():
    """Wird im GitHub-Build auf echtem Windows ausgeführt: alles da, was das Fenster braucht?"""
    ok = True
    for mod in ('webview', 'pystray', 'PIL'):
        try:
            __import__(mod)
            print('ok  ', mod)
        except Exception as e:  # noqa: BLE001
            ok = False
            print('FEHLT', mod, e)
    try:
        HOME.mkdir(parents=True, exist_ok=True)
        tray_image('42', 'ok').save(str(HOME / 'tray-test.png'))
        tray_image('Zz', 'sleep')
        print('ok   Taskleisten-Symbol')
    except Exception as e:  # noqa: BLE001
        ok = False
        print('FEHLER Symbol', e)
    for f in ('index.html', 'tray.html', 'token-video.html', 'fonts/outfit-latin-wght-normal.woff2'):
        if not (UI / f).is_file():
            ok = False
            print('FEHLT', f)
    print('native ok' if ok else 'native FEHLER')
    return ok


def retire_old_tray():
    """Altes PowerShell-Taskleisten-Programm (bis 0.4.x) beenden und aus dem Autostart nehmen."""
    if os.name != 'nt':
        return
    try:
        import subprocess
        subprocess.run(['powershell', '-NoProfile', '-Command',
                        "Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | "
                        "Where-Object { $_.CommandLine -match 'Butchies-KI\\.ps1' } | "
                        "ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"],
                       capture_output=True, timeout=20, creationflags=0x08000000)
        startup = Path(os.environ.get('APPDATA', '')) / 'Microsoft/Windows/Start Menu/Programs/Startup/Butchies KI.lnk'
        if startup.exists():
            startup.unlink()
    except Exception:  # noqa: BLE001
        pass


def main():
    args = sys.argv[1:]
    if '--check-native' in args:
        sys.exit(0 if check_native() else 1)
    port = int(args[args.index('--port') + 1]) if '--port' in args else 0
    if '--quit' in args:
        sys.exit(quit_running())
    show = '--show' in args
    kill_children_with_me()
    if '--no-window' not in args:
        MUTEX[0], existed = single_mutex()
        if existed:                              # es läuft schon eine Kopie: bis zu 12 s auf sie warten, dort Fenster zeigen
            for _ in range(12):
                if other_instance('show' if show else 'flyout'):
                    return
                time.sleep(1)
        elif other_instance('show' if show else 'flyout'):
            return
        kill_hung_instance()
    port = start_server(port)
    threading.Thread(target=lambda: poll_loop(lambda k, i: POLL_HOOK[0] and POLL_HOOK[0](k, i)), daemon=True).start()
    threading.Thread(target=lambda: GPUS.__setitem__(0, detect_gpus()), daemon=True).start()
    threading.Thread(target=retire_old_tray, daemon=True).start()
    threading.Thread(target=app_update_loop, daemon=True).start()
    threading.Thread(target=fast_loop, daemon=True).start()
    event(APP_NAME + ' gestartet', 'ok')
    if '--no-window' in args or os.name != 'nt':
        print('Oberfläche: http://127.0.0.1:%d/index.html#%s' % (port, TOKEN), flush=True)
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            return
    # Start immer nur als Symbol unten rechts. Das Studio-Fenster öffnet erst der Knopf „Studio“
    # (oder --show). Ohne --tray erscheint das Schnell-Fenster, damit man sieht, dass es läuft.
    run_native(port, start_hidden=not show, open_flyout=not show and '--tray' not in args)


if __name__ == '__main__':
    main()
