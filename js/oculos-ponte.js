/*
 * oculos-ponte.js — Óculos de cartão com o corpo todo: o telemóvel mostra o jogo e o computador vê a pessoa.
 *
 * Porquê: uns óculos a sério custam centenas de euros; uns de cartão, com o telemóvel lá dentro, custam quase nada, mas não
 * têm comandos nem sabem onde estão os braços. Só que esse trabalho já o faz a câmara do computador. Então o jogo corre no
 * telemóvel (index.html?oculos=1234) e o computador manda-lhe os pontos do corpo, pela mesma ligação direta da plateia:
 * 13 pares de números, umas 30 vezes por segundo. A imagem da câmara nunca sai do computador.
 *
 * Os óculos que têm comandos (Quest, Pico…) não precisam do computador: basta abrir lá o jogo com ?oculos.
 *
 *   No computador:   SOR.ponte.abrir()   ao entrar no ecrã 'ecra-oculos': arranja o código e o QR
 *   Nos óculos:      SOR.ponte.chegar()  ao abrir a página com ?oculos ou ?oculos=1234
 *   SOR.ponte.nosOculos                  esta página é a que vai para dentro dos óculos?
 */
SOR.ponte = (function () {
  const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search);
  const nosOculos = params.has('oculos'), pedido = (params.get('oculos') || '').replace(/\D/g, '');
  const cfg = () => SOR.config.OCULOS, pontos = () => SOR.PONTOS_PLATEIA;
  const dizer = (texto) => document.dispatchEvent(new CustomEvent('sor-voz', { detail: { texto, chave: 'oculos-ponte', repetirMs: 0, prioridade: 2 } }));
  const estado = (texto) => { $('oculos-estado').textContent = SOR.utils.semPartir(texto); };

  /* ---------------- No computador: mandar o corpo ---------------- */
  let sala = null, codigo = '', ligados = 0, proxima = 0;
  const base = () => (['localhost', '127.0.0.1', ''].includes(location.hostname) ? SOR.config.COMANDO.URL_PUBLICO.replace('comando.html', '') : new URL('.', location.href).href);
  async function abrir() {
    if (nosOculos) return;
    SOR.oculos.podem().then((sim) => { $('btn-oculos-entrar').hidden = !sim; }); // (óculos ligados a este computador)
    const [sitio, ...resto] = `${base().replace(/^https?:\/\//, '')}?oculos`.split('/'); // (em dois pedaços, para não partir a meio de uma palavra)
    $('oculos-endereco').replaceChildren(...[sitio, `/${resto.join('/')}`].map((t) => { const s = document.createElement('span'); s.textContent = t; return s; }));
    if (sala) { contar(); return; }
    if (typeof Peer === 'undefined') { estado('Sem internet não dá para ligar os óculos.'); return; }
    estado('A arranjar um código…');
    sala = SOR.ligacao.criarPlateia({
      aoCodigo(c) {
        codigo = c;
        const qr = qrcode(0, 'M');
        qr.addData(`${base()}?oculos=${codigo}`);
        qr.make();
        $('oculos-qr').innerHTML = qr.createSvgTag({ cellSize: 5, margin: 2 });
        contar();
      },
      aoEntrar() { ligados++; contar(); dizer('Óculos ligados. Senta-te em frente a este computador, para eu te ver os braços.'); },
      aoSair() { ligados--; contar(); },
      aoMensagem() {},
      aoErro: estado,
    }, 1, 'oculos');
  }
  function contar() { estado(ligados ? '✔ Óculos ligados: senta-te à frente da câmara' : codigo ? 'À espera dos óculos…' : 'A arranjar um código…'); }
  document.addEventListener('sor-pose', ({ detail: { pose, t } }) => {
    if (!ligados || t < proxima) return;
    proxima = t + cfg().DE_QUANTO_MS;
    const p = pose && pontos().flatMap((nome) => { const k = pose[nome]; return k && k.confidence >= SOR.config.CONFIANCA_MIN ? [Math.round(k.x), Math.round(k.y)] : [-1, -1]; });
    sala.enviar({ tipo: 'pose', p, d: Math.round(SOR.detetorPose._duracao || 0) });
  });

  /* ---------------- Nos óculos: receber o corpo ---------------- */
  let ligacao = null;
  function corpo(v) {
    if (!v) return null;
    const p = { keypoints: [] };
    pontos().forEach((name, i) => { const x = v[i * 2], y = v[i * 2 + 1]; p[name] = { name, x, y, confidence: x < 0 && y < 0 ? 0 : 0.9 }; p.keypoints.push(p[name]); });
    return p;
  }
  async function chegar() {
    document.body.classList.add('nos-oculos');
    const sim = await SOR.oculos.podem();
    $('btn-oculos-entrar').hidden = !sim;
    if (!sim) {
      estado('Este browser não tem realidade virtual. Experimenta o Chrome num telemóvel Android ou o browser de uns óculos VR.');
      return;
    }
    if (ligacao && ligacao.ligado) return; // (tirou os óculos e voltou a este ecrã: continua ligado)
    if (!pedido) { estado('Senta-te, com espaço à volta para os braços, e carrega no botão.'); return; }
    estado('A ligar ao computador…');
    ligacao = SOR.ligacao.ligarAoJogo(pedido, {
      aoLigar() { estado('✔ Ligado. Carrega no botão, põe o telemóvel nos óculos e senta-te à frente do computador.'); },
      aoMensagem(m) {
        if (m.tipo !== 'pose') return;
        SOR.detetorPose.demoraFora = m.d; // (os jogos de ritmo descontam o que a câmara demora)
        SOR.oculos.corpoDeFora(corpo(m.p));
      },
      aoPerder() { estado('Perdi o computador. A tentar outra vez…'); },
      aoDesligar(porque) { estado(porque === 'cheia' ? 'Já há uns óculos ligados a esse computador.' : 'O computador desligou-se. Lê o código outra vez.'); },
      aoErro: estado,
    }, { porta: 'oculos' });
  }

  return { abrir, chegar, nosOculos, get codigo() { return codigo; }, get ligacao() { return ligacao; } };
})();
