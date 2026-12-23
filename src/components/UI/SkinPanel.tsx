import {
  TAIL_COLORS, itemsOfSlot,
  type DuckSkin, type SkinSlot,
} from '../../game/skins';
import { DuckPreview } from './DuckPreview';

const SLOTS: Array<{ slot: SkinSlot; label: string }> = [
  { slot: 'hat',     label: 'Mũ' },
  { slot: 'glasses', label: 'Kính' },
  { slot: 'hair',    label: 'Tóc' },
  { slot: 'scarf',   label: 'Khăn' },
  { slot: 'bag',     label: 'Cặp' },
];

type Props = {
  skin: DuckSkin;
  onChange: (skin: DuckSkin) => void;
};

/** Editor skin: chọn màu đuôi + bật/tắt phụ kiện theo slot. */
export function SkinPanel({ skin, onChange }: Props) {
  const setSlot = (slot: SkinSlot, id: string | undefined) => {
    const next = { ...skin };
    const key = slot as keyof DuckSkin;
    if (id === undefined) delete next[key];
    else (next as Record<string, string | undefined>)[key] = id;
    onChange(next);
  };

  return (
    <div className="skin-panel">
      <DuckPreview skin={skin} height={140} />
      {/* Màu đuôi */}
      <div className="skin-row">
        <span className="skin-row-label">🦆 Đuôi</span>
        <div className="skin-swatches">
          {TAIL_COLORS.map(c => (
            <button key={c}
              className={`skin-swatch${skin.tailColor === c ? ' active' : ''}`}
              style={{ background: c }}
              onClick={() => onChange({ ...skin, tailColor: c })}
              title={c}
            />
          ))}
        </div>
      </div>

      {/* Phụ kiện theo slot */}
      {SLOTS.map(({ slot, label }) => {
        const items = itemsOfSlot(slot);
        if (!items.length) return null;
        const current = skin[slot];
        return (
          <div className="skin-row" key={slot}>
            <span className="skin-row-label">{label}</span>
            <div className="skin-items">
              <button className={`skin-item${!current ? ' active' : ''}`}
                onClick={() => setSlot(slot, undefined)}>
                ✕
              </button>
              {items.map(it => (
                <button key={it.id}
                  className={`skin-item${current === it.id ? ' active' : ''}`}
                  onClick={() => setSlot(slot, current === it.id ? undefined : it.id)}
                  title={it.name}>
                  {it.icon}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
