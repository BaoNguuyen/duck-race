import * as THREE from 'three';

/* ─────────────────────────────────────────────────────────────
   ACCESSORIES — phụ kiện vịt dựng bằng primitives, gắn vào bone.
   Mỗi builder trả THREE.Group đặt ở gốc bone tương ứng:
   - 'dau' (head): hat, glasses, hair
   - 'co' (neck):  scarf
   - 'than' (body): bag
   Tọa độ tính theo không gian model (trước scale ~3x).
───────────────────────────────────────────────────────────── */

function std(color: string, roughness = 0.6): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function basic(color: string): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color });
}

/* ── Mắt (luôn có, không phải skin) ───────────────────────── */

export function makeEyes(): THREE.Group {
  const g = new THREE.Group();
  const mat = std('#14100c', 0.25);
  const geo = new THREE.SphereGeometry(0.032, 8, 8);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(geo, mat);
    eye.position.set(sx * 0.075, 0.1, 0.135);
    g.add(eye);
  }
  return g;
}

/* ── Đuôi (màu theo skin.tailColor) ───────────────────────── */

export function makeTail(color: string): THREE.Group {
  const g = new THREE.Group();
  // Nâng quạt lên ngang mông: bone 'duoi' thấp, để yên quạt chúc xuống
  // trông như túi lệch dưới bụng (đã verify bằng screenshot phân tích).
  g.position.set(0, 0.2, -0.1);
  const mat = std(color, 0.6);
  mat.side = THREE.DoubleSide;

  // quạt lông đuôi: 3 lá dẹt xòe ra sau
  const leafGeo = new THREE.ConeGeometry(0.08, 0.4, 4);
  for (let i = -1; i <= 1; i++) {
    const leaf = new THREE.Mesh(leafGeo, mat);
    leaf.scale.set(0.35, 1, 1); // dẹt
    leaf.position.set(i * 0.07, 0.14 + Math.abs(i) * -0.02, -0.1);
    leaf.rotation.set(-1.35, 0, i * 0.45);
    g.add(leaf);
  }
  return g;
}

/* ── Mũ ──────────────────────────────────────────────────── */

export function makeHat(itemId: string): THREE.Group | null {
  switch (itemId) {
    case 'santa':   return santaHat();
    case 'captain': return captainHat();
    case 'tophat':  return topHat();
    case 'party':   return partyHat();
    default:        return null;
  }
}

/** Mũ ông già Noel — vành trắng, thân đỏ dài rủ xuống một bên, quả bông. */
function santaHat(): THREE.Group {
  const g = new THREE.Group();
  const red = std('#c62828', 0.55);
  const white = std('#fafafa', 0.7);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.04, 18), white);
  brim.position.y = 0.15;
  g.add(brim);

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 16), red);
  cone.position.set(0.03, 0.33, -0.03);
  cone.rotation.set(-0.15, 0, 0.55);
  g.add(cone);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.135, 0.07, 16), white);
  band.position.set(0.005, 0.2, -0.008);
  band.rotation.z = 0.12;
  g.add(band);

  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), white);
  pom.position.set(0.16, 0.52, -0.1);
  g.add(pom);
  return g;
}

function captainHat(): THREE.Group {
  const g = new THREE.Group();
  const navy = std('#1d3557', 0.7);
  const white = std('#f1faee', 0.7);

  // vành mũ
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 18), navy);
  brim.position.y = 0.15;
  g.add(brim);
  // thân mũ thấp
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.14, 18), navy);
  top.position.y = 0.22;
  g.add(top);
  // sao vàng trên đỉnh
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), basic('#ffd166'));
  star.position.y = 0.32;
  g.add(star);
  // dải trắng quanh thân
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.17, 0.04, 18), white);
  band.position.y = 0.18;
  g.add(band);
  return g;
}

function topHat(): THREE.Group {
  const g = new THREE.Group();
  const black = std('#1a1a2e', 0.5);
  const red = std('#c62828', 0.6);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.025, 20), black);
  brim.position.y = 0.15;
  g.add(brim);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 18), black);
  top.position.y = 0.3;
  g.add(top);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.05, 18), red);
  band.position.y = 0.2;
  g.add(band);
  return g;
}

