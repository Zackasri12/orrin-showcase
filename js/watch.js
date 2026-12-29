// Builds the watch out of plain geometry. No model files: every part is made here.
// 1 unit = 10 mm. The dial faces +z. buildWatch() returns the parts main.js animates.
function buildWatch(T) {
  const { PI, sin, cos, atan2 } = Math, TAU = PI * 2;
  const canvas = (s, draw) => {
    const c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'); g.translate(s / 2, s / 2); draw(g, s / 2);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  };

  /* ---------- materials ---------- */
  const metal = (color, roughness = .18, more) => new T.MeshStandardMaterial({ color, metalness: 1, roughness, ...more });
  const m = {
    steel: metal(0xe4e6e8, .14), brushed: metal(0xc9ccd0, .36), brass: metal(0xe3b765, .26), rose: metal(0xf0b494, .4),
    blue: metal(0x2744c8, .22), ruby: new T.MeshPhysicalMaterial({ color: 0xd4083f, roughness: .08, clearcoat: 1 }),
    dial: new T.MeshPhysicalMaterial({ color: 0xc22a05, metalness: .7, roughness: .5 }),
    strap: new T.MeshStandardMaterial({ color: 0xb52c0b, roughness: .72, transparent: true }),
    thread: new T.MeshStandardMaterial({ color: 0xfff1e4, roughness: .8, transparent: true }),
    lume: new T.MeshStandardMaterial({ color: 0xfbf7ea, roughness: .6, emissive: 0x18ff8c, emissiveIntensity: 0 }),
    glass: new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .02, transparent: true, opacity: .1, clearcoat: 1, depthWrite: false }),
    glow: []
  };

  /* ---------- helpers ---------- */
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); return o;
  };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const lathe = (pts, seg = 128) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg).rotateX(PI / 2);
  const disc = (r, h, seg = 64) => new T.CylinderGeometry(r, r, h, seg).rotateX(PI / 2);
  const extrude = (shape, depth, bevel = .012) => new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 32 });
  const hole = (x, y, r) => new T.Path().absarc(x, y, r, 0, TAU, true);

  // Gear with n teeth. Pitch radius is n * .015, so any two of these mesh.
  const gear = (n, spokes = 5, depth = .05) => {
    const r = n * .015, s = new T.Shape(), out = r + .014, inn = r - .018;
    for (let i = 0; i < n; i++) for (const [d, q] of [[-.3, inn], [-.14, out], [.14, out], [.3, inn]]) {
      const a = (i + d) / n * TAU; s[i || d > -.3 ? 'lineTo' : 'moveTo'](cos(a) * q, sin(a) * q);
    }
    const ro = r * .74, ri = r * .3;
    if (spokes) for (let i = 0; i < spokes; i++) {
      const a = i / spokes * TAU, b = (i + 1) / spokes * TAU, h = new T.Path();
      h.absarc(0, 0, ro, a + .1, b - .1, false); h.absarc(0, 0, ri, b - .26, a + .26, true); h.closePath(); s.holes.push(h);
    }
    return extrude(s, depth, .005);
  };

  const root = new T.Group();
  // Front to back. `out` is how far each layer travels when the watch comes apart.
  const L = {};
  for (const [k, out, label] of [['crystal', 3.05, 'Crystal'], ['hands', 2.05, 'Hands'], ['dial', 1.2, 'Dial'],
    ['case', 0, 'Case'], ['movement', -1.3, 'Movement'], ['back', -2.6, 'Display back']]) {
    L[k] = group(root); L[k].userData = { out, label };
  }

  /* ---------- case, lugs, crown ---------- */
  mesh(lathe([[1.7, -.3], [1.84, -.3], [1.9, -.2], [1.92, 0], [1.9, .18], [1.84, .25], [1.7, .25], [1.7, -.3]]), m.steel, L.case);
  const lug = new T.Shape();                         // side profile: x runs outward, y is height
  lug.moveTo(0, -.24); lug.lineTo(0, .2); lug.quadraticCurveTo(.5, .2, .8, -.18);
  lug.quadraticCurveTo(.9, -.36, .78, -.42); lug.quadraticCurveTo(.5, -.28, 0, -.24);
  const lugGeo = extrude(lug, .24, .035).translate(0, 0, -.12);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const o = mesh(lugGeo, m.steel, L.case, sx * 1.2, sy * 1.42, 0);
    o.matrixAutoUpdate = false;                      // map profile (x,y,z) to watch (y,z,x)
    o.matrix.makeBasis(new T.Vector3(0, sy, 0), new T.Vector3(0, 0, 1), new T.Vector3(sy, 0, 0)).setPosition(o.position);
  }
  const crown = group(L.case, 1.9, 0, 0), knurl = new T.Shape();
  for (let i = 0; i < 96; i++) { const a = i / 96 * TAU, q = i % 4 < 2 ? .235 : .212; knurl[i ? 'lineTo' : 'moveTo'](cos(a) * q, sin(a) * q); }
  mesh(extrude(knurl, .2, .015).rotateY(PI / 2), m.steel, crown, .07);
  mesh(new T.CylinderGeometry(.12, .12, .12, 24).rotateZ(PI / 2), m.brushed, crown, .02);

  /* ---------- strap: a flat band bent backwards, away from the case ---------- */
  const straps = [];
  for (const s of [1, -1]) {
    const g = group(L.case), len = s > 0 ? 3.7 : 4.6;
    const at = (v, x, h) => {                        // v 0..1 along the strap, h above its centre line
      const a = v * 1.15, R = len / 1.15, taper = 1 - .14 * v;
      return [x * taper, s * (1.98 + sin(a) * (R + h)), -.24 - R + cos(a) * (R + h)];
    };
    const geo = new T.BoxGeometry(1.94, 1, .2, 12, 48, 4), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), v = p.getY(i) + .5, z = p.getZ(i), e = Math.abs(x) / .97;
      z *= 1 - .45 * e ** 6;                         // soft edges
      if (s < 0 && v > .93) v = .93 + (v - .93) * Math.sqrt(Math.max(0, 1 - e * e)) * 1.6;   // rounded tip
      p.setXYZ(i, ...at(v, x, z + .06 * (1 - v) * (1 - e ** 4)));
    }
    if (s < 0) { const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; }
    geo.computeVertexNormals(); mesh(geo, m.strap, g);
    const n = 34, st = new T.InstancedMesh(new T.CapsuleGeometry(.014, .06, 3, 6), m.thread, n * 2), o = new T.Object3D();
    for (let i = 0; i < n * 2; i++) {
      const v = .04 + (i >> 1) / n * .88; o.position.set(...at(v, (i % 2 ? 1 : -1) * .82, .1)); o.rotation.x = -s * v * 1.15 * 1; o.updateMatrix(); st.setMatrixAt(i, o.matrix);
    }
    g.add(st);
    if (s < 0) for (let i = 0; i < 6; i++) {
      const v = .5 + i * .07, h = mesh(disc(.05, .02, 20), new T.MeshBasicMaterial({ color: 0x140603 }), g, ...at(v, 0, .105)); h.rotation.x = v * 1.15;
    } else {
      const b = new T.Shape(); b.moveTo(-1, -.3); b.lineTo(1, -.3); b.lineTo(1, .3); b.lineTo(-1, .3); b.closePath();
      const c = new T.Path(); c.moveTo(-.86, -.17); c.lineTo(-.86, .17); c.lineTo(.86, .17); c.lineTo(.86, -.17); c.closePath(); b.holes.push(c);
      const k = mesh(extrude(b, .08, .03), m.steel, g, ...at(1.03, 0, -.04)); k.rotation.x = -1.15;
    }
    g.userData.s = s; straps.push(g);
  }

  /* ---------- crystal and bezel ---------- */
  mesh(lathe([[1.6, .25], [1.88, .25], [1.88, .3], [1.8, .4], [1.66, .44], [1.6, .4], [1.6, .25]]), m.steel, L.crystal);
  const dome = z0 => { const p = []; for (let i = 0; i <= 24; i++) { const r = 1.62 * i / 24; p.push([Math.max(r, 1e-4), z0 + .15 * (1 - (r / 1.62) ** 2)]); } return p; };
  mesh(lathe(dome(.4).reverse()), m.glass, L.crystal).renderOrder = 5;

  /* ---------- dial ---------- */
  const plate = mesh(disc(1.68, .05, 128), m.dial, L.dial, 0, 0, .1); plate.receiveShadow = true;
  const print = canvas(1024, (g, h) => {
    const u = h / 1.68; g.fillStyle = g.strokeStyle = '#fff4e8'; g.textAlign = 'center'; g.lineCap = 'butt';
    for (let i = 0; i < 240; i++) {
      g.save(); g.rotate(i / 240 * TAU); const major = i % 20 == 0, min = i % 4 == 0;
      g.fillRect(-(major ? 3 : 1.5), -1.6 * u, major ? 6 : 3, (min ? .09 : .045) * u); g.restore();
    }
    g.font = `600 ${.23 * u}px Jost,Futura,sans-serif`; g.fillText('Orrin', 0, -.55 * u);
    g.font = `500 ${.095 * u}px Jost,Futura,sans-serif`; g.fillText('Automatic', 0, .68 * u); g.fillText('100 m', 0, .81 * u);
  });
  const face = mesh(new T.CircleGeometry(1.68, 96), new T.MeshStandardMaterial({ map: print, transparent: true, roughness: .6 }), L.dial, 0, 0, .128);
  face.receiveShadow = true;
  for (let i = 0; i < 12; i++) {
    const g = group(L.dial, 0, 0, .13); g.rotation.z = -i / 12 * TAU;
    const w = i % 3 ? .1 : .15, len = i % 3 ? .32 : .42;
    for (const x of i ? [0] : [-.1, .1]) {
      const b = mesh(new T.BoxGeometry(w, len, .07), m.steel, g, x, 1.44 - len / 2, .035); b.castShadow = true;
      mesh(new T.BoxGeometry(w - .045, len - .045, .02), m.lume, g, x, 1.44 - len / 2, .068);
    }
  }
  // Soft halo that only shows at night
  const halo = (size, w, h, draw) => {
    const mat = new T.MeshBasicMaterial({ map: canvas(size, draw), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    m.glow.push(mat); const o = new T.Mesh(new T.PlaneGeometry(w, h), mat); o.renderOrder = 4; return o;
  };
  const dialHalo = halo(1024, 3.36, 3.36, (g, h) => {
    const u = h / 1.68; g.fillStyle = '#3dffa8'; g.filter = `blur(${.075 * u}px)`;
    for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * TAU); const w = i ? .13 : .34; g.fillRect(-w / 2 * u, -1.44 * u, w * u, (i % 3 ? .32 : .42) * u); g.restore(); }
  });
  dialHalo.position.z = .215; L.dial.add(dialHalo);

  /* ---------- hands ---------- */
  const hand = (len, w, z) => {
    const g = group(L.hands, 0, 0, z), s = new T.Shape();
    const outline = (sh, k, b, t) => { sh.moveTo(-w * k, b); sh.lineTo(-w * k, t - w); sh.lineTo(0, t); sh.lineTo(w * k, t - w); sh.lineTo(w * k, b); sh.closePath(); };
    outline(s, 1, -.22, len); mesh(extrude(s, .02, .008), m.steel, g).castShadow = true;
    const f = new T.Shape(); outline(f, .55, .3, len - .06); mesh(extrude(f, .012, 0), m.lume, g, 0, 0, .02);
    const o = halo(256, len * 1.3, len * 1.3, (c, h) => { const u = h / (len * .65); c.fillStyle = '#3dffa8'; c.filter = `blur(${.06 * u}px)`; c.fillRect(-w * .6 * u, -(len - .3) / 2 * u, w * 1.2 * u, (len - .3) * u); });
    o.position.set(0, .3 + (len - .36) / 2, .05); g.add(o);
    return g;
  };
  const hour = hand(.88, .085, .23), minute = hand(1.36, .066, .28), second = group(L.hands, 0, 0, .33);
  m.second = new T.MeshStandardMaterial({ color: 0xfff4e8, roughness: .4 });
  mesh(new T.BoxGeometry(.02, 1.9, .015), m.second, second, 0, .52).castShadow = true;
  mesh(disc(.075, .02, 32), m.second, second, 0, -.36); mesh(disc(.075, .06, 32), m.steel, second);

  /* ---------- movement, built facing the display back ---------- */
  const mv = group(L.movement, 0, 0, -.05); mv.rotation.y = PI;
  const perlage = canvas(1024, (g, h) => {
    g.fillStyle = '#c4c8cc'; g.fillRect(-h, -h, h * 2, h * 2);
    for (let y = -h; y < h; y += 20) for (let x = -h; x < h; x += 20) {
      const q = g.createRadialGradient(x - 4, y - 4, 1, x, y, 14); q.addColorStop(0, '#dfe2e4'); q.addColorStop(.8, '#c3c7cb'); q.addColorStop(1, '#b1b6bb');
      g.fillStyle = q; g.beginPath(); g.arc(x, y, 14, 0, TAU); g.fill();
    }
  });
  mesh(disc(1.6, .1, 128), [m.brushed, metal(0xffffff, .34, { map: perlage }), metal(0xffffff, .34, { map: perlage })], mv);
  const wheels = [], train = [[36, 0, 0], [24, -.5], [20, .93], [16, -.98], [12, -1.82]];   // [teeth, direction to next]
  let px = -.7, py = .5;
  train.forEach(([n, dir], i) => {
    if (i) { const d = (train[i - 1][0] + n) * .015; px += cos(dir) * d; py += sin(dir) * d; }
    const g = group(mv, px, py, .09); mesh(gear(n, i == 0 ? 0 : i == 4 ? 4 : 5), i == 4 ? m.steel : i % 2 ? m.rose : m.brass, g);
    if (i == 0) { mesh(disc(.4, .03), m.brushed, g, 0, 0, .065); mesh(lathe([[.3, .08], [.34, .1], [.38, .08]], 64), m.brass, g); }
    mesh(disc(.03, .22, 20), m.steel, g, 0, 0, .06);
    wheels.push({ g, n, dir, x: px, y: py });
  });
  // Jewel in a gold setting, and a blued screw
  const jewel = (x, y, z, r = .06) => { mesh(new T.TorusGeometry(r, .016, 10, 32), m.brass, mv, x, y, z); mesh(new T.SphereGeometry(r, 24, 12).scale(1, 1, .4), m.ruby, mv, x, y, z); };
  const screw = (x, y, z) => { mesh(disc(.055, .04, 28), m.blue, mv, x, y, z); const s = mesh(new T.BoxGeometry(.1, .014, .01), new T.MeshBasicMaterial({ color: 0x060a22 }), mv, x, y, z + .018); s.rotation.z = x * 7 + y; };
  // Bridges: rounded bars that hold the pivots
  const bar = (a, b, w, z) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), s = new T.Shape();
    s.absarc(0, 0, w, PI / 2, PI * 1.5, false); s.absarc(len, 0, w, -PI / 2, PI / 2, false); s.closePath();
    const o = mesh(extrude(s, .05, .016), m.brushed, mv, a[0], a[1], z); o.rotation.z = atan2(dy, dx); return o;
  };
  const W = wheels.map(w => [w.x, w.y]);
  bar(W[0], W[1], .105, .2); bar(W[1], W[2], .1, .2); bar(W[2], [.72, 1.13], .1, .2);
  bar(W[3], [1.38, .3], .095, .2); bar(W[4], [1.3, -.5], .085, .2);
  bar(W[0], [-1.3, .72], .1, .2);
  W.forEach(([x, y]) => jewel(x, y, .272)); screw(.72, 1.13, .27); screw(1.38, .3, .27); screw(1.3, -.5, .27); screw(-1.3, .72, .27);
  // Balance wheel, hairspring and its cock
  const B = [.1, -.86], balance = group(mv, ...B, .12);
  mesh(new T.TorusGeometry(.44, .032, 12, 80), m.brass, balance);
  for (let i = 0; i < 3; i++) { const o = mesh(new T.BoxGeometry(.44, .045, .03), m.brass, group(balance), .22); o.parent.rotation.z = i / 3 * TAU; }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; mesh(new T.SphereGeometry(.028, 12, 8), m.steel, balance, cos(a) * .475, sin(a) * .475); }
  const spiral = []; for (let i = 0; i <= 260; i++) { const a = i / 260 * TAU * 6, r = .06 + .2 * i / 260; spiral.push(new T.Vector3(cos(a) * r, sin(a) * r, 0)); }
  const spring = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(spiral), 420, .006, 5), m.blue, mv, ...B, .17);
  bar([-.62, -1.28], B, .1, .23); jewel(...B, .305, .075); screw(-.62, -1.28, .3);
  // Pallet fork between the escape wheel and the balance
  const fork = group(mv, W[4][0] * .55 + B[0] * .45, W[4][1] * .55 + B[1] * .45, .09); fork.userData.a = atan2(W[4][1] - B[1], W[4][0] - B[0]);
  mesh(new T.BoxGeometry(.34, .035, .03), m.steel, fork); mesh(new T.BoxGeometry(.035, .24, .03), m.steel, fork, .11);
  for (const y of [-.12, .12]) mesh(new T.BoxGeometry(.06, .035, .05), m.ruby, fork, .13, y);
  // Rotor: the weight that winds the watch as it moves
  const rotor = group(mv, 0, 0, .36), rs = new T.Shape();
  rs.absarc(0, 0, 1.5, .1, PI - .1, false); rs.absarc(0, 0, 1.24, PI - .1, .1, true); rs.closePath();
  mesh(extrude(rs, .05, .014), m.rose, rotor);
  for (const a of [PI * .3, PI * .7]) { const o = mesh(new T.BoxGeometry(1.26, .07, .035), m.steel, group(rotor), .63, 0, .02); o.parent.rotation.z = a; }
  mesh(disc(.13, .08, 40), m.steel, rotor, 0, 0, .02); mesh(disc(.06, .1, 6), m.blue, rotor, 0, 0, .02);
  // Dial side of the movement
  for (const [n, x, y] of [[20, 0, 0], [14, .51, 0], [24, -.33, .57]]) mesh(gear(n, 5, .04), n == 14 ? m.steel : m.brass, L.movement, x, y, .01);
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + .5; mesh(disc(.05, .03, 24), m.ruby, L.movement, cos(a) * 1.2, sin(a) * 1.2, .01); }

  /* ---------- display back ---------- */
  mesh(lathe([[1.5, -.3], [1.5, -.56], [1.58, -.6], [1.76, -.56], [1.84, -.42], [1.84, -.305], [1.5, -.3]]), m.brushed, L.back);
  mesh(disc(1.52, .02, 96), m.glass, L.back, 0, 0, -.54).renderOrder = 5;
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; mesh(disc(.06, .03, 24), m.steel, L.back, cos(a) * 1.67, sin(a) * 1.67, -.58); }

  m.metals = [m.steel, m.brushed, m.brass, m.rose, m.blue];

  return {
    root, layers: L, materials: m, rotor,
    explode(k) {
      for (const g of Object.values(L)) g.position.z = g.userData.out * k;
      m.glass.opacity = .06 + .2 * k; const f = Math.max(0, 1 - k * 2.2); m.strap.opacity = m.thread.opacity = f;
      for (const s of straps) { s.visible = f > .01; s.position.y = s.userData.s * k * 2.5; }
    },
    setTime(d, tick) {
      const s = d.getSeconds() + (tick ? 0 : Math.floor(d.getMilliseconds() / 125) / 8), mi = d.getMinutes() + s / 60, h = d.getHours() % 12 + mi / 60;
      second.rotation.z = -s / 60 * TAU; minute.rotation.z = -mi / 60 * TAU; hour.rotation.z = -h / 12 * TAU;
    },
    // beats: running count. The escape wheel moves half a tooth per beat and drives the train backwards.
    beat(beats) {
      const swing = sin(beats * PI), whole = Math.floor(beats), part = beats - whole, step = whole + Math.min(1, part * 4);
      balance.rotation.z = cos(beats * PI) * 2.3; spring.rotation.z = balance.rotation.z * .12; spring.scale.setScalar(1 + .05 * cos(beats * PI));
      fork.rotation.z = fork.userData.a + (whole % 2 ? -1 : 1) * .12 * (Math.min(1, part * 4) * 2 - 1);
      let phi = step * TAU / 24 * wheels[4].n / wheels[0].n; wheels[0].g.rotation.z = phi;
      for (let i = 1; i < 5; i++) { const a = wheels[i - 1], b = wheels[i]; phi = b.dir + PI - PI / b.n + (b.dir - phi) * a.n / b.n; b.g.rotation.z = phi; }
      return swing;
    },
    night(k) { m.lume.emissiveIntensity = k * .95; for (const g of m.glow) g.opacity = k * .75; }
  };
}
