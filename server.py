"""STRINGRR – lokální server. Spusť dvojklikem na spustit-na-PC.bat (nebo: python server.py)."""
import http.server, socketserver, threading, webbrowser, os, sys, socket

os.chdir(os.path.dirname(os.path.abspath(__file__)))

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.json': 'application/json'}
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

def free_port(start=8765):
    for p in range(start, start + 50):
        with socket.socket() as s:
            try: s.bind(('127.0.0.1', p)); return p
            except OSError: continue
    raise SystemExit('Nenašel jsem volný port.')

port = free_port()
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', port), H)
url = f'http://localhost:{port}/index.html'
threading.Thread(target=srv.serve_forever, daemon=True).start()
print(f'STRINGRR běží na {url}')
print('Nech toto okno otevřené. Ukončíš ho zavřením okna nebo Ctrl+C.')
webbrowser.open(url)
try:
    threading.Event().wait()
except KeyboardInterrupt:
    srv.shutdown()
