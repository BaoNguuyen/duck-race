/**
 * Tiny event bus between RaceScene (which knows duck positions every frame)
 * and RaceEffects (which owns the InstancedMeshes that render footprints
 * and straw dust). Events are queued and drained once per frame.
 */

export type FootprintEvent = { x: number; z: number };
export type DustEvent = { x: number; z: number; speed: number };

const MAX_QUEUE = 2048;

const footprintQueue: FootprintEvent[] = [];
const dustQueue: DustEvent[] = [];

function push<T>(q: T[], item: T) {
  if (q.length >= MAX_QUEUE) q.splice(0, q.length - MAX_QUEUE + 1);
  q.push(item);
}

export const effects = {
  addFootprint(x: number, z: number) {
    push(footprintQueue, { x, z });
  },
  addDust(x: number, z: number, speed: number) {
    push(dustQueue, { x, z, speed });
  },
  drainFootprints(): FootprintEvent[] {
    return footprintQueue.splice(0, footprintQueue.length);
  },
  drainDust(): DustEvent[] {
    return dustQueue.splice(0, dustQueue.length);
  },
};