function partyHat(): THREE.Group {
  const g = new THREE.Group();
  const colors = ['#ffd166', '#4cc9f0', '#f72585', '#06d6a0'];
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 12), std(colors[0], 0.6));
  cone.position.set(0.02, 0.3, -0.02);
  cone.rotation.z = 0.35;
  g.add(cone);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), std('#ffffff', 0.7));
  pom.position.set(0.09, 0.48, -0.04);
  g.add(pom);
  return g;
}

/* ── Kính ────────────────────────────────────────────────── */

export function makeGlasses(itemId: string): THREE.Group | null {
  switch (itemId) {
    case 'shades': return shades();
    case 'nerd':   return nerdGlasses();
    default:       return null;
  }
}

function shades(): THREE.Group {
  const g = new THREE.Group();
  const mat = basic('#0d0d1a');
  const lensGeo = new THREE.BoxGeometry(0.11, 0.07, 0.02);
  for (const sx of [-1, 1]) {
    const lens = new THREE.Mesh(lensGeo, mat);
    lens.position.set(sx * 0.075, 0.1, 0.15);
    g.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 0.02), mat);
  bridge.position.set(0, 0.105, 0.15);
  g.add(bridge);
  return g;
}

function nerdGlasses(): THREE.Group {
  const g = new THREE.Group();
  const mat = basic('#5a3a1a');
  const ringGeo = new THREE.TorusGeometry(0.045, 0.008, 6, 14);
  for (const sx of [-1, 1]) {
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.position.set(sx * 0.07, 0.1, 0.15);
    g.add(ring);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 0.015), mat);
  bridge.position.set(0, 0.105, 0.15);
  g.add(bridge);
  return g;
}

/* ── Tóc (gắn bone dau) ──────────────────────────────────── */

export function makeHair(itemId: string): THREE.Group | null {
  switch (itemId) {
    case 'mohawk':   return mohawk();
    case 'pigtails': return pigtails();
    default:         return null;
  }
}

function mohawk(): THREE.Group {
  const g = new THREE.Group();
  const mat = std('#ff4d6d', 0.7);
  for (let i = 0; i < 5; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16 - i * 0.015, 5), mat);
    spike.position.set(0, 0.16 + i * 0.01, 0.02 - i * 0.055);
    spike.rotation.x = -0.5 - i * 0.12;
    g.add(spike);
  }
  return g;
}

function pigtails(): THREE.Group {
  const g = new THREE.Group();
  const mat = std('#5a3a1a', 0.8);
  const bandGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const tailGeo = new THREE.CapsuleGeometry(0.035, 0.14, 3, 6);
  for (const sx of [-1, 1]) {
    const band = new THREE.Mesh(bandGeo, std('#ffd166', 0.6));
    band.position.set(sx * 0.11, 0.08, 0.02);
    g.add(band);
    const tail = new THREE.Mesh(tailGeo, mat);
    tail.position.set(sx * 0.14, -0.02, 0.0);
    tail.rotation.z = sx * 0.7;
    g.add(tail);
  }
  return g;
}

/* ── Khăn quàng (gắn bone co — cổ) ────────────────────────── */

export function makeScarf(): THREE.Group {
  const g = new THREE.Group();
  const mat = std('#e63946', 0.85);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 8, 14), mat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.05;
  g.add(ring);
  // đuôi khăn buông
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.02), mat);
  tail.position.set(0.08, -0.16, 0.05);
  tail.rotation.z = 0.3;
  g.add(tail);
  return g;
}

/* ── Cặp sách (gắn bone than — lưng) ──────────────────────── */

export function makeBackpack(): THREE.Group {
  const g = new THREE.Group();
  const body = std('#4cc9f0', 0.7);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.1), body);
  pack.position.set(0, 0.3, -0.2);
  g.add(pack);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.11), std('#3a86ff', 0.7));
  flap.position.set(0, 0.4, -0.2);
  g.add(flap);
  return g;
}

/* ── Dispatcher theo item id ──────────────────────────────── */

/** Trả về group phụ kiện tương ứng, hoặc null nếu id lạ. */
export function buildAccessory(itemId: string): THREE.Group | null {
  switch (itemId) {
    case 'santa': case 'captain': case 'tophat': case 'party':
      return makeHat(itemId);
    case 'shades': case 'nerd':
      return makeGlasses(itemId);
    case 'mohawk': case 'pigtails':
      return makeHair(itemId);
    case 'scarf':
      return makeScarf();
    case 'backpack':
      return makeBackpack();
    default:
      return null;
  }
}
