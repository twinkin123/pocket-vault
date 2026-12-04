// Combine one Meshtint form (its mesh FBX plus the chosen animation FBXs) into a single GLB with no textures.
// Usage: node convert-form.mjs <mesh.FBX> <out.glb> idle=<file> walk=<file> ...  (build.py calls this)
import fs from 'fs';
import path from 'path';
globalThis.self = globalThis;
globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext: () => null }) };
class FR { readAsArrayBuffer(b) { b.arrayBuffer().then(a => { this.result = a; this.onloadend && this.onloadend(); }); } readAsDataURL(b) { b.arrayBuffer().then(a => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(a).toString('base64'); this.onloadend && this.onloadend(); }); } }
globalThis.FileReader = FR;
const THREE = await import('three');
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
const [, , meshFile, outFile, ...args] = process.argv; // args: name=file for each clip, and optionally up=y or up=z
const force = (args.find(a => a.startsWith('up=')) || '').slice(3), clipSpecs = args.filter(a => !a.startsWith('up='));
const L = new FBXLoader();
const load = f => { const b = fs.readFileSync(f); return L.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); };
const base = load(meshFile);
// These files are Z-up (3ds Max); the web is Y-up. Wrap the model in a turned group so it stands upright.
base.updateMatrixWorld(true); const rest = new THREE.Box3().setFromObject(base);
const zUp = force ? force === 'z' : !(Math.abs(rest.min.y) < 1 && Math.abs(rest.min.z) > 1); // a Y-up file stands exactly on y = 0; most files here are Z-up (3ds Max). build.py can force it
const root = new THREE.Group(); if (zUp) root.rotation.x = -Math.PI / 2; const top = new THREE.Group(); top.add(root); root.add(base);
const bones = new Set(); base.traverse(o => bones.add(o.name));
const clips = [];
for (const s of clipSpecs) {
  const [name, file] = s.split('=');
  const o = load(file); const c = o.animations[0];
  if (!c) { console.error('no clip in', file); continue; }
  c.name = name;
  // keep only tracks for nodes that exist on the mesh, and thin out repeated keys (a track that never changes still holds the pose, so it stays)
  c.tracks = c.tracks.filter(t => bones.has(t.name.split('.')[0]));
  c.optimize();
  clips.push(c);
}
const meshes = []; base.traverse(o => { if (o.isMesh) meshes.push(o.name + ':' + (Array.isArray(o.material) ? o.material.map(m => m.name).join('+') : o.material.name)); o.isMesh && (o.material = Array.isArray(o.material) ? o.material.map(m => new THREE.MeshStandardMaterial({ name: m.name })) : new THREE.MeshStandardMaterial({ name: o.material.name })); });
const ex = new GLTFExporter();
const glb = await new Promise((res, rej) => ex.parse(top, res, rej, { binary: true, animations: clips, onlyVisible: false }));
fs.writeFileSync(outFile, Buffer.from(glb));
top.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(top);
console.log('RESULT', path.basename(outFile), zUp ? 'Z-up' : 'Y-up', 'restmin', rest.min.toArray().map(v=>v.toFixed(0)).join(','), 'restmax', rest.max.toArray().map(v=>v.toFixed(0)).join(','), (glb.byteLength / 1024).toFixed(0) + 'KB', 'meshes', meshes.join(' | '), 'clips', clips.map(c => c.name + ':' + c.duration.toFixed(2)).join(','), 'h', (box.max.y - box.min.y).toFixed(2));
