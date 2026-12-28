"""Filma o Passeio de Balão (assets/360/passeio.mp4): pede as imagens a passeio360.html e junta-as num vídeo 360º.

    pip install playwright          (e ter o Chrome e o ffmpeg instalados)
    python3 servidor.py             (noutro terminal, na pasta do projeto)
    python3 ferramentas/filmar_passeio.py [pasta das imagens]

As imagens ficam na pasta: se se parar a meio, recomeça onde ia. Demora cerca de uma hora num portátil sem placa gráfica
(metade, se se correr outra vez ao mesmo tempo noutro terminal com DO_FIM=1: começa pela última imagem; no fim, corre-se
mais uma vez sem DO_FIM para juntar o vídeo).
"""
import asyncio, base64, os, subprocess, sys
from playwright.async_api import async_playwright

PASTA = sys.argv[1] if len(sys.argv) > 1 else 'imagens-passeio'
ENDERECO = os.environ.get('ENDERECO', 'http://localhost:8000')
CHROME = os.environ.get('CHROME')                      # caminho do Chrome, se não for o do Playwright
LARGURA, CUBO, POR_SEGUNDO, DURACAO = 2880, 1440, 24, 40  # DURACAO: a de passeio360.js
VIDEO = os.path.join(os.path.dirname(__file__), '..', 'assets', '360', 'passeio.mp4')


async def filmar():
    os.makedirs(PASTA, exist_ok=True)
    total = POR_SEGUNDO * DURACAO
    faltam = [i for i in range(total) if not os.path.exists(f'{PASTA}/{i:04d}.jpg')]
    if not faltam:
        return
    async with async_playwright() as p:
        opcoes = {'args': ['--use-gl=angle', '--ignore-gpu-blocklist', *os.environ.get('CHROME_OPCOES', '').split()]}
        if CHROME:
            opcoes['executable_path'] = CHROME
        browser = await p.chromium.launch(**opcoes)
        pagina = await browser.new_page()
        await pagina.goto(f'{ENDERECO}/ferramentas/passeio360.html?filmar&largura={LARGURA}&cubo={CUBO}')
        await pagina.wait_for_function('() => !!window.imagem360', timeout=120000)
        for i in (reversed(faltam) if os.environ.get('DO_FIM') else faltam):
            if os.path.exists(f'{PASTA}/{i:04d}.jpg'):
                break  # a outra ponta já chegou aqui
            dados = await pagina.evaluate('(k) => imagem360(k)', i / total)
            provisorio = f'{PASTA}/tmp{os.getpid()}'
            with open(provisorio, 'wb') as f:
                f.write(base64.b64decode(dados.split(',')[1]))
            os.replace(provisorio, f'{PASTA}/{i:04d}.jpg')
            if i % 24 == 0:
                print(f'{i}/{total}', flush=True)
        await browser.close()


def juntar():
    # yuv420p e faststart: toca em todos os browsers e começa antes de chegar inteiro
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', str(POR_SEGUNDO), '-i', f'{PASTA}/%04d.jpg', '-c:v', 'libx264', '-preset', 'slower',
                    '-crf', os.environ.get('CRF', '33'), '-pix_fmt', 'yuv420p', '-g', '48', '-movflags', '+faststart', '-an', VIDEO], check=True)
    print('feito:', VIDEO, os.path.getsize(VIDEO) // 1024, 'KB')


asyncio.run(filmar())
if not os.environ.get('DO_FIM') and len([f for f in os.listdir(PASTA) if f.endswith('.jpg')]) == POR_SEGUNDO * DURACAO:
    juntar()
