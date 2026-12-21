import type { DuckModelInfo } from '../Duck/DuckModel';
import type { Availability } from '../../game/modelAvailability';

type Props = {
  availability: Availability;
  info: DuckModelInfo | null;
};

function fmt(n: number) {
  return n.toFixed(3);
}

export function ModelInspectorPanel({ availability, info }: Props) {
  return (
    <aside className="inspector">
      <h2>Phase 1 · Model Inspector</h2>
      <p className="hint">Real GLB only. No placeholder duck is ever substituted.</p>

      <div className="row">
        <span>File</span>
        <span>public/models/ducks/duck.glb</span>
      </div>

      {availability === 'checking' && <div className="badge">Checking model…</div>}

      {availability === 'missing' && (
        <>
          <div className="badge bad">Model file not found</div>
          <p className="hint">
            Put your duck.glb into <b>public/models/ducks/</b> and reload. Loader, scale
            normalization and animation detection are already wired to that path.
          </p>
        </>
      )}

      {availability === 'available' && info === null && (
        <div className="badge">Loading &amp; measuring model…</div>
      )}

      {availability === 'available' && info && (
        <>
          <div className="badge ok">Model loaded</div>
          <div className="row">
            <span>Raw size (x/y/z)</span>
            <span>
              {fmt(info.rawSize[0])} × {fmt(info.rawSize[1])} × {fmt(info.rawSize[2])}
            </span>
          </div>
          <div className="row">
            <span>Applied scale</span>
            <span>×{fmt(info.appliedScale)}</span>
          </div>
          <div className="row">
            <span>Meshes / skinned</span>
            <span>
              {info.meshes} / {info.skinnedMeshes}
            </span>
          </div>
          <div className="row">
            <span>Materials</span>
            <span>{info.materials}</span>
          </div>
          <div className="row">
            <span>Embedded animations</span>
            <span>{info.animations.length ? info.animations.join(', ') : 'none'}</span>
          </div>
          <div className="chips">
            {info.boneNames.slice(0, 12).map((n) => (
              <span className="chip" key={n}>
                {n}
              </span>
            ))}
          </div>
        </>
      )}
    </aside>
  );
}
