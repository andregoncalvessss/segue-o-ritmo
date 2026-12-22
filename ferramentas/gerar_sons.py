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

# 8) Sala de jogos (paragem do Segue o Ritmo no mapa, ciclo de 3.2 s): arpejo de consola antiga
seg = 3.2; n = int(SR * seg); passo = seg / 32
x = np.zeros(n)
NOTAS = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 783.99,
         440.0, 523.25, 659.25, 880.0, 659.25, 523.25, 493.88, 587.33]
tt = np.arange(int(SR * passo * 1.6)) / SR
for i in range(32):
    f = NOTAS[i % 16] * (2 if i in (15, 30, 31) else 1)
    quadrada = sum(np.sin(2 * np.pi * f * k * tt) / k for k in (1, 3, 5))  # poucos harmónicos: onda quadrada macia
    colocar(0.5 * quadrada * np.minimum(1, tt / 0.004) * np.exp(-tt / 0.05), i * passo)
    if i % 4 == 0:
        g = NOTAS[(i // 8) * 8 % 16] / 4
        colocar(0.8 * np.sin(2 * np.pi * g * tt) * np.minimum(1, tt / 0.004) * np.exp(-tt / 0.08), i * passo)
gravar('arcada', x, 0.7)

# 9) Avião (paragem do Voo das Argolas no mapa, ciclo de 2.4 s): motor a ronronar, pás da hélice e vento
seg = 2.4; n = int(SR * seg); t = np.arange(n) / SR
pas = 0.55 + 0.45 * np.sin(2 * np.pi * 15 * t) ** 2                       # 36 voltas certas em 2.4 s
ronrom = sum(a * np.sin(2 * np.pi * 92.5 * k * t + k) for k, a in ((1, 0.8), (2, 0.5), (3, 0.3), (4, 0.16)))
vento = ruido_periodico(seg, lambda f: passa_banda(f, 700, 0.6)) * (0.7 + 0.3 * np.sin(2 * np.pi * t / seg))
gravar('helice', ronrom * pas + 0.5 * vento * pas, 0.7)

# 10) Estádio (paragem da Baliza Maluca, ciclo de 3.2 s): palmas da claque, bombo e o rumor da bancada
seg = 3.2; n = int(SR * seg); t = np.arange(n) / SR
x = 0.22 * ruido_periodico(seg, lambda f: passa_banda(f, 850, 0.55)) * (0.8 + 0.2 * np.sin(2 * np.pi * 2 * t / seg))
tt = np.arange(int(SR * 0.16)) / SR
for batida in (0, 1, 2, 2.5, 3, 4, 4.5, 5, 5.5, 6.5, 7):                 # "pam, pam, pam-pam-pam..."
    for _ in range(7):                                                   # ninguém bate palmas ao mesmo tempo
        palma = rng.uniform(-1, 1, len(tt)) * np.exp(-tt / 0.016) * np.sin(2 * np.pi * rng.uniform(1100, 1900) * tt)
        colocar(0.28 * palma, batida * 0.4 + rng.uniform(0, 0.028))
    if batida == int(batida):
        colocar(0.7 * np.sin(2 * np.pi * (62 * tt + 1.1 * (1 - np.exp(-tt / 0.03)))) * np.minimum(1, tt / 0.003) * np.exp(-tt / 0.06), batida * 0.4)
gravar('claque', x, 0.7)

# 11) Orquestra (paragem do Maestro Maluco, ciclo de 4 s): xilofone por cima de um contrabaixo dedilhado
seg = 4.0; n = int(SR * seg); passo = seg / 16
x = np.zeros(n)
tt = np.arange(int(SR * 0.5)) / SR
for i, nota in enumerate([72, 76, 79, 84, 83, 79, 76, 74, 72, 76, 81, 84, 81, 77, 79, 71]):
    f = 440 * 2 ** ((nota - 69) / 12)
    colocar((np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * f * 3.93 * tt) * np.exp(-tt / 0.02)) * np.minimum(1, tt / 0.002) * np.exp(-tt / 0.09) * 0.5, i * passo)
for i, nota in enumerate([36, 43, 31, 38, 33, 40, 29, 31]):
    f = 440 * 2 ** ((nota + 12 - 69) / 12)
    colocar((np.sin(2 * np.pi * f * tt) + 0.4 * np.sin(4 * np.pi * f * tt)) * np.minimum(1, tt / 0.006) * np.exp(-tt / 0.16) * 0.8, i * passo * 2)
gravar('orquestra', x, 0.7)

# 12) Ondas (paragem da Salada Maluca, ciclo de 6 s): duas ondas a rebentar e uma gaivota ao longe
seg = 6.0; n = int(SR * seg)
t = np.arange(n) / SR
sopro = ruido_periodico(seg, lambda f: (f > 40) / (1 + (f / 700) ** 1.6))
fase = (t % 3.0) / 3.0
x = sopro * (0.18 + 0.82 * np.where(fase < 0.3, (fase / 0.3) ** 2, np.exp(-(fase - 0.3) * 4.2)))
for quando, f0 in [(1.7, 1500), (2.05, 1650), (4.6, 1420)]:
    tt = np.arange(int(SR * 0.26)) / SR
    f = f0 * (1 + 0.28 * np.sin(np.pi * tt / 0.26))
    colocar(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / 0.26) ** 2 * 0.16, quando)
