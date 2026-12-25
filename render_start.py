"""Launch the GoverMate demo on Render without exposing repository files."""
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
import server


class HostedHandler(server.GoverMateHandler):
    timeout = 25

    def end_headers(self):
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        super().end_headers()

    def do_GET(self):
        if self.path == '/healthz':
            return self._send_json({'ok': True})
        return super().do_GET()


def prepare(site):
    root = Path(__file__).resolve().parent
    assets = ('index.html privacy.html icon.svg manifest.json sw.js '
              'css/styles.css js/api.js js/app.js js/charts.js js/config.js '
              'js/map.js js/receipt.js js/sensors.js')
    for name in assets.split():
        source = root / 'public' / name
        if not source.is_file():
            source = root / Path(name).name
        target = site / name
        target.parent.mkdir(parents=True, exist_ok=True)
        copyfile(source, target)

    notice = 'Temporary online demo. Accounts and GPS logs can disappear after sleep or restart. Use test data only.'
    for name in ('index.html', 'privacy.html'):
        page = site / name
        text = page.read_text(encoding='utf-8')
        text = text.replace('Keep your rides in a private profile on this server.', notice)
        text = text.replace('Personal impact points only.', 'Temporary demo. Export before leaving.')
        text = text.replace('Letters, digits, dot, dash or underscore', 'No spaces, e.g. Sneha_Chakure')
        text = text.replace('This independent local test app', notice + ' This test app')
        text = text.replace('Saved data remains until you remove it.', 'Export reports before leaving.')
        page.write_text(text, encoding='utf-8')


if __name__ == '__main__':
    with TemporaryDirectory() as folder:
        server.PUBLIC_DIR = Path(folder)
        prepare(server.PUBLIC_DIR)
        with server.ThreadingHTTPServer(('0.0.0.0', server.PORT), HostedHandler) as app:
            print('GoverMate listening on', server.PORT, flush=True)
            app.serve_forever()
