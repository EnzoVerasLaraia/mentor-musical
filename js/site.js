/* Joel Mesquita, mentor musical. Sem build: GSAP, ScrollTrigger e Lenis ficam em js/vendor. */
(() => {
  'use strict';

  const WHATSAPP = '5561995559323';
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const temGsap = !!(window.gsap && window.ScrollTrigger);
  const anima = temGsap && !calmo;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const linkWa = (texto) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;
  const limita = (v, a, b) => Math.min(b, Math.max(a, v));

  if (anima) document.documentElement.classList.add('anima');
  $$('[data-wa]').forEach((a) => { a.href = linkWa(a.dataset.wa); });

  /* ---------- Rolagem ---------- */
  let lenis = null;
  if (temGsap) gsap.registerPlugin(ScrollTrigger);
  if (anima && window.Lenis) {
    lenis = new Lenis({ lerp: 0.12, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- Menu ---------- */
  const abre = $('.abre-menu');
  const menu = (aberto) => {
    document.body.classList.toggle('menu-aberto', aberto);
    abre.setAttribute('aria-expanded', aberto);
    abre.setAttribute('aria-label', aberto ? 'Fechar menu' : 'Abrir menu');
    if (lenis) aberto ? lenis.stop() : lenis.start();
  };
  abre.addEventListener('click', () => menu(abre.getAttribute('aria-expanded') !== 'true'));
  $$('.menu a').forEach((a) => a.addEventListener('click', () => menu(false)));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('menu-aberto')) { menu(false); abre.focus(); }
  });
  matchMedia('(min-width: 861px)').addEventListener('change', (e) => { if (e.matches) menu(false); });

  const secoes = $$('.menu a').map((a) => [a, $(a.hash)]);
  const visto = new IntersectionObserver((es) => es.forEach((e) => {
    const par = secoes.find(([, s]) => s === e.target);
    if (e.isIntersecting) par[0].setAttribute('aria-current', 'true'); else par[0].removeAttribute('aria-current');
  }), { rootMargin: '-45% 0px -54% 0px' });
  secoes.forEach(([, s]) => visto.observe(s));

  /* ---------- Som ---------- */
  let ctx = null;
  const audio = () => {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  function soar(midi, { ganho = 0.22, dura = 1.6, parciais = [1, 0.45, 0.2, 0.1, 0.05] } = {}) {
    const c = audio(); if (!c) return;
    const t = c.currentTime, saida = c.createGain();
    saida.gain.setValueAtTime(0, t);
    saida.gain.linearRampToValueAtTime(ganho, t + 0.006);
    saida.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    saida.connect(c.destination);
    parciais.forEach((p, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = hz(midi) * (i + 1) * (1 + 0.0004 * i * i);
      g.gain.setValueAtTime(p, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dura / (1 + i * 0.55));
      o.connect(g).connect(saida); o.start(t); o.stop(t + dura);
    });
  }

  /* ---------- Letras com volume ---------- */
  function Voz(h) {
    $$('.linha', h).forEach((l) => {
      l.innerHTML = [...l.textContent].map((c) => `<span class="letra">${c}</span>`).join('');
    });
    const letras = $$('.letra', h).map((el) => ({ el, v: 0, alvo: 0, x: 0, y: 0 }));
    let raio = 200, vivo = false;
    const medir = () => {
      const base = h.getBoundingClientRect();
      raio = Math.max(110, parseFloat(getComputedStyle(h).fontSize) * 1.7);
      letras.forEach((l) => { const r = l.el.getBoundingClientRect(); l.x = r.left - base.left + r.width / 2; l.y = r.top - base.top + r.height / 2; });
    };
    const passo = () => {
      let mexe = false;
      letras.forEach((l) => {
        const d = l.alvo - l.v;
        if (Math.abs(d) > 0.004) { l.v += d * (d > 0 ? 0.2 : 0.07); mexe = true; } else l.v = l.alvo;
        l.el.style.setProperty('--v', l.v.toFixed(3));
      });
      if (mexe) requestAnimationFrame(passo); else vivo = false;
    };
    const acorda = () => { if (!vivo) { vivo = true; requestAnimationFrame(passo); } };
    return {
      medir,
      perto(cx, cy) {
        const base = h.getBoundingClientRect();
        letras.forEach((l) => {
          const d = Math.hypot(cx - base.left - l.x, (cy - base.top - l.y) * 1.15);
          l.alvo = limita(1 - d / raio, 0, 1) ** 1.2;
        });
        acorda();
      },
      solta() { letras.forEach((l) => { l.alvo = 0; }); acorda(); },
      onda() {
        letras.forEach((l, i) => {
          setTimeout(() => { l.alvo = 1; acorda(); }, i * 34);
          setTimeout(() => { l.alvo = 0; acorda(); }, i * 34 + 300);
        });
      },
    };
  }
  const vozes = $$('.voz').map((h) => {
    const v = Voz(h), sec = h.closest('section');
    if (!calmo) {
      if (matchMedia('(hover: hover)').matches) {
        sec.addEventListener('pointermove', (e) => v.perto(e.clientX, e.clientY));
        sec.addEventListener('pointerleave', () => v.solta());
      } else {
        h.addEventListener('pointerdown', (e) => { v.perto(e.clientX, e.clientY); setTimeout(() => v.solta(), 260); });
      }
    }
    return v;
  });

  /* ---------- As cinco cordas são as linhas da pauta: Mi Sol Si Ré Fá ---------- */
  const hero = $('.hero'), telaCordas = $('.cordas'), cc = telaCordas.getContext('2d');
  const LINHAS = [77, 74, 71, 67, 64];
  const cordas = LINHAS.map((midi, i) => ({ midi, i, y: 0, amp: 0, px: 0.5, t: 0 }));
  let cw = 0, ch = 0, rodando = false, comSom = false, tinta = '#E3C56C';
  function medirCordas() {
    const d = Math.min(devicePixelRatio || 1, 2);
    cw = hero.clientWidth; ch = hero.clientHeight;
    telaCordas.width = cw * d; telaCordas.height = ch * d; cc.setTransform(d, 0, 0, d, 0, 0);
    const movel = getComputedStyle(hero).display === 'flex', ret = $('.hero-retrato');
    const centro = movel ? ret.offsetTop + ret.offsetHeight * 0.55 : ch * 0.52;
    const vao = movel ? ret.offsetHeight * 0.13 : ch * 0.135;
    // as cordas saem de onde o texto termina, sem riscar a leitura
    tinta = cc.createLinearGradient(0, 0, cw, 0);
    const fim = movel ? 0 : limita(Math.max(...$$('.linha .letra:last-child, .hero-sub, .btn-texto', hero).map((e) => e.getBoundingClientRect().right)) / cw + 0.05, 0.3, 0.62);
    if (!movel) { tinta.addColorStop(0, 'rgb(227 197 108 / 0)'); tinta.addColorStop(fim - 0.08, 'rgb(227 197 108 / 0)'); }
    tinta.addColorStop(fim, 'rgb(227 197 108 / .6)'); tinta.addColorStop(1, 'rgb(227 197 108 / .6)');
    cordas.forEach((c, i) => { c.y = centro + (i - 2) * vao; });
    desenhar(performance.now());
  }
  function desenhar(agora) {
    cc.clearRect(0, 0, cw, ch);
    cc.strokeStyle = tinta; cc.lineWidth = 2;
    let viva = false;
    cordas.forEach((c) => {
      const s = (agora - c.t) / 1000, a = c.amp * Math.exp(-s * 2.1);
      cc.beginPath();
      if (Math.abs(a) < 0.25) { cc.moveTo(0, c.y); cc.lineTo(cw, c.y); } else {
        viva = true;
        const osc = Math.cos(s * (30 + (4 - c.i) * 5)), abre2 = 0.12 + Math.min(s, 1) * 0.45;
        for (let x = 0; x <= cw; x += 10) {
          const u = x / cw, ponta = Math.sin(Math.PI * u);
          cc.lineTo(x, c.y + a * osc * ponta * Math.exp(-(((u - c.px) / abre2) ** 2)));
        }
      }
      cc.stroke();
    });
    return viva;
  }
  const laco = (t) => { if (desenhar(t)) requestAnimationFrame(laco); else rodando = false; };
  function pincar(c, x, forca) {
    c.amp = limita(forca, 8, 34); c.px = x / cw; c.t = performance.now();
    if (comSom) soar(c.midi, { ganho: 0.1, dura: 2.2, parciais: [1, 0.6, 0.35, 0.2, 0.12, 0.06] });
    if (!rodando) { rodando = true; requestAnimationFrame(laco); }
  }
  if (!calmo) {
    let yAnt = null;
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect(), y = e.clientY - r.top, x = e.clientX - r.left;
      if (yAnt !== null) cordas.forEach((c) => { if ((yAnt - c.y) * (y - c.y) < 0) pincar(c, x, Math.abs(y - yAnt) * 1.1 + 6); });
      yAnt = y;
    });
    hero.addEventListener('pointerleave', () => { yAnt = null; });
  }
  const btSom = $('.som');
  if (calmo) btSom.hidden = true;
  btSom.addEventListener('click', () => {
    comSom = !comSom; audio();
    btSom.setAttribute('aria-pressed', comSom);
    $('span', btSom).textContent = comSom ? 'Som ligado, passe pelas cordas' : 'Ouvir as cordas';
    if (comSom) cordas.slice().reverse().forEach((c, i) => setTimeout(() => pincar(c, cw * 0.3, 18), i * 110));
  });

  /* ---------- Aulas: roda de ícones ---------- */
  const aulas = $('.aulas'), abas = $$('.abas button'), paineis = $$('.aula'), glifos = $$('.medalha-disco svg'), orbita = $('.orbita');
  const ULTIMA = abas.length - 1, roda = { pos: 0 };
  const passas = $$('.passa');
  let atual = 0, cena = null, destino = null, soltaDestino = 0;
  aulas.classList.add('roda');
  // cada ícone sai da distância até a posição da roda: trocar de rumo no meio nunca dá salto
  const girar = () => {
    glifos.forEach((g, i) => {
      const d = i - roda.pos, a = Math.min(Math.abs(d), 1);
      g.style.transform = `translateY(${(d * 128).toFixed(2)}%) rotate(${(d * 32).toFixed(2)}deg) scale(${(1 - a * 0.45).toFixed(3)})`;
      g.style.opacity = (1 - a * a).toFixed(3);
    });
    aulas.style.setProperty('--prog', limita((roda.pos + 1) / abas.length, 0, 1).toFixed(4));
    orbita.style.transform = `rotate(${(roda.pos * 360 / abas.length).toFixed(2)}deg)`;
  };
  const rodarAte = (p, tempo) => {
    if (!anima) { roda.pos = p; girar(); return; }
    gsap.to(roda, { pos: p, duration: tempo, ease: 'power3.out', overwrite: true, onUpdate: girar });
  };
  const marcar = (i) => {
    if (i === atual) return;
    paineis.forEach((p, k) => { p.style.setProperty('--lado', k < i ? -1 : 1); p.classList.toggle('ativa', k === i); });
    abas.forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; });
    passas[0].disabled = i === 0; passas[1].disabled = i === ULTIMA;
    atual = i;
  };
  const irPara = (i) => {
    marcar(i); rodarAte(i, 0.9);
    if (!cena) return;
    // a página acompanha sem fazer a roda voltar no caminho
    destino = i; clearTimeout(soltaDestino); soltaDestino = setTimeout(() => { destino = null; }, 1200);
    const y = cena.start + (cena.end - cena.start) * (i / ULTIMA);
    if (lenis) lenis.scrollTo(y, { duration: 0.9 }); else scrollTo(0, y);
  };
  abas.forEach((b, i) => {
    b.addEventListener('click', () => irPara(i));
    b.addEventListener('keydown', (e) => {
      const n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: ULTIMA }[e.key];
      if (n === undefined || !abas[n]) return;
      e.preventDefault(); abas[n].focus({ preventScroll: true }); irPara(n);
    });
  });
  passas.forEach((b, k) => b.addEventListener('click', () => irPara(limita(atual + (k ? 1 : -1), 0, ULTIMA))));
  // deslizar na medalha: a roda segue o dedo e assenta na aula vizinha
  const palma = $('.aulas-dir');
  let dedo = null;
  palma.addEventListener('touchstart', (e) => { const t = e.touches[0]; dedo = { x: t.clientX, y: t.clientY, dx: 0, lado: null }; destino = null; }, { passive: true });
  palma.addEventListener('touchmove', (e) => {
    if (!dedo) return;
    const t = e.touches[0]; dedo.dx = t.clientX - dedo.x;
    const dy = t.clientY - dedo.y;
    if (dedo.lado === null && Math.hypot(dedo.dx, dy) > 8) dedo.lado = Math.abs(dedo.dx) > Math.abs(dy);
    if (dedo.lado) rodarAte(limita(atual - dedo.dx / palma.clientWidth, -0.2, ULTIMA + 0.2), 0.25);
  }, { passive: true });
  const soltar = () => {
    if (dedo && dedo.lado) irPara(limita(atual + (Math.abs(dedo.dx) > 36 ? -Math.sign(dedo.dx) : 0), 0, ULTIMA));
    dedo = null;
  };
  palma.addEventListener('touchend', soltar);
  palma.addEventListener('touchcancel', soltar);
  addEventListener('wheel', () => { destino = null; }, { passive: true });
  girar();
  if (anima) {
    // no celular, um balanço curto na chegada mostra que a medalha se move
    ScrollTrigger.create({
      trigger: '.medalha', start: 'top 55%', once: true,
      onEnter: () => {
        if (innerWidth > 860 || atual !== 0) return;
        rodarAte(0.24, 0.45); setTimeout(() => { if (atual === 0 && !dedo) rodarAte(0, 0.8); }, 420);
      },
    });
    gsap.matchMedia().add('(min-width: 861px) and (min-height: 600px), (max-width: 860px) and (min-height: 660px)', () => {
      aulas.classList.add('fixa');
      cena = ScrollTrigger.create({
        trigger: '.aulas-cena', start: 'top top', end: 'bottom bottom', invalidateOnRefresh: true,
        onUpdate: (t) => {
          // inclina de leve com a rolagem e só gira ao mudar de aula, para nunca parar entre dois ícones
          const bruto = t.progress * ULTIMA, i = Math.round(bruto);
          if (destino !== null || (dedo && dedo.lado)) return;
          marcar(i);
          rodarAte(i + (bruto - i) * 0.16, 0.85);
        },
      });
      return () => { aulas.classList.remove('fixa'); cena = null; };
    });
  }
  $$('details').forEach((d) => d.addEventListener('toggle', () => { if (temGsap) ScrollTrigger.refresh(); }));

  /* ---------- Músicas cantadas nos programas de dez/2024 e jul/2025 ---------- */
  const PROGRAMA = {
    MPB: ['Sangrando', 'Tempo Perdido', 'Encontros e Despedidas', 'Espumas ao Vento', 'Porto Solidão', 'As Canções que Você Fez pra Mim', 'Você Me Vira a Cabeça'],
    Gospel: ['Amazing Grace', 'Vasos Quebrados', 'Além do Rio Azul', 'Holy Forever', 'Vendavais', 'Fidelidade'],
    Erudito: ['Con te partirò', 'Bachianas Brasileiras nº 5', 'Der Hölle Rache', 'Dueto das Flores', 'Canto della Terra', 'Hymne à l’amour'],
    'Cinema e musicais': ['Skyfall', 'Somewhere Over the Rainbow', 'Can You Feel the Love Tonight', 'Go the Distance', 'I Have Nothing', 'Reflection', 'Into the Unknown'],
    'Pop, rock e soul': ['At Last', 'Creep', 'Stairway to Heaven', 'Someone Like You', 'Careless Whisper', 'Sweet Child o’ Mine', 'Perfect', 'Suspicious Minds', 'Ain’t Nobody'],
  };
  const setlist = $('.setlist'), filtros = $('.filtros'), quero = $('.quero');
  const estilos = Object.keys(PROGRAMA);
  const maior = Math.max(...estilos.map((e) => PROGRAMA[e].length));
  for (let i = 0; i < maior; i++) estilos.forEach((e) => {
    const t = PROGRAMA[e][i]; if (!t) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'musica'; b.textContent = t; b.dataset.estilo = e; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      $$('.musica').forEach((x) => x.setAttribute('aria-pressed', x === b && on));
      $('span', quero).textContent = on ? `Quero cantar “${t}”` : 'Quero cantar outra música';
      quero.href = linkWa(on ? `Olá, Joel! Vim pelo site e quero cantar “${t}”. Pode me explicar como funcionam as aulas?` : quero.dataset.wa);
      if (on && anima) gsap.fromTo(quero, { scale: 0.95 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, .5)', clearProps: 'scale' });
    });
    setlist.append(b);
  });
  ['Todas', ...estilos].forEach((e, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = e; b.setAttribute('aria-pressed', i === 0);
    b.addEventListener('click', () => {
      $$('button', filtros).forEach((x) => x.setAttribute('aria-pressed', x === b));
      $$('.musica').forEach((m) => { const f = i > 0 && m.dataset.estilo !== e; m.classList.toggle('fora', f); m.tabIndex = f ? -1 : 0; });
      if (temGsap) ScrollTrigger.refresh();
    });
    filtros.append(b);
  });

  /* ---------- Guias de movimento ---------- */
  const desce = $('.guia-desce');
  addEventListener('scroll', () => desce.classList.toggle('usada', scrollY > 60), { passive: true });
  const fila = $('.alunos-pauta ul'), lado = $('.guia-lado');
  const medirFila = () => { lado.hidden = fila.scrollWidth <= fila.clientWidth + 4; };
  fila.addEventListener('scroll', () => {
    lado.style.setProperty('--p', limita(fila.scrollLeft / Math.max(1, fila.scrollWidth - fila.clientWidth), 0, 1).toFixed(3));
    if (fila.scrollLeft > 24) lado.classList.add('usada');
  }, { passive: true });

  /* ---------- Vídeos ---------- */
  const dlg = $('.video'), quadro = $('.video-quadro');
  $$('[data-video]').forEach((a) => a.addEventListener('click', (e) => {
    // o player do YouTube exige http(s); aberto direto do disco, segue o link normal
    if (e.ctrlKey || e.metaKey || !dlg.showModal || location.protocol === 'file:') return;
    e.preventDefault();
    const quem = $('strong', a).textContent, qual = $('.aluno-musica', a).textContent;
    quadro.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${a.dataset.video}?autoplay=1&rel=0" title="${quem} canta ${qual}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    $('p', dlg).textContent = `${quem} canta ${qual}`;
    dlg.showModal(); if (lenis) lenis.stop();
  }));
  $('.fecha').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { quadro.innerHTML = ''; if (lenis) lenis.start(); });

  /* ---------- Medidas ---------- */
  const medirTudo = () => { medirFila(); medirCordas(); vozes.forEach((v) => v.medir()); };
  medirTudo();
  let espera; addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(medirTudo, 120); });
  document.fonts.ready.then(() => { medirTudo(); if (temGsap) ScrollTrigger.refresh(); });

  if (!anima) return;

  /* ---------- Coreografia ---------- */
  // Entrada: o ponto do logotipo cai, vira o disco e revela o Joel
  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .fromTo('.disco', { scale: 0.05, yPercent: -70, backgroundColor: '#fff' }, { yPercent: 0, duration: 0.55, ease: 'bounce.out' })
    .to('.disco', { scale: 1, backgroundColor: '#E3C56C', duration: 1.1 }, '-=0.05')
    .fromTo('.joel', { yPercent: 12, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.1 }, '<0.12')
    .add(() => { cordas.forEach((c, i) => pincar(c, cw * 0.7, 26 - i * 2)); vozes[0].onda(); }, '<');
  gsap.to('.hero-retrato', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  // Karaokê: a voz atravessa a frase em velocidade constante, como uma onda de cor, e a bolinha vai na crista
  const karaoke = $('.karaoke'), letra = $('.karaoke-letra'), bola = $('.bolinha'), tela = $('.karaoke-tela');
  const textoLetra = letra.textContent;
  letra.innerHTML = `<span class="so-leitor">${textoLetra}</span><span aria-hidden="true">${textoLetra.split(' ').map((p) => `<span class="palavra">${p}</span>`).join(' ')}</span>`;
  const palavras = $$('.palavra', letra), voz = { p: 0 };
  let trechos = [], percurso = 1, corpo = 16, linhas = [];
  const medirLetra = () => {
    const b = tela.getBoundingClientRect();
    corpo = parseFloat(getComputedStyle(letra).fontSize);
    let d = 0, ant = null; linhas = [];
    trechos = palavras.map((p) => {
      const r = p.getBoundingClientRect(), x = r.left - b.left, y = r.top - b.top;
      const nova = !ant || Math.abs(y - ant.y) > corpo * 0.5;
      if (nova) { if (ant) d += corpo * 1.5; linhas.push({ de: d, x, y }); } else d += x - (ant.x + ant.w);
      const t = { d, x, y, w: r.width };
      d += r.width; linhas[linhas.length - 1].ate = d; ant = t;
      return t;
    });
    percurso = d;
  };
  const cantar = () => {
    // sobra no fim para a última palavra também chegar ao branco
    const h = -corpo * 0.6 + voz.p * (percurso + corpo * 4.9);
    palavras.forEach((p, k) => {
      const v = `${limita((h - trechos[k].d) / corpo, -1, trechos[k].w / corpo + 4.3).toFixed(3)}em`;
      if (p.vez !== v) { p.vez = v; p.style.setProperty('--h', v); }
    });
    const n = linhas.reduce((m, l, k) => (h >= l.de - corpo * 0.75 ? k : m), 0), l = linhas[n];
    const x = limita(h, l.de, l.ate);
    // some no fim de uma linha e nasce no começo da outra, sem atravessar o texto
    const e = limita(Math.min(h - l.de + corpo * 0.7, l.ate + corpo * 0.7 - h) / (corpo * 0.6), 0, 1), escala = e * e * (3 - 2 * e);
    const t = trechos.reduce((m, q) => (q.d <= x ? q : m), trechos[0]);
    const salto = (1 - Math.cos(2 * Math.PI * limita((x - t.d) / t.w, 0, 1))) / 2 * Math.min(1, t.w / (corpo * 2)) * corpo * 0.16;
    const dd = bola.offsetWidth;
    bola.style.transform = `translate3d(${(l.x + x - l.de - dd / 2).toFixed(2)}px, ${(l.y - dd * 0.1 - salto).toFixed(2)}px, 0) scale(${escala.toFixed(3)})`;
  };
  gsap.matchMedia().add({ alta: '(min-height: 560px)', baixa: '(max-height: 559px)' }, (c) => {
    const { alta } = c.conditions;
    karaoke.classList.toggle('parada', alta);
    medirLetra(); cantar();
    gsap.fromTo(voz, { p: 0 }, {
      p: 1, ease: 'none', onUpdate: cantar,
      scrollTrigger: {
        trigger: alta ? karaoke : letra, start: alta ? 'top 12%' : 'top 80%', end: alta ? 'bottom 108%' : 'bottom 30%',
        scrub: 1.1, onRefresh: () => { medirLetra(); cantar(); },
      },
    });
  });

  // Notas pousam na pauta
  gsap.from('.alunos-pauta li a', { y: -140, opacity: 0, duration: 0.9, ease: 'bounce.out', stagger: 0.12, scrollTrigger: { trigger: '.alunos-pauta', start: 'top 72%', once: true },
    onComplete: () => { if (!lado.hidden && fila.scrollLeft < 4) gsap.fromTo('.alunos-pauta li', { x: 0 }, { x: -34, duration: 0.45, ease: 'power2.out', yoyo: true, repeat: 1, clearProps: 'transform' }); } });
  gsap.fromTo('.joel-foto img', { yPercent: 0 }, { yPercent: -10, ease: 'none', scrollTrigger: { trigger: '.joel-foto', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.fromTo('.final-disco', { yPercent: 34, scale: 0.7 }, { yPercent: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '.final', start: 'top bottom', end: 'top 25%', scrub: true } });
  gsap.fromTo('.final-texto', { opacity: 0 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: '.final', start: 'top 48%', end: 'top 26%', scrub: true } });
  ScrollTrigger.create({ trigger: '.final', start: 'top 35%', once: true, onEnter: () => { vozes[1].medir(); vozes[1].onda(); } });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
