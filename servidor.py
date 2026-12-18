#!/usr/bin/env python3
"""Servidor local para desenvolvimento.

É igual ao `python3 -m http.server`, mas diz ao browser para NÃO guardar os
ficheiros em cache. Assim, cada alteração aparece logo ao recarregar a página
(sem isto, o Chrome pode misturar ficheiros novos com antigos).

Uso:  python3 servidor.py        (abre em http://localhost:8000)
"""
import http.server
import socketserver

PORTA = 8000


class SemCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        self.send_header('Expires', '0')
        super().end_headers()


socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('', PORTA), SemCache) as servidor:
    print(f'A servir em http://localhost:{PORTA}  (Ctrl+C para parar)')
    servidor.serve_forever()
