// Hudební klipy: hrdina tancuje podle skladby ve scéně, ke které patří. Nejde do hry, jen na natáčení:
//   python tools/klip.py <jméno klipu | vse>      (tools/klip.py spustí Chrome, ten volá tuto stránku)
// Adresa: index.html?test&scena=<scéna>&skript=<příprava scény>&klip=<jméno>  (scénu připraví tools/testy.js,
// pak se po snímcích přetáčí hra, kreslí se hrdina v póze z tance a snímek se pošle serveru tools/klip.py).
// Rozbor hudby (doby, hlasitost) je v klipy/<jméno>.json z tools/klip_analyza.py.
(async () => {
  const name = K.params.get('klip');
  const FPS = 30, DANCE_FPS = 15; // video; tanec po 1/15 s jako papírová loutka (2 snímky videa na jednu pózu)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  if (K.params.has('skript')) while (document.title !== 'HOTOVO') await sleep(50); // příprava scény z tools/testy.js
  const D = await (await fetch(`klipy/${name}.json`)).json();
  const { mix, smooth, ramp, STAND, ST_CROUCH, ST_AIR } = K.LOUTKA_UTIL;
  const { sin, cos, abs, max, min, PI } = Math;

  // ---------- pohyby ----------
  // Každý pohyb dostane (p = doba v dobách, a = síla 0–1, T = čas v s, e = hlasitost 0–1) a vrátí celou pózu.
  // Úhly jako v kresleni.js (POSE_KEYS): končetiny 0 = dolů, rameno záporně = ruka dopředu a nahoru (−2,6 = nad hlavou),
  // kyčel záporně = noha dopředu, koleno kladně = ohnuté. Cyklus sin(πp) = dvě doby, střídá levou a pravou.
  const P = (o) => ({ ...STAND, ...o });
  const beat = (p) => abs(sin(PI * p)); // 0 na dobu (chodidla dole), 1 mezi dobami (ve vzduchu)
  const alt = (p) => sin(PI * p); // střídá znaménko každou dobu
  const arms = (F, B) => ({ sF: F[0], eF: F[1], wF: F[2] || 0, sB: B[0], eB: B[1], wB: B[2] || 0 });
  const MOVES = {
    // poskoky na místě, ruce pumpují
    hop: (p, a) => P({ lift: -38 * a * beat(p), hF: -0.15 - 0.55 * a * beat(p), kF: 0.15 + 0.9 * a * beat(p), tF: 0.4 * a * beat(p),
      hB: 0.1 - 0.4 * a * beat(p), kB: 0.1 + 0.8 * a * beat(p), tB: 0.3 * a * beat(p), lean: -0.04, hatY: -3 * a * beat(p),
      ...arms([-0.5 * a - a * alt(p), -0.9 * a], [-0.5 * a + a * alt(p), -0.9 * a]) }),
    // vysoká kolena, ruce pumpují naproti
    march: (p, a) => {
      const u = sin(PI * p), f = max(0, u), b = max(0, -u);
      return P({ lift: -9 * a * beat(p), hF: -1.15 * a * f, kF: 1.5 * a * f + 0.1, tF: 0.3 * a * f, hB: -1.15 * a * b, kB: 1.5 * a * b + 0.1, tB: 0.3 * a * b,
        lean: 0.05, hatY: -3 * beat(p), ...arms([0.8 * a * u - 0.1, -1.1], [-0.8 * a * u - 0.1, -1.1]) });
    },
    // pochod s napnutýma rukama
    parade: (p, a) => {
      const u = sin(PI * p), f = max(0, u), b = max(0, -u);
      return P({ lift: -6 * a * beat(p), hF: -0.9 * a * f, kF: 1.1 * a * f + 0.05, hB: -0.9 * a * b, kB: 1.1 * a * b + 0.05, lean: -0.03,
        neck: -0.05, hat: -0.04, ...arms([0.85 * a * u - 0.1, -0.25], [-0.85 * a * u - 0.1, -0.25]) });
    },
    // ruce nahoře mávají
    armsUp: (p, a) => P({ lift: -16 * a * beat(p), hF: -0.2, kF: 0.4 * beat(p), hB: 0.05, kB: 0.35 * beat(p), lean: 0.06 * a * alt(p), neck: -0.15, hatY: -4 * beat(p),
      ...arms([-2.55 + 0.35 * a * alt(p), -0.15 + 0.3 * a * sin(PI * p + 1), -0.1], [-2.55 - 0.35 * a * alt(p), -0.15 - 0.3 * a * sin(PI * p + 1), 0.1]) }),
    // tleskání před sebou na každou dobu
    clap: (p, a) => {
      const c = max(0, cos(2 * PI * p)) ** 2; // 1 na dobu = dlaně u sebe
      return P({ lift: -10 * a * beat(p), hF: -0.1, kF: 0.25 * beat(p), hB: 0.05, kB: 0.2 * beat(p), lean: 0.04, neck: 0.05 * alt(p), hat: 0.05 * alt(p),
        ...arms([-1.1, -0.25 - 0.95 * (1 - c) * a], [-1.1, -0.25 - 0.95 * (1 - c) * a]) });
    },
    // pomalé pohupování
    sway: (p, a) => P({ lean: 0.14 * a * alt(p), neck: -0.08 * a * sin(PI * p + 0.8), hat: 0.08 * a * sin(PI * p + 1.4), lift: -4 * a * beat(p),
      hF: 0.1 * a * alt(p), hB: -0.1 * a * alt(p), kF: 0.1, kB: 0.1, ...arms([0.2 + 0.45 * a * sin(PI * p + PI), -0.3 - 0.2 * a * beat(p)], [0.45 * a * alt(p), -0.3]) }),
    // kopání: noha kopne dopředu na dobu, druhá ruka nahoře, střídá se po dvou dobách
    kick: (p, a) => {
      const side = floor2(p), ph = p - Math.floor(p), g = sin(PI * min(1, ph * 1.7)) ** 2; // výkop hned po době
      const k = (X, on) => ({ ['h' + X]: on ? -1.3 * a * g : 0.1, ['k' + X]: on ? 0.45 * (1 - g) + 0.1 : 0.35 * a, ['t' + X]: on ? 0.2 : 0 });
      return P({ ...k('F', side === 0), ...k('B', side === 1), lean: -0.06 * a, hatY: -3 * g,
        ...arms([side === 0 ? -0.2 : -2.4, -0.4], [side === 0 ? -2.4 : -0.2, -0.4]) });
    },
    // kroucení v bocích, ruce hází ze strany na stranu
    twist: (p, a) => P({ lean: 0.18 * a * alt(p), neck: -0.18 * a * alt(p), hat: 0.1 * a * alt(p), lift: -8 * a * beat(p), hF: -0.35, kF: 0.7, hB: -0.3, kB: 0.7,
      ...arms([-1.3 + 1.1 * a * alt(p), -0.4], [-1.3 - 1.1 * a * alt(p), -0.4]) }),
    // smeká klobouk na každou čtvrtou dobu, jinak skáče
    hatTip: (p, a) => {
      const up = smooth(ramp(sin(PI * p / 2) ** 2, 0.1, 0.9)); // ruka u klobouku na dobu 1 a 3
      return mix(P({ lift: -14 * a * beat(p), kF: 0.3 * beat(p), kB: 0.3 * beat(p), hF: -0.2 * beat(p), hB: 0.1 * beat(p), lean: 0.03,
        ...arms([-0.4 - 0.6 * a * alt(p), -0.9 * a], [-0.4 + 0.6 * a * alt(p), -0.9 * a]) }),
      { sF: -2.25, eF: -0.85, wF: -0.4, hat: -0.22, hatY: -4 - 3 * beat(p) }, up);
    },
    // žabí skok: dřep, výskok s rukama nahoru, po dvou dobách
    frog: (p, a) => {
      const q = (p / 2) % 1, cw = smooth(ramp(q, 0, 0.3)) * (1 - smooth(ramp(q, 0.36, 0.5))), aw = sin(PI * ramp(q, 0.46, 0.96)) ** 0.8;
      const pose = mix(mix(P({}), ST_CROUCH, cw * min(1, a + 0.2)), { ...ST_AIR, lift: ST_AIR.lift * min(1, a + 0.2) }, aw);
      return P(pose);
    },
    // disco: ukáže prstem do nebe, druhou rukou si pomáhá v bok, střídá se
    disco: (p, a) => {
      const side = floor2(p), up = [-2.55 + 0.1 * alt(p), -0.08], hip = [0.55, -1.9];
      return P({ lean: 0.1 * a * alt(p), neck: -0.1, lift: -6 * a * beat(p), hF: -0.3 * a * alt(p), kF: 0.35, hB: 0.3 * a * alt(p), kB: 0.35,
        ...arms(side === 0 ? up : hip, side === 0 ? hip : up) });
    },
    // tetřívek: předkloněný, křídla vzadu, pošlapává
    flap: (p, a) => P({ lean: 0.32 - 0.04 * beat(p), neck: -0.12, hat: -0.05, lift: -12 * a * beat(p), hF: -0.35 * alt(p) * a, kF: 0.5 * beat(p) + 0.2,
      hB: 0.35 * alt(p) * a, kB: 0.5 * beat(p) + 0.2, hatY: -4 * beat(p),
      ...arms([1.9 + 0.55 * a * sin(2 * PI * p), -0.1], [1.9 + 0.55 * a * sin(2 * PI * p + 0.9), -0.1]) }),
    // těžké kývání v kouři: hlava klopí, jedna ruka odhání dým, druhá drží břicho, občas zakašle
    groove: (p, a, T) => {
      const cough = floor2(p / 4) % 2 === 0 && p % 4 > 2.4 && p % 4 < 3.3; // kašel před koncem každé druhé fráze
      const base = P({ lean: 0.16 + 0.05 * alt(p), neck: 0.12 * a * sin(2 * PI * p - 0.5), hat: 0.04 * alt(p), lift: -3 * a * beat(p), hF: 0.12, kF: 0.25, hB: -0.1, kB: 0.25,
        ...arms([-1.95 + 0.55 * sin(PI * p / 1.2), -0.5 + 0.35 * sin(PI * p / 1.2 + 1.1), 0.2], [0.15, -1.5, 0.3]) });
      return cough ? mix(base, { sF: -0.5, eF: -2.35, wF: -0.2, handF: 'pest', armOverHat: false, lean: 0.2 + 0.05 * sin(T * 60), neck: 0.2 }, 1) : base;
    },
    // květina roste: ruce se pomalu zvedají, na konci se otevřou
    rise: (p, a, T) => {
      const r = smooth(ramp(T, 2, D.dur * 0.7)), o = smooth(ramp(T, D.dur * 0.7, D.dur * 0.92));
      return P({ lean: -0.04 * r, neck: -0.2 * r, lift: -6 * r * o, kF: 0.1 + 0.2 * o, kB: 0.1 + 0.2 * o,
        ...arms([-0.2 - 2.4 * r + 0.15 * o, -0.15 - 0.2 * o, -0.1], [-0.1 - 2.3 * r - 0.1 * o, -0.15 - 0.2 * o, 0.1]) });
    },
  };
  function floor2(p) { return Math.floor(p) % 2 === 0 ? 0 : 1; }

  // ---------- co tančí který klip ----------
  // hot/calm: pohyby pro hlasitá/tichá místa; amp: celková síla; every: použít jen každou n-tou dobu (n = 2 pro pomalý
  // rytmus naproti tempu), scale: velikost hrdiny proti scéně, at: {x, y, s} pevné místo místo toho, kde ho scéna drží.
  const STYL = {
    'louka': { at: { x: 960, y: 940, s: 1.3 }, hot: ['hop', 'armsUp', 'clap', 'twist', 'hatTip'], calm: ['sway', 'hatTip', 'clap'], amp: 1 },
    'pochod': { at: { x: 960, y: 940, s: 1.3 }, hot: ['march', 'parade', 'hatTip'], calm: ['parade', 'march'], amp: 1 },
    'hlavni': { scale: 1.3, hot: ['hop', 'sway', 'clap', 'hatTip'], calm: ['sway', 'hatTip'], amp: 0.85 },
    'kantorska-kour': { scale: 1.4, hot: ['groove', 'sway'], calm: ['groove', 'sway'], amp: 0.85 },
    'kantorska-ohen': { scale: 1.4, hot: ['hop', 'kick', 'twist', 'clap', 'armsUp'], calm: ['clap', 'kick', 'hop'], amp: 1.1 },
    'muka-zaba': { scale: 1.3, hot: ['frog', 'hop', 'clap', 'kick'], calm: ['sway', 'frog'], amp: 1 },
    'muka-utekla': { scale: 1.3, hot: ['frog', 'disco', 'twist', 'hatTip'], calm: ['sway', 'disco'], amp: 1 },
    'vrchol': { scale: 1.3, hot: ['flap', 'hop', 'armsUp', 'kick'], calm: ['flap', 'sway'], amp: 1 },
    'vrchol-kytka': { scale: 1.3, atFinale: { x: 560, y: 990, s: 1.5 }, hot: ['rise'], calm: ['rise'], amp: 1, nopulse: true },
    'finale': { at: { x: 560, y: 990, s: 1.5 }, hot: ['twist', 'armsUp', 'hop', 'kick', 'clap'], calm: ['sway', 'clap', 'hop'], amp: 1.1 },
  };
  const cfg = { scale: 1, blockBars: 2, flipEvery: 2, ...STYL[name] };

  // ---------- doby ----------
  let beats = D.beats;
  if (cfg.every > 1) beats = beats.filter((_, i) => i % cfg.every === 0);
  const period = (beats[beats.length - 1] - beats[0]) / (beats.length - 1);
  const posAt = (T) => {
    if (T <= beats[0]) return (T - beats[0]) / period;
    const last = beats.length - 1;
    if (T >= beats[last]) return last + (T - beats[last]) / period;
    let lo = 0, hi = last;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (beats[m] <= T) lo = m; else hi = m; }
    return lo + (T - beats[lo]) / (beats[hi] - beats[lo]);
  };
  const envAt = (T) => D.env[min(D.env.length - 1, max(0, Math.floor(T * 30)))];

  // posun celé postavy a klobouku je v pixelech dílů (celý hrdina má ~700): pohyby ho píšou v „malých“ číslech
  const UNIT = 3;
  const shape = (q) => { q.lift *= UNIT; q.hatY *= UNIT; return q; };

  // ---------- výběr pohybů po blocích taktů ----------
  const BLOCK = 4 * cfg.blockBars; // dob v bloku
  const picks = [];
  const forced = K.params.get('pohyb'); // ladění: pořád jeden pohyb
  const pickAt = (block) => {
    if (forced) return forced;
    while (picks.length <= block) {
      const b = picks.length, mid = (b + 0.5) * BLOCK * period + beats[0];
      const pool = envAt(mid) > 0.45 ? cfg.hot : cfg.calm;
      let i = Math.floor(K.hash(b * 1.37 + 5.1) * pool.length);
      if (pool[i] === picks[b - 1]) i = (i + 1) % pool.length;
      picks.push(pool[i]);
    }
    return picks[block];
  };
  const BLEND = 0.35; // s, přechod mezi pohyby
  const dancePose = (T) => {
    const Td = Math.floor(T * DANCE_FPS) / DANCE_FPS; // loutka se hýbe po snímcích
    const p = posAt(Td), block = max(0, Math.floor(p / BLOCK)), a = cfg.amp * (0.8 + 0.35 * envAt(Td));
    const mv = (b) => MOVES[pickAt(max(0, b))](p, a, Td, envAt(Td));
    const since = (p - block * BLOCK) * period;
    let q = mv(block);
    if (block > 0 && since < BLEND) q = mix(mv(block - 1), q, smooth(since / BLEND));
    q.hatY = (q.hatY || 0) - 1.7 * (D.low[min(D.low.length - 1, Math.floor(Td * 30))] || 0) * a; // klobouk poskočí na basy
    return { pose: shape(q), facing: Math.floor(block / cfg.flipEvery) % 2 ? -1 : 1 };
  };

  // ladění pohybu: ?listek=<pohyb> nakreslí 12 póz po čtvrt době do mřížky (screenshot z tools/test.ps1, scena=louka&klip=louka)
  if (K.params.has('listek')) {
    const mv = MOVES[K.params.get('listek')], draw1 = K.drawHero;
    K.scene = { meadow: true, draw(c) {
      K.fade.a = 0;
      K.paper(c);
      for (let i = 0; i < 12; i++) {
        K.time += 0.2; // loutka při jednom čase vrací stejnou póze, tady je každá jiná
        draw1(c, (i % 6) * 320 + 160, Math.floor(i / 6) * 540 + 480, 1.9, { pose: shape(mv(1.0 + i * 0.25, 1, 5, 0.7)), facing: 1, halo: false });
      }
    } };
    window.advanceTime(16);
    return;
  }

  // ---------- hrdina ve scéně ----------
  let cur = dancePose(0);
  const draw0 = K.drawHero;
  let ndraw = 0;
  K.drawHero = (ctx, x, y, s, o = {}) => {
    if (K.params.has('dbg') && ndraw++ < 60) console.log('DRAW ' + K.time.toFixed(3) + ' sF=' + cur.pose.sF.toFixed(2) + ' lift=' + cur.pose.lift.toFixed(1) + ' hF=' + cur.pose.hF.toFixed(2));
    const at = (cfg.atFinale && K.scene === K.scenes.finale && cfg.atFinale) || cfg.at; // kytka po rozkvětu přejde do finále
    return draw0(ctx, at ? at.x : x, at ? at.y : y, at ? at.s : s * cfg.scale,
      { ...o, walking: false, wave: false, reach: false, laugh: false, face: undefined, arm: undefined, pose: cur.pose, facing: cur.facing });
  };

  // ---------- natáčení ----------
  const roundButton = K.drawRoundButton; // tlačítko „zpět“ do videa nepatří
  K.drawRoundButton = (c, x, y, icon, ...rest) => (icon === 'zpet' ? undefined : roundButton(c, x, y, icon, ...rest));
  K.state.bag = false; // v klipu bez batohu a předmětů v liště (zůstane jen tmavý pruh přes razítko kamery)
  // plátno vždy přesně 1920×1080 bez ohledu na okno prohlížeče (headless ho dělá o pár pixelů menší)
  K.canvas.width = K.W;
  K.canvas.height = K.H;
  K.view = { s: 1, ox: 0, oy: 0, dpr: 1 };
  // finále: časová osa hry má 88 s a skladba 138, takže hra běží pomaleji (konec s titulkem až v posledních sekundách);
  // u vleku se klikne sám, hráč tu není
  const slow = name === 'finale' ? buildTimeline().at(-1).t / (D.dur - 2.2) : 1;
  const advance = () => {
    if (name !== 'finale') { window.advanceTime(1000 / FPS); return; }
    const V = K.L.vlek;
    if (K.finale.waiting && !K.finale.liftOn) K.click({ x: V.sloup.x, y: (V.sloup.y + V.pata.y) / 2 });
    K.update(slow / FPS / 2);
    K.update(slow / FPS / 2);
    K.render();
  };
  const total = Math.round(D.dur * FPS);
  // ladění: ?snimek=N přetočí N snímků bez posílání a zůstane na posledním (screenshot z tools/test.ps1)
  if (K.params.has('snimek')) {
    for (let i = 0; i < +K.params.get('snimek'); i++) { cur = dancePose(i / FPS); advance(); if (i % 10 === 0) await sleep(0); }
    return;
  }
  // server po každé odpovědi zavře spojení; když Chrome zkusí to staré, fetch selže: pošle se znovu
  const post = async (url, body) => {
    for (let k = 0; ; k++) {
      try { return await (await fetch(url, { method: 'POST', body })).text(); } catch (err) { if (k >= 8) throw err; await sleep(150 * (k + 1)); }
    }
  };
  await post(`/klip-start?name=${name}&w=${K.canvas.width}&h=${K.canvas.height}&n=${total}`, '');
  for (let i = 0; i < total; i++) {
    cur = dancePose(i / FPS);
    if (cfg.atFinale) K.hero.visible = true;
    advance();
    const blob = await new Promise((r) => K.canvas.toBlob(r, 'image/jpeg', 0.93));
    await post(`/klip-frame?name=${name}&i=${i}`, blob);
    if (i % 10 === 0) console.log('klip snimek ' + i + ' ' + JSON.stringify(cur.pose).slice(0, 260));
  }
  await post(`/klip-done?name=${name}`, '');
  document.title = 'KLIP HOTOVO';
})();
