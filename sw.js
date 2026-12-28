/*
 * sw.js — Service worker: o jogo continua a abrir quando a internet falha.
 *
 * Porquê: as bibliotecas (A-Frame, ml5…) vêm da internet, e o jogo também. Numa apresentação ou
 * num lar com uma rede fraca, bastava ela falhar para não haver jogo.
 *
 * Regra: a rede vem SEMPRE primeiro, por isso nunca se fica com uma versão antiga; cada ficheiro que chega
 * fica guardado e só se usa a cópia se a rede falhar ou demorar mais de ESPERA_MS. Sem internet só não há
 * telemóvel como comando (a ligação precisa dela) nem comandos de voz.
 *
 * Registado em js/sem-rede.js.
 */
const GUARDADOS = 'segue-o-ritmo-2', ESPERA_MS = 6000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const guardar = async (pedido, resposta) => {
  // (as bibliotecas de outros sites dão respostas "opacas": não se podem ler, mas podem-se guardar)
  if (resposta && (resposta.ok || resposta.type === 'opaque') && resposta.status !== 206) await (await caches.open(GUARDADOS)).put(pedido, resposta);
};
const copia = (pedido) => caches.match(pedido).then((r) => r || caches.match(pedido, { ignoreSearch: new URL(pedido.url).origin === location.origin, ignoreVary: true }));

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url);
  if (request.method !== 'GET' || !url.protocol.startsWith('http') || /peerjs/.test(url.pathname + url.host) && !/\.js$/.test(url.pathname)) return;
  e.respondWith((async () => {
    const rede = fetch(request).then((resposta) => { e.waitUntil(guardar(request, resposta.clone())); return resposta; });
    const tarde = new Promise((r) => setTimeout(r, ESPERA_MS)).then(() => copia(request)).then((r) => r || rede);
    try { return await Promise.race([rede, tarde]); } catch (erro) {
      const guardada = await copia(request);
      if (guardada) return guardada;
      throw erro;
    }
  })());
});

/* Na primeira visita, a página carrega antes de haver service worker: ela diz o que carregou e guarda-se agora.
 * Os sons e os modelos que só aparecem mais tarde descobrem-se pelos nomes escritos no código. */
const buscar = async (url) => {
  const ja = await caches.match(url);
  if (ja) return ja;
  const pedido = new Request(url, new URL(url).origin === location.origin ? {} : { mode: 'no-cors' }), resposta = await fetch(pedido);
  await guardar(pedido, resposta.clone());
  return resposta;
};
const NO_CODIGO = /assets\/[\w./-]+\.(?:glb|wav|mp3|png|svg|jpg|json)/g;
const TEXTURAS = ['assets/modelos/corrida/Textures/colormap.png', 'assets/modelos/plataformas/Textures/colormap.png']; // (pedidas de dentro dos .glb)
const MODELO = ['assets/modelo/corpo-1.bin', 'assets/modelo/corpo-2.bin']; // (pedidos de dentro de corpo.json)
const PAGINAS = ['evolucao.html']; // (a folha para imprimir também abre sem internet)
self.addEventListener('message', (e) => {
  if (!e.data || e.data.tipo !== 'guardar') return;
  e.waitUntil((async () => {
    const feitos = await Promise.allSettled(e.data.urls.map(buscar)), meus = new Set([...TEXTURAS, ...MODELO, ...PAGINAS]);
    for (const { value } of feitos) {
      if (!value || value.type === 'opaque' || !new URL(value.url).pathname.endsWith('.js') || new URL(value.url).origin !== location.origin) continue;
      for (const nome of (await value.clone().text()).match(NO_CODIGO) || []) meus.add(nome);
    }
    await Promise.allSettled([...meus].map((nome) => buscar(new URL(nome, self.registration.scope).href)));
  })());
});
