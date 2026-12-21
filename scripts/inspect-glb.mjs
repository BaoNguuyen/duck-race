// Reads the JSON chunk of a GLB and prints a compact rig/animation report.
import { readFileSync } from 'node:fs';

const path = process.argv[2];
if (!path) {
  console.error('usage: node scripts/inspect-glb.mjs <file.glb>');
  process.exit(1);
}

const buf = readFileSync(path);
const magic = buf.toString('ascii', 0, 4);
if (magic !== 'glTF') {
  console.error('not a GLB file');
  process.exit(1);
}

const jsonLen = buf.readUInt32LE(12);
const jsonType = buf.toString('ascii', 16, 20);
if (jsonType !== 'JSON') {
  console.error('first chunk is not JSON:', jsonType);
  process.exit(1);
}

const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));

const count = (arr) => (Array.isArray(arr) ? arr.length : 0);
console.log(`generator   : ${gltf.asset?.generator ?? 'unknown'}`);
console.log(
  [
    `nodes=${count(gltf.nodes)}`,
    `meshes=${count(gltf.meshes)}`,
    `materials=${count(gltf.materials)}`,
    `skins=${count(gltf.skins)}`,
    `animations=${count(gltf.animations)}`,
    `images=${count(gltf.images)}`,
    `accessors=${count(gltf.accessors)}`,
  ].join(' '),
);

console.log('--- animations ---');
if (gltf.animations?.length) {
  for (const a of gltf.animations) {
    const paths = [...new Set(a.channels.map((c) => c.target.path))];
    const targets = [...new Set(a.channels.map((c) => gltf.nodes[c.target.node]?.name).filter(Boolean))];
    console.log(
      `anim="${a.name}" channels=${a.channels.length} paths=[${paths.join(',')}] boneTargets=[${targets.slice(0, 24).join(', ')}]`,
    );
  }
} else {
  console.log('none');
}

console.log('--- skins ---');
if (gltf.skins?.length) {
  for (const s of gltf.skins) {
    const jointNames = s.joints.map((j) => gltf.nodes[j]?.name).filter(Boolean);
    console.log(`skin joints=${jointNames.length}`);
    console.log(`  joints: ${jointNames.join(', ')}`);
  }
} else {
  console.log('none');
}

console.log('--- meshes ---');
for (const m of gltf.meshes ?? []) {
  console.log(`mesh="${m.name}" prims=${m.primitives.length}`);
}

console.log('--- materials ---');
for (const mat of gltf.materials ?? []) console.log(`mat="${mat.name}"`);

console.log('--- node tree (name | mesh | skin | children) ---');
for (const n of gltf.nodes ?? []) {
  console.log(
    `node="${n.name}" mesh=${n.mesh ?? '-'} skin=${n.skin ?? '-'} children=${count(n.children)}`,
  );
}

const totalBin = buf.length;
console.log(`fileBytes=${totalBin} jsonBytes=${jsonLen} binBytes=${totalBin - 20 - jsonLen}`);