gravar('ondas', x, 0.6)

# 13) Pizzicato (paragem do Museu Maluco, ciclo de 4.8 s): cordas em bicos de pés e estalos de dedos
seg = 4.8; n = int(SR * seg); passo = seg / 16
x = np.zeros(n)
tt = np.arange(int(SR * 0.4)) / SR
def corda(f, volume, dura):
    return volume * sum(np.sin(2 * np.pi * f * k * tt) * np.exp(-tt * k ** 0.7 / dura) / k ** 1.4 for k in range(1, 6)) * np.minimum(1, tt / 0.002)
for i, nota in enumerate([45, None, 52, None, 45, None, 51, None, 50, None, 53, None, 52, None, 49, 47]):
    if nota: colocar(corda(440 * 2 ** ((nota - 69) / 12), 0.9, 0.12), i * passo)
for i, nota in enumerate([69, None, 72, None, 71, None, None, None, 69, None, 72, 71, 69, None, 68, None]):
    if nota: colocar(corda(440 * 2 ** ((nota - 69) / 12), 0.4, 0.07), i * passo)
tt = np.arange(int(SR * 0.05)) / SR
for i in (2, 6, 10, 14):
    colocar(0.35 * rng.uniform(-1, 1, len(tt)) * np.sin(2 * np.pi * 2500 * tt) * np.exp(-tt / 0.008), i * passo)
gravar('pizzicato', x, 0.7)

# 14) Molas (paragem do Salto à Lua, ciclo de 3.2 s): "boing, boing" num trampolim e uma caixinha de música
seg = 3.2; n = int(SR * seg)
x = np.zeros(n)
tt = np.arange(int(SR * 0.6)) / SR
def boing(f, volume):
    freq = f * (1 + 1.6 * (1 - np.exp(-tt / 0.09))) * (1 + 0.16 * np.sin(2 * np.pi * 11 * tt) * np.exp(-tt / 0.2))
    return volume * np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-tt / 0.13) * np.minimum(1, tt / 0.004)
for i, f in enumerate([118, 132, 118, 157]):
    colocar(boing(f, 0.8), i * 0.8)
for i, nota in enumerate([84, 88, 91, 96, None, 93, 91, None, 86, 89, 93, 98, None, 96, 91, None]):
    if nota: colocar(0.16 * sum(np.sin(2 * np.pi * 440 * 2 ** ((nota - 69) / 12) * k * tt) * np.exp(-tt * k / 0.16) / k ** 1.6 for k in (1, 2, 4)), i * 0.2)
gravar('molas', x, 0.7)

# 15) Riacho (paragem da Canoa Maluca, ciclo de 4.6 s): água a correr, tambores da selva, marimba e uma rã
seg = 4.6154; n = int(SR * seg); passo = seg / 16; t = np.arange(n) / SR
agua = ruido_periodico(seg, lambda f: passa_banda(f, 900, 0.5) + 0.5 * passa_banda(f, 2600, 0.35))
x = 0.3 * agua * (0.65 + 0.2 * np.sin(2 * np.pi * 3 * t / seg) + 0.15 * np.sin(2 * np.pi * 7 * t / seg + 1))
tt = np.arange(int(SR * 0.5)) / SR
for i in range(26): # bolhas
    f0 = rng.uniform(420, 900)
    colocar(0.07 * np.sin(2 * np.pi * (f0 * tt + f0 * 2.2 * tt ** 2)) * np.exp(-tt / 0.03), rng.uniform(0, seg - 0.6))
for i, f in enumerate([84, 0, 104, 156, 84, 156, 104, 0] * 2): # tambores
    if f: colocar((0.7 if f < 150 else 0.35) * np.sin(2 * np.pi * (f * 0.6 * tt + f * 0.05 * (1 - np.exp(-tt / 0.03)))) * np.exp(-tt / 0.1) * np.minimum(1, tt / 0.002), i * passo)
for i, nota in enumerate([72, None, 76, 79, None, 76, 79, None, 74, None, 79, 83, None, 79, 74, None]):
    if nota:
        f = 440 * 2 ** ((nota - 69) / 12)
        colocar(0.3 * (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(2 * np.pi * f * 3.93 * tt) * np.exp(-tt / 0.02)) * np.exp(-tt / 0.09) * np.minimum(1, tt / 0.002), i * passo)
