(() => {
  'use strict';

  // a = altura/largura da imagem; w = largura em W; d = quanto afunda na camada de baixo; r = onde fica o topo dela
  const BUN = { name: 'Pão brioche', price: 9, img: 'img/bun-bottom.webp?v=2', a: .469, w: 1, r: .62 };
  const LID = { img: 'img/bun-top.webp?v=2', a: .568, w: .99 };
  const ITEMS = [
    { id: 'beef', name: 'Blend bovino', price: 18, img: 'img/beef.webp?v=2', a: .482, w: .98, d: 0.08, r: 0.48, desc: 'Acém e costela, prensado na chapa bem quente.' },
    { id: 'chicken', name: 'Frango crocante', price: 16, img: 'img/chicken.webp?v=2', a: .413, w: 1.06, d: 0.08, r: 0.45, desc: 'Sobrecoxa marinada no leitelho, frita até estalar.' },
    { id: 'cheese', name: 'Cheddar', price: 5, img: 'img/cheese.webp?v=2', a: .443, w: 1.08, d: 0.44, r: 0.6, desc: 'Maturado doze meses, derretido até escorrer pela borda.' },
    { id: 'bacon', name: 'Bacon', price: 7, img: 'img/bacon.webp?v=2', a: .276, w: 1.02, d: 0.12, r: 0.44, desc: 'Fatias finas, defumadas na lenha e bem sequinhas.' },
    { id: 'lettuce', name: 'Alface', price: 2, img: 'img/lettuce.webp?v=2', a: .346, w: 1.08, d: 0.2, r: 0.44, desc: 'Folha crespa, gelada direto do caixote.' },
    { id: 'tomato', name: 'Tomate', price: 2, img: 'img/tomato.webp?v=2', a: .265, w: .96, d: 0.1, r: 0.41, desc: 'Rodelas grossas, salgadas na hora de entrar.' },
    { id: 'onion', name: 'Cebola roxa', price: 2, img: 'img/onion.webp?v=2', a: .218, w: .9, d: 0.12, r: 0.37, desc: 'Anéis crus para dar mordida. Pede que a gente grelha.' },
    { id: 'pickles', name: 'Picles', price: 3, img: 'img/pickles.webp?v=2', a: .182, w: .92, d: 0.1, r: 0.46, desc: 'Corte ondulado, curtido aqui nos fundos.' },
    { id: 'egg', name: 'Ovo frito', price: 4, img: 'img/egg.webp?v=2', a: .419, w: 1, d: 0.05, r: 0.26, desc: 'Gema mole e borda rendada, bem crocante.' },
    { id: 'sauce', name: 'Molho da casa', price: 3, img: 'img/sauce.webp?v=2', a: .311, w: 1.04, d: 0.55, r: 0.71, desc: 'Maionese, mostarda, picles e um toque de fumaça.' }
  ];
  const SIDES = [
    { id: 'fries', name: 'Fritas', price: 14, img: 'img/fries.webp?v=2', el: 'sideFries', desc: 'Corte rústico, sal grosso e páprica.' },
    { id: 'shake', name: 'Milk-shake', price: 18, img: 'img/shake.webp?v=2', el: 'sideShake', desc: 'Baunilha de verdade, chantili e canudo de papel.' }
  ];
  const BY_ID = Object.fromEntries([...ITEMS, ...SIDES].map(i => [i.id, i]));
  const MAX_LAYERS = 14;
  const TILTS = [-1, 0, 1, 2, 3, 4, -4, -3, -2];
  const XS = [0];

  const $ = id => document.getElementById(id);
  const app = $('app'), stage = $('stage'), stack = $('stack'), tray = $('tray'), lines = $('lines');
  const totalEl = $('total'), statH = $('statH'), rulerTxt = $('rulerTxt'), goBtn = $('goBtn');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let layers = [];           // [{uid, id}]
  const sides = { fries: 0, shake: 0 };
  let uidSeq = 0, dropSeq = 0, crowned = false, lastAdded = null;
  const nodes = new Map();  // uid -> button
  const fmt = v => 'R$ ' + v.toFixed(2).replace('.', ',');
  const fmtCm = v => v.toFixed(1).replace('.', ',') + ' cm';

  // ---- pilha fixa: pão de baixo, tampa e palito
  const bun = document.createElement('div');
  bun.className = 'to-piece to-bun';
  bun.style.cssText = `--w:${BUN.w};--b:0;--z:0`;
  bun.innerHTML = `<img src="${BUN.img}" alt="" draggable="false">`;
  stack.appendChild(bun);

  const lid = document.createElement('div');
  lid.className = 'to-piece to-lid';
  lid.style.cssText = `--w:${LID.w};--b:1;--z:60`;
  lid.innerHTML = `<span class="to-pick" aria-hidden="true"><i></i></span><img src="${LID.img}" alt="" draggable="false">`;
  stack.appendChild(lid);

  // ---- geometria
  function geometry(list) {
    let top = BUN.a * BUN.w * BUN.r;
    const pos = list.map((l, i) => {
      const it = BY_ID[l.id], h = it.a * it.w;
      const b = top - h * it.d;
      top = Math.max(top, b + h * it.r);
      return { b, z: i + 1 };
    });
    const hL = LID.a * LID.w;
    const crownB = top - hL * .1;
    return { pos, top, crownB, floatB: top + .3, lidTop: crownB + hL, H: top + .3 + hL + .07 };
  }
  const K = 9.4 / geometry([]).lidTop;

  // ---- total com contagem
  let shown = BUN.price, tweenId = 0;
  function tweenTotal(to) {
    const from = shown, t0 = performance.now(), id = ++tweenId, dur = reduce ? 1 : 520;
    const step = now => {
      if (id !== tweenId) return;
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      shown = from + (to - from) * e;
      totalEl.textContent = fmt(shown);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const total = () => BUN.price + layers.reduce((s, l) => s + BY_ID[l.id].price, 0) + SIDES.reduce((s, x) => s + x.price * sides[x.id], 0);

  // ---- bandeja
  const tiles = {};
  [...ITEMS, null, ...SIDES].forEach(it => {
    if (!it) { const s = document.createElement('span'); s.className = 'to-split'; s.setAttribute('aria-hidden', 'true'); tray.appendChild(s); return; }
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'to-tile';
    b.setAttribute('aria-label', `Adicionar ${it.name}, ${fmt(it.price)}`);
    b.innerHTML = `<span class="to-thumb"><img src="${it.img}" alt="" draggable="false" loading="eager"></span><span class="to-name">${it.name}</span><span class="to-price">${fmt(it.price)}</span>`;
    b.addEventListener('click', () => add(it.id));
    tray.appendChild(b);
    tiles[it.id] = { el: b, count: 0, badge: null };
  });

  function renderTiles() {
    const counts = {};
    layers.forEach(l => counts[l.id] = (counts[l.id] || 0) + 1);
    Object.assign(counts, sides);
    for (const id in tiles) {
      const t = tiles[id], n = counts[id] || 0;
      if (n !== t.count) {
        t.badge && t.badge.remove(); t.badge = null;
        if (n > 0) { t.badge = document.createElement('span'); t.badge.className = 'to-count'; t.badge.textContent = n; t.el.appendChild(t.badge); }
        t.count = n;
      }
      t.el.classList.toggle('is-on', id === lastAdded);
      if (BY_ID[id].el === undefined) t.el.disabled = layers.length >= MAX_LAYERS;
    }
  }

  // ---- comanda
  const lineNodes = new Map();
  function renderLines() {
    const rows = [{ key: 'bun', name: BUN.name, n: 1, price: BUN.price, fixed: true }];
    const seen = new Map();
    layers.forEach(l => {
      if (!seen.has(l.id)) { seen.set(l.id, { key: l.id, name: BY_ID[l.id].name, n: 0, price: 0 }); rows.push(seen.get(l.id)); }
      const r = seen.get(l.id); r.n++; r.price += BY_ID[l.id].price;
    });
    SIDES.forEach(s => sides[s.id] && rows.push({ key: s.id, name: s.name, n: sides[s.id], price: s.price * sides[s.id] }));

    const keep = new Set(rows.map(r => r.key));
    for (const [k, li] of lineNodes) if (!keep.has(k)) { li.remove(); lineNodes.delete(k); }
    rows.forEach(r => {
      let li = lineNodes.get(r.key);
      if (!li) {
        li = document.createElement('li');
        li.innerHTML = `<span></span><button type="button" ${r.fixed ? 'disabled' : ''}>−</button><b></b>`;
        if (!r.fixed) li.querySelector('button').addEventListener('click', () => removeOne(r.key));
        lineNodes.set(r.key, li);
      }
      li.querySelector('span').innerHTML = r.name + (r.n > 1 ? ` <em>×${r.n}</em>` : '');
      li.querySelector('button').setAttribute('aria-label', `Tirar um ${r.name}`);
      li.querySelector('b').textContent = fmt(r.price);
      lines.appendChild(li); // mantém a ordem
    });
    lines.scrollTop = lines.scrollHeight;
  }

  // ---- texto "acabou de entrar"
  function setLast(label, text) {
    const p = document.createElement('p');
    p.id = 'last';
    p.innerHTML = `<b>${label}</b>${text}`;
    $('last').replaceWith(p);
  }

  // ---- render da pilha
  function layout() {
    const g = geometry(layers);
    g.pos.forEach((p, i) => {
      const el = nodes.get(layers[i].uid);
      el.style.setProperty('--b', p.b.toFixed(4));
      el.style.setProperty('--z', p.z);
    });
    lid.style.setProperty('--b', (crowned ? g.crownB : g.floatB).toFixed(4));
    stage.style.setProperty('--H', g.H.toFixed(3));
    stage.style.setProperty('--top', g.lidTop.toFixed(3));
    const cm = fmtCm(g.lidTop * K);
    rulerTxt.textContent = cm; statH.textContent = cm;
    stage.classList.toggle('is-crowned', crowned);
    goBtn.disabled = !crowned && layers.length === 0;
    goBtn.textContent = crowned ? 'Montar outro' : 'Coroar ↓';
    SIDES.forEach(s => $(s.el).classList.toggle('is-on', sides[s.id] > 0));
    renderTiles(); renderLines(); tweenTotal(total());
    return g;
  }

  function makePiece(l, delay = 0) {
    const it = BY_ID[l.id];
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'to-piece';
    el.setAttribute('aria-label', `Tirar ${it.name}`);
    el.style.cssText = `--w:${it.w};--b:0;--z:1;--tilt:${TILTS[dropSeq % TILTS.length]}deg;--x:${XS[dropSeq % XS.length]};--d:${delay}ms`;
    dropSeq++;
    el.style.transition = 'none';
    el.innerHTML = `<img src="${it.img}" alt="" draggable="false">`;
    el.addEventListener('click', () => removeUid(l.uid));
    nodes.set(l.uid, el);
    stack.insertBefore(el, lid);
  }

  function add(id, delay = 0) {
    const it = BY_ID[id];
    closeCard();
    if (crowned) crowned = false;
    lastAdded = id;
    if (it.el) {
      if (sides[id] >= 3) return;
      sides[id]++;
    } else {
      if (layers.length >= MAX_LAYERS) return;
      const l = { uid: ++uidSeq, id };
      layers.push(l);
      makePiece(l, delay);
    }
    setLast(`Acabou de entrar · ${it.name}`, it.desc);
    layout();
    if (!it.el) { const el = nodes.get(layers[layers.length - 1].uid); void el.offsetHeight; el.style.transition = ''; }
  }

  function leave(el, delay = 0) {
    setTimeout(() => { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 360); }, delay);
  }

  function removeUid(uid) {
    const i = layers.findIndex(l => l.uid === uid);
    if (i < 0) return;
    const el = nodes.get(uid); nodes.delete(uid);
    layers.splice(i, 1);
    leave(el);
    crowned = false; lastAdded = null;
    layout();
  }

  function removeOne(id) {
    if (sides[id] !== undefined) { sides[id] = Math.max(0, sides[id] - 1); lastAdded = null; layout(); return; }
    for (let i = layers.length - 1; i >= 0; i--) if (layers[i].id === id) return removeUid(layers[i].uid);
  }

  function reset() {
    closeCard();
    const old = layers.slice().reverse();
    old.forEach((l, i) => { const el = nodes.get(l.uid); nodes.delete(l.uid); leave(el, i * 35); });
    layers = []; sides.fries = 0; sides.shake = 0;
    crowned = false; lastAdded = null;
    setLast('Como funciona', 'Toque numa camada lá embaixo para ela cair no lanche. Toque em qualquer coisa da pilha para tirar.');
    layout();
  }

  // ---- coroar e cartão
  let cardTimer = 0;
  function crown() {
    if (crowned) return reset();
    if (!layers.length) return;
    crowned = true;
    const g = layout();
    const kinds = new Set(layers.map(l => l.id)).size;
    $('cardTxt').textContent = `${kinds} ${kinds === 1 ? 'tipo' : 'tipos'} de camada, ${fmtCm(g.lidTop * K)} de altura, ${fmt(total())}. Pronto para retirar em uns 12 minutos.`;
    clearTimeout(cardTimer);
    cardTimer = setTimeout(() => { app.classList.add('has-card'); $('againBtn').focus({ preventScroll: true }); }, reduce ? 0 : 1050);
  }
  function closeCard() { clearTimeout(cardTimer); app.classList.remove('has-card'); }

  goBtn.addEventListener('click', crown);
  $('overBtn').addEventListener('click', reset);
  $('againBtn').addEventListener('click', reset);
  $('closeBtn').addEventListener('click', () => { closeCard(); goBtn.focus({ preventScroll: true }); });
  $('veil').addEventListener('click', e => { if (e.target === e.currentTarget) closeCard(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeCard(); });

  // ---- abertura: duas camadas já caem sozinhas
  layout();
  const start = () => { add('beef', 250); add('cheese', 600); lastAdded = null; renderTiles(); setLast('Como funciona', 'Toque numa camada lá embaixo para ela cair no lanche. Toque em qualquer coisa da pilha para tirar.'); };
  const imgs = [BUN.img, LID.img, BY_ID.beef.img, BY_ID.cheese.img].map(src => { const i = new Image(); i.src = src; return i.decode().catch(() => {}); });
  Promise.all(imgs).then(start);
})();
