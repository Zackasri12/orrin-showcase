// Scroll position -> pose -> 3D scene. Edit POSES to re-choreograph the page.
{
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)');
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  const THEMES = {
    persimmon: { name: 'Persimmon', bg: '#ff5c2e', ink: '#1f0a04', deep: '#1f0a04', pale: '#ffe9df', dial: '#c22a05', strap: '#a92707' },
    lagoon: { name: 'Lagoon', bg: '#35bfc4', ink: '#03211f', deep: '#03211f', pale: '#dcf8f6', dial: '#04808c', strap: '#04525b' },
    plum: { name: 'Plum', bg: '#6a1a52', ink: '#ffe6f1', deep: '#2a0720', pale: '#ffe6f1', dial: '#a01f72', strap: '#3a0a2c' }
  };
  const NIGHT = '#03100e', NIGHT_INK = '#c9ffe6';

  // el + at: where on the page the pose is reached (0 = section top, 1 = bottom, at mid-screen).
  // x, y: -1..1 across the screen. s: size. r: rotation. open: exploded 0..1. night: 0..1.
  const P = Math.PI;
  const POSES = [
    { el: '#top', at: .5, wide: { x: .4, y: -.02, s: 1.12 }, tall: { x: 0, y: .16, s: .98 }, r: [-.3, -.5, .2] },
    { el: '#inside', at: .3, wide: { x: .36, y: 0, s: .95 }, tall: { x: -.2, y: .32, s: .58 }, r: [-1.0, -.12, .5], open: .45, label: 0 },
    { el: '#inside', at: .5, wide: { x: .34, y: -.03, s: .93 }, tall: { x: -.22, y: .3, s: .57 }, r: [-1.1, 0, .35], open: 1, label: 1 },
    { el: '#inside', at: .8, wide: { x: .34, y: -.03, s: .93 }, tall: { x: -.22, y: .3, s: .57 }, r: [-1.1, 0, -.1], open: 1, label: 1 },
    { el: '#movement', at: .35, wide: { x: .4, y: 0, s: 1.7 }, tall: { x: 0, y: .34, s: 1.02 }, r: [.12, P - .3, 0] },
    { el: '#movement', at: .72, wide: { x: .4, y: 0, s: 1.7 }, tall: { x: 0, y: .34, s: 1.02 }, r: [-.1, P + .22, 0] },
    { el: '#night', at: .35, wide: { x: .38, y: 0, s: 1.5 }, tall: { x: 0, y: .3, s: 1.02 }, r: [-.12, P * 2 - .3, .05], night: 1 },
    { el: '#night', at: .75, wide: { x: .38, y: 0, s: 1.5 }, tall: { x: 0, y: .3, s: 1.02 }, r: [-.05, P * 2 + .15, 0], night: 1 },
    { el: '#specs', at: .5, wide: { x: .38, y: 0, s: 1.3 }, tall: { x: 0, y: .3, s: .9 }, r: [-.2, P * 2 - .9, .1] },
    { el: '#colours', at: .5, wide: { x: .36, y: 0, s: 1.25 }, tall: { x: 0, y: .3, s: .95 }, r: [-.18, P * 2 - .28, -.14] }
  ];

  /* ---------- colour themes ---------- */
  let theme = 'persimmon', onTheme = () => {};
  try { theme = localStorage.getItem('orrin-colour') || theme; } catch {}
  if (!THEMES[theme]) theme = 'persimmon';
  $$('.swatches').forEach(b => {
    b.setAttribute('role', 'group'); b.setAttribute('aria-label', 'Colour');
    b.innerHTML = Object.entries(THEMES).map(([k, t]) => `<button type="button" data-k="${k}"><i style="--c:${t.bg}"></i>${t.name}</button>`).join('');
    b.onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k) setTheme(k); };
  });
  function setTheme(k) {
    theme = k; try { localStorage.setItem('orrin-colour', k); } catch {}
    $$('.swatches button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k == k));
    html.style.setProperty('--deep', THEMES[k].deep); html.style.setProperty('--pale', THEMES[k].pale);
    html.style.setProperty('--hot', k == 'plum' ? '#ff7cc4' : THEMES[k].bg); onTheme();
  }

  /* ---------- scroll to pose ---------- */
  let vw = 1, vh = 1, narrow = false, keys = [];
  const flat = p => { const q = narrow ? p.tall : p.wide; return [q.x, q.y, q.s, ...p.r, p.open || 0, p.night || 0, p.label || 0]; };
  function measure() {
    vw = innerWidth; vh = innerHeight; narrow = vw / vh <= 1.1;
    keys = POSES.map(p => { const r = $(p.el).getBoundingClientRect(); return { y: r.top + scrollY + r.height * p.at - vh / 2, v: flat(p) }; });
    keys[0].y = Math.max(0, keys[0].y);
  }
  function target() {
    const y = scrollY; let i = 0; while (i < keys.length - 2 && y > keys[i + 1].y) i++;
    const a = keys[i], b = keys[i + 1]; let k = clamp((y - a.y) / (b.y - a.y || 1));
    k = still.matches ? Math.round(k) : k * k * (3 - 2 * k);
    return a.v.map((v, j) => lerp(v, b.v[j], k));
  }

  /* ---------- page colours follow the night value ---------- */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const shown = { bg: rgb(THEMES[theme].bg), css: '' };
  function paint(night, ease) {
    const t = THEMES[theme], want = rgb(t.bg), n = rgb(NIGHT);
    shown.bg = shown.bg.map((c, i) => Math.abs(want[i] - c) < .5 ? want[i] : lerp(c, want[i], ease));
    const css = `rgb(${shown.bg.map((c, i) => Math.round(lerp(c, n[i], night)))})`;
    if (css != shown.css) { shown.css = css; html.style.setProperty('--bg', css); }
    html.style.setProperty('--ink', night > .45 ? NIGHT_INK : t.ink);
  }
  const head = $('header'), specs = $('#specs'), foot = $('footer');
  const chrome = () => { const under = e => { const r = e.getBoundingClientRect(); return r.top < 36 && r.bottom > 36; }; head.classList.toggle('over', under(specs) || under(foot)); };

  setTheme(theme); measure(); paint(target()[7], 1); chrome();
  addEventListener('resize', measure); addEventListener('load', measure); document.fonts?.ready.then(measure);
  addEventListener('scroll', chrome, { passive: true });

  /* ---------- movement speed control ---------- */
  let speed = 1; const slider = $('#speed'), out = $('#speedOut');
  slider.oninput = () => { const x = 40 ** (slider.value / 100); speed = 1 / x; out.textContent = x < 1.05 ? 'real time' : `${x < 10 ? x.toFixed(1) : Math.round(x)} times slower`; };
  slider.oninput();

  /* ---------- 3D ---------- */
  function start() {
    const T = THREE, canvas = $('#view');
    const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
    gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 1, 60); cam.position.z = 16;
    const halfH = Math.tan(14 * P / 180) * 16;
    const key = new T.DirectionalLight(0xffffff, 2.2); key.position.set(-4, 6, 9); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 24 }); key.shadow.radius = 5; key.shadow.bias = -.0006;
    scene.add(key);
    const watch = buildWatch(T), rig = new T.Group(); rig.add(watch.root); scene.add(rig);

    // Studio reflections: a room in the page colour with white light panels
    const pmrem = new T.PMREMGenerator(gl); let env;
    function studio() {
      const room = new T.Scene(), t = THEMES[theme], add = (c, k, w, h, x, y, z) => {
        const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); o.position.set(x, y, z); o.lookAt(0, 0, 0); room.add(o);
      };
      room.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.MeshBasicMaterial({ color: new T.Color(t.bg).lerp(new T.Color('#8a8a8a'), .8).multiplyScalar(.5), side: T.BackSide })));
      add('#fff', 7, 9, 5, 0, 11, 3); add('#fff', 5, 3, 12, -11, 2, 5); add('#fff', 3.5, 2, 12, 11, 0, 4); add('#fff', 1.2, 7, 2, 4, 6, 12); add('#fff', 4, 8, 3, 0, 5, -12);
      add('#000', 1, 5, 12, 7, -3, 10); add('#000', 1, 12, 4, 0, -11, 2);
      env?.dispose(); env = pmrem.fromScene(room, .02); scene.environment = env.texture;
      room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    }
    const m = watch.materials, dial = new T.Color(THEMES[theme].dial), strap = new T.Color(THEMES[theme].strap);
    m.dial.color.copy(dial); m.strap.color.copy(strap);
    onTheme = () => { dial.set(THEMES[theme].dial); strap.set(THEMES[theme].strap); studio(); };
    studio();

    // Every material that picks up reflections, so night can dim them all
    const shiny = new Set(); let lit = -1;
    watch.root.traverse(o => { for (const q of [o.material].flat()) if (q && 'envMapIntensity' in q) shiny.add(q); });

    // Name tags that follow the layers
    const tags = Object.values(watch.layers).map(g => { const e = document.createElement('span'); e.textContent = g.userData.label; $('#labels').append(e); return { e, g }; });

    let w = 0, h = 0;
    function size() {
      const cw = canvas.clientWidth, ch = canvas.clientHeight; if (cw == w && ch == h) return;
      w = cw; h = ch; gl.setPixelRatio(Math.min(devicePixelRatio, narrow ? 1.75 : 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    }

    // Drag to turn, pointer to tilt
    let yaw = 0, spin = 0, held = null, mx = 0, my = 0, tx = 0, ty = 0;
    $$('.grab').forEach(e => {
      e.onpointerdown = v => { held = v.clientX; e.setPointerCapture(v.pointerId); };
      e.onpointermove = v => { if (held === null) return; const d = (v.clientX - held) * .009; held = v.clientX; yaw += d; spin = d; };
      e.onpointerup = e.onpointercancel = () => { held = null; };
    });
    addEventListener('pointermove', e => { if (e.pointerType == 'mouse') { mx = e.clientX / vw - .5; my = e.clientY / vh - .5; } }, { passive: true });

    let now = target(), last = performance.now(), beats = 0, rot = -P + .5, rotV = 0, lastY = scrollY; const v3 = new T.Vector3();
    function frame(ms) {
      requestAnimationFrame(frame);
      const dt = Math.min(.05, (ms - last) / 1000); last = ms;
      const calm = still.matches, ease = calm ? 1 : 1 - Math.exp(-dt * 7), goal = target();
      now = now.map((v, i) => lerp(v, goal[i], ease));
      const [x, y, s, rx, ry, rz, open, night, label] = now;
      paint(night, calm ? 1 : 1 - Math.exp(-dt * 6));
      const sr = specs.getBoundingClientRect(); if (sr.top <= 0 && sr.bottom >= vh) return;   // fully covered: skip drawing
      size();

      if (held === null) { if (!calm) yaw += spin; spin *= Math.exp(-dt * 3); if (Math.abs(spin) < .002) yaw -= Math.sin(yaw / 2) * 2 * (calm ? 1 : Math.min(1, dt * 2)); yaw = ((yaw + P) % (2 * P) + 2 * P) % (2 * P) - P; }
      tx = lerp(tx, calm ? 0 : mx, ease * .5); ty = lerp(ty, calm ? 0 : my, ease * .5);
      const halfW = halfH * cam.aspect, fit = narrow ? Math.min(.96, halfW / 2.05) : Math.min(1, halfW / 5);
      rig.position.set(x * halfW, y * halfH, 0); rig.scale.setScalar(s * fit);
      rig.rotation.set(rx + ty * .22, ry + yaw * (1 - open) + tx * .35, rz);

      watch.explode(open); watch.night(night); watch.setTime(new Date(), calm);
      if (!calm) beats += dt * 8 * speed; watch.beat(beats);
      // The rotor is a loose weight: scrolling and dragging swing it
      const dy = scrollY - lastY; lastY = scrollY;
      if (!calm) { rotV += (-Math.cos(rot + P / 2) * 6 + clamp(dy, -60, 60) * .5 + spin * 60) * dt; rotV *= Math.exp(-dt * .9); rot += rotV * dt; }
      watch.rotor.rotation.z = rot;

      m.dial.color.lerp(dial, ease); m.strap.color.lerp(strap, ease);
      key.intensity = 2.2 * (1 - night) + .02; if (Math.abs(night - lit) > .001) { lit = night; for (const q of shiny) q.envMapIntensity = lerp(1, .05, night); }
      gl.render(scene, cam);

      for (const { e: el, g } of tags) {
        el.style.opacity = clamp((label - .6) * 2.5); if (label < .6) continue;
        // Right-hand edge of the layer as seen on screen, whatever the turn
        v3.setFromMatrixPosition(g.matrixWorld).project(cam);
        const edge = 1.95 * s * fit / halfW;
        el.style.transform = `translate(${((v3.x + edge) / 2 + .5) * w + 4}px,${(.5 - v3.y / 2) * h - 8}px)`;
      }
      if (!html.classList.contains('live')) html.classList.add('live');
    }
    document.fonts?.load('600 40px Jost').catch(() => {});
    requestAnimationFrame(frame);
  }
  // Dial lettering is drawn once, so wait briefly for the typeface. Without WebGL the still image stays.
  const font = Promise.all(['600 40px Jost', '500 40px Jost'].map(f => document.fonts?.load(f))).catch(() => {});
  Promise.race([font, new Promise(r => setTimeout(r, 1500))]).then(() => { try { start(); } catch (e) { console.warn('3D view unavailable', e); } });
}