for d in (0, 0.17): # rã
    colocar(0.16 * np.sin(2 * np.pi * 620 * tt) * (np.sin(2 * np.pi * 31 * tt) > 0) * np.exp(-tt / 0.06), 3.2 + d)
gravar('riacho', x, 0.7)

# 16) Esfregão (paragem do Limpa-Vidros, ciclo de 4.4 s): esponja a chiar no vidro, assobio, dedos, tuba e bolhas
seg = 4.4444; n = int(SR * seg); passo = seg / 16; x = np.zeros(n)
def chio(f0, f1, dura, volume): # esponja no vidro
    u = np.arange(int(SR * dura)) / SR; f = f0 + (f1 - f0) * u / dura + 45 * np.sin(2 * np.pi * 24 * u)
    return volume * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * u / dura) ** 0.7
for i, (a, b) in enumerate([(900, 1400), (1400, 950), (980, 1500), (1500, 900)]):
    colocar(chio(a, b, 0.21, 0.13), (1 + 2 * i) * passo); colocar(chio(a, b, 0.21, 0.13), (9 + 2 * i) * passo)
tt = np.arange(int(SR * 0.6)) / SR
for i, f in enumerate([130.81, 196, 98, 146.83, 130.81, 196, 98, 123.47]): # tuba
    colocar(0.5 * (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt / 0.13) * np.minimum(1, tt / 0.01), i * 2 * passo)
dedos = rng.uniform(-1, 1, int(SR * 0.05)); dedos = np.diff(dedos, prepend=0) * np.exp(-np.arange(len(dedos)) / SR / 0.008)
for i in (2, 6, 10, 14): colocar(0.4 * dedos, i * passo)
for i, nota in enumerate([76, None, 79, None, 84, None, 79, 76, 74, None, 79, None, 83, 81, 79, None]): # assobio
    if nota:
        f = 440 * 2 ** ((nota - 69) / 12); u = np.arange(int(SR * 0.42)) / SR
        colocar(0.2 * np.sin(2 * np.pi * (f * u - f * 0.0012 * np.exp(-u / 0.03)) + 0.25 * np.sin(2 * np.pi * 5.5 * u)) * np.minimum(1, u / 0.04) * np.minimum(1, (0.42 - u) / 0.12), i * passo)
for i in range(14): # bolhas a rebentar
    f0 = rng.uniform(700, 1500)
    colocar(0.07 * np.sin(2 * np.pi * (f0 * tt + f0 * 3 * tt ** 2)) * np.exp(-tt / 0.02), rng.uniform(0, seg))
gravar('esfregao', x, 0.7)

# 17) Assombro (paragem da Mansão Maluca, ciclo de 4.6 s): vento, relógio, uma voz que desliza e um mocho
seg = 4.6154; n = int(SR * seg); passo = seg / 16; x = np.zeros(n)
tt = np.arange(n) / SR
nucleo = np.hanning(120); vento = rng.uniform(-1, 1, n)
vento = np.convolve(np.concatenate([vento[-119:], vento]), nucleo / nucleo.sum(), 'valid')[:n] # (fechado em círculo, para o ciclo não se notar)
x += 0.9 * vento * (0.55 + 0.45 * np.sin(4 * np.pi * tt / seg))
for i in range(16): # tiquetaque
    u = np.arange(int(SR * 0.03)) / SR
    colocar((0.22 if i % 2 == 0 else 0.13) * np.sin(2 * np.pi * (2400 if i % 2 == 0 else 1800) * u) * np.exp(-u / 0.004), i * passo)
for i, nota in enumerate([69, 76, 74, 71]): # voz: chega a cada nota a deslizar e a tremer
    f = 440 * 2 ** ((nota - 69) / 12); dura = passo * 3.6; u = np.arange(int(SR * dura)) / SR
    fr = f * (1 - 0.12 * np.exp(-u / 0.07)) + 8 * np.sin(2 * np.pi * 5.5 * u)
    colocar(0.24 * np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.minimum(1, u / 0.12) * np.minimum(1, (dura - u) / 0.2), i * 4 * passo)
for i, nota in enumerate([45, 52, 45, 52, 50, 57, 52, 44]): # baixo em bicos de pés
    f = 440 * 2 ** ((nota - 69) / 12); u = np.arange(int(SR * 0.4)) / SR
    colocar(0.42 * (np.sin(2 * np.pi * f * u) + 0.35 * np.sin(4 * np.pi * f * u)) * np.exp(-u / 0.1) * np.minimum(1, u / 0.008), i * 2 * passo)
for quando, dura in ((6.5, 0.16), (7.7, 0.16), (8.5, 0.42)): # mocho
    u = np.arange(int(SR * dura)) / SR
    colocar(0.3 * np.sin(2 * np.pi * (392 * u - 30 * u ** 2)) * np.sin(np.pi * u / dura) ** 0.6, quando * passo)
gravar('assombro', x, 0.7)
