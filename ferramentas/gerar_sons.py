# gerar_sons.py — Gera os sons do som posicional (assets/sons/3d/*.wav), sintetizados de raiz
# (sem licenças de terceiros). Não faz parte do jogo: só serve para voltar a criar os ficheiros.
#
#   python3 ferramentas/gerar_sons.py        (precisa de numpy)
#
# WAV e não MP3: o MP3 acrescenta silêncio no início e no fim, o que dá um "buraco" nos sons em ciclo.
# Os ciclos (loop) são periódicos: o ruído é criado no domínio da frequência (irfft), por isso
# o fim encaixa no início sem estalido.
import numpy as np, os, sys
SR = 22050  # chega para estes sons e o ficheiro fica com metade do tamanho
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sons', '3d')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

def ruido_periodico(seg, forma):
    """Ruído com N amostras exatas (periódico), espectro |H(f)| = forma(f)."""
    n = int(SR * seg)
    f = np.fft.rfftfreq(n, 1 / SR)
    mag = forma(np.maximum(f, 1.0))
    fase = rng.uniform(0, 2 * np.pi, len(f))
    x = np.fft.irfft(mag * np.exp(1j * fase), n)
    return x / (np.max(np.abs(x)) + 1e-9)

def passa_banda(f, c, larg):
    return np.exp(-0.5 * ((np.log(f) - np.log(c)) / larg) ** 2)

def impulso(n, t, freq, decai, seg_total):
    """Clique curto (seno amortecido) colocado em t (s), dentro de um sinal de n amostras (circular)."""
    x = np.zeros(n)
    dur = int(SR * decai * 6)
    tt = np.arange(dur) / SR
    som = np.sin(2 * np.pi * freq * tt) * np.exp(-tt / decai)
    i0 = int(t * SR)
    for k in range(dur):
        x[(i0 + k) % n] += som[k]
    return x

def tom(seg, freqs, decai, ataque=0.003):
    t = np.arange(int(SR * seg)) / SR
    x = sum(a * np.sin(2 * np.pi * f * t) for f, a in freqs)
    env = np.minimum(1, t / ataque) * np.exp(-t / decai)
    return x * env

def gravar(nome, x, volume=0.9):
    x = x / (np.max(np.abs(x)) + 1e-9) * volume
    wav = os.path.join(OUT, nome + '.wav')
    import wave
    with wave.open(wav, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())
    print(nome, round(len(x) / SR, 2), 's', os.path.getsize(wav) // 1024, 'KB')

# 1) Comboio a passar (ciclo de 2 s): ronco grave + motor + "ta-dum ta-dum" das rodas nos carris
seg = 2.0; n = int(SR * seg); t = np.arange(n) / SR
ronco = ruido_periodico(seg, lambda f: 1 / f ** 0.9 * (f < 600)) * 0.9
motor = 0.35 * np.sin(2 * np.pi * 55 * t) + 0.2 * np.sin(2 * np.pi * 110 * t) + 0.1 * np.sin(2 * np.pi * 165 * t)
rodas = sum(impulso(n, tc, 1400, 0.012, seg) + 0.7 * impulso(n, tc, 900, 0.02, seg)
            for tc in (0.0, 0.13, 0.5, 0.63, 1.0, 1.13, 1.5, 1.63))
gravar('comboio', ronco + motor + 0.9 * rodas)

# 2) Trânsito (ciclo de 4 s): carros a passar (ruído médio que cresce e baixa) + motor
seg = 4.0; n = int(SR * seg); t = np.arange(n) / SR
base = ruido_periodico(seg, lambda f: passa_banda(f, 350, 0.9))
ondas = 0.35 + 0.65 * (np.sin(np.pi * t / 2.0) ** 4 + 0.6 * np.sin(np.pi * (t + 1.3) / 1.0) ** 6) / 1.6
motor = 0.25 * np.sin(2 * np.pi * 70 * t + 3 * np.sin(2 * np.pi * 0.5 * t))
gravar('transito', base * ondas + motor * ondas, 0.8)

# 3) Chuva (ciclo de 4 s): chiado agudo + gotas aleatórias
seg = 4.0; n = int(SR * seg)
chiado = ruido_periodico(seg, lambda f: passa_banda(f, 4500, 0.8)) * 0.5
gotas = sum(impulso(n, rng.uniform(0, seg), rng.uniform(2500, 6000), 0.004, seg) * rng.uniform(0.2, 0.8)
            for _ in range(90))
gravar('chuva', chiado + 0.5 * gotas, 0.7)

# 4) Batida (ciclo de 4 tempos a 100 bpm = 2.4 s): bombo, tarola e pratos, como no Muro Maluco
seg = 2.4; n = int(SR * seg); b = seg / 4
x = np.zeros(n)
def colocar(som, tc):
    i0 = int(tc * SR)
    for k in range(len(som)): x[(i0 + k) % n] += som[k]
tt = np.arange(int(SR * 0.35)) / SR
bombo = np.sin(2 * np.pi * (50 + 90 * np.exp(-tt / 0.03)) * tt) * np.exp(-tt / 0.12)
tarola_r = rng.uniform(-1, 1, int(SR * 0.2)) * np.exp(-np.arange(int(SR * 0.2)) / SR / 0.05)
prato_r = rng.uniform(-1, 1, int(SR * 0.06)); prato_r = np.diff(prato_r, prepend=0) * np.exp(-np.arange(len(prato_r)) / SR / 0.015)
for i in range(4):
    colocar(bombo, i * b)
    if i in (1, 3): colocar(0.6 * tarola_r, i * b)
    colocar(0.35 * prato_r, i * b + b / 2)
gravar('batida', x, 0.85)

# 5) Motor ao ralenti (garagem, ciclo de 1.2 s)
seg = 1.2; n = int(SR * seg); t = np.arange(n) / SR
pulsos = (0.5 + 0.5 * np.sin(2 * np.pi * 25 * t)) ** 3
motor = (np.sin(2 * np.pi * 50 * t) + 0.5 * np.sin(2 * np.pi * 100 * t) + 0.3 * np.sin(2 * np.pi * 150 * t)) * (0.4 + 0.6 * pulsos)
motor += 0.25 * ruido_periodico(seg, lambda f: passa_banda(f, 300, 0.6)) * pulsos
gravar('motor', motor, 0.75)

# 6) Moeda/fruta a cair (Chuva de Coisas): "plim" curto
plim = tom(0.5, [(1318.5, 1.0), (1975.5, 0.6), (2637, 0.35)], 0.12)
segundo = tom(0.43, [(1760, 0.7), (2637, 0.4)], 0.1)
i0 = int(SR * 0.07)
plim[i0:i0 + len(segundo)] += segundo[:len(plim) - i0]
gravar('plim', plim, 0.8)

# 7) Bomba: rastilho a chiar ("tsss")
t = np.arange(int(SR * 0.7)) / SR
chiar = rng.uniform(-1, 1, len(t)); chiar = np.diff(chiar, prepend=0)
estalos = (rng.uniform(0, 1, len(t)) > 0.9985) * rng.uniform(0.5, 1, len(t))
env = np.minimum(1, t / 0.05) * np.minimum(1, (0.7 - t) / 0.2)
gravar('bomba', (0.6 * chiar + estalos) * env, 0.7)
