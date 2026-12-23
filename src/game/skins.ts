/* ─────────────────────────────────────────────────────────────
   SKIN SYSTEM — catalog phụ kiện + màu đuôi cho vịt

   Skin = { tailColor, hat?, glasses?, hair?, scarf?, bag? }
   - Mỗi slot tối đa 1 item.
   - Phụ kiện render bằng primitives gắn vào bone (xem Accessories.tsx).
   - Lưu theo TÊN người chơi trong localStorage → vào lại vẫn của mình.
───────────────────────────────────────────────────────────── */

export type SkinSlot = 'hat' | 'glasses' | 'hair' | 'scarf' | 'bag';

export interface DuckSkin {
  tailColor: string;
  hat?: string;
  glasses?: string;
  hair?: string;
  scarf?: string;
  bag?: string;
}

export interface SkinItem {
  id: string;
  slot: SkinSlot;
  name: string;
  icon: string;
}

export const TAIL_COLORS = [
  '#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585',
  '#ff8c42', '#8ac926', '#b388eb', '#ff595e', '#00bbf9',
  '#f15bb5', '#fee440',
];

export const SKIN_CATALOG: SkinItem[] = [
  // Mũ
  { id: 'santa',    slot: 'hat',     name: 'Mũ Noel',      icon: '🎅' },
  { id: 'captain',  slot: 'hat',     name: 'Mũ thuyền trưởng', icon: '🧢' },
  { id: 'tophat',   slot: 'hat',     name: 'Mũ chóp',      icon: '🎩' },
  { id: 'party',    slot: 'hat',     name: 'Mũ tiệc',      icon: '🥳' },
  // Kính
  { id: 'shades',   slot: 'glasses', name: 'Kính râm',     icon: '🕶️' },
  { id: 'nerd',     slot: 'glasses', name: 'Kính tròn',    icon: '🤓' },
  // Tóc
  { id: 'mohawk',   slot: 'hair',    name: 'Mohawk',       icon: '🔥' },
  { id: 'pigtails', slot: 'hair',    name: 'Tóc hai bên',  icon: '🎀' },
  // Phụ kiện khác
  { id: 'scarf',    slot: 'scarf',   name: 'Khăn quàng',   icon: '🧣' },
  { id: 'backpack', slot: 'bag',     name: 'Cặp sách',     icon: '🎒' },
];

export const DEFAULT_SKIN: DuckSkin = { tailColor: '#ff4d6d' };

const SLOT_KEY: Record<SkinSlot, keyof DuckSkin> = {
  hat: 'hat', glasses: 'glasses', hair: 'hair', scarf: 'scarf', bag: 'bag',
};

export function itemsOfSlot(slot: SkinSlot): SkinItem[] {
  return SKIN_CATALOG.filter(i => i.slot === slot);
}

/** Skin ngẫu nhiên — dùng khi người chơi chưa từng lưu skin. */
export function randomSkin(rand: () => number = Math.random): DuckSkin {
  const skin: DuckSkin = {
    tailColor: TAIL_COLORS[Math.floor(rand() * TAIL_COLORS.length)],
  };
  for (const item of SKIN_CATALOG) {
    if (rand() < 0.45) skin[SLOT_KEY[item.slot]] = item.id;
  }
  return skin;
}

/* ── Lưu trữ theo tên người chơi ─────────────────────────── */

const LS_PREFIX = 'duck-skin:';

export function loadSkin(name: string): DuckSkin | null {
  try {
    const raw = localStorage.getItem(LS_PREFIX + name);
    return raw ? (JSON.parse(raw) as DuckSkin) : null;
  } catch {
    return null;
  }
}

export function saveSkin(name: string, skin: DuckSkin) {
  try {
    localStorage.setItem(LS_PREFIX + name, JSON.stringify(skin));
  } catch { /* ignore */ }
}

/** Lấy skin của 1 người: đã lưu → dùng; chưa có → random + lưu luôn. */
export function skinForName(name: string): DuckSkin {
  return loadSkin(name) ?? (() => {
    const s = randomSkin();
    saveSkin(name, s);
    return s;
  })();
}
