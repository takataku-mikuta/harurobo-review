// アームの3Dビューア。three.js（vendor/three）だけを使う。
// URL の後ろで初めの表示を決められる：?pose=start|floor_1L|tilt_m45|dice&focus=all|base|side|updown|tilt|roll|hand&sub=claw|frame|rod
// GLB と groups.json は tools/arm3d_build.sh で作り直す（説明書 AGENTS.md の「3Dビューア」）。
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/GLTFLoader.js';
import { OrbitControls } from '../../vendor/three/OrbitControls.js';

const POSES = [
  { key: 'start', label: '始め' },
  { key: 'floor_1L', label: '床のボトル' },
  { key: 'tilt_m45', label: '45度傾け' },
  { key: 'dice', label: 'サイコロ' },
];
// 色は図「arm_out61k_groups.png」とそろえる。色だけで分けないよう、ボタンに必ず文字がある
const COLOR = {
  base: 0x55585e, side: 0x2a5db0, updown: 0xe0a030, tilt: 0x2e8b57,
  roll: 0xc8507a, hand: 0x8ec3ea, ref: 0xd8d8d8, none: 0xaaaaaa,
};
const SUBCOLOR = { claw: 0x8ec3ea, frame: 0x4f6d8a, rod: 0xc9ccd1 };

const JP = {
  claw: '爪', plate: '板', bar: '横棒', rack: 'ラック', slide: '受け', block: 'ブロック', frame: '枠', top: '天板',
  side: '側', collar: 'カラー', servo: 'サーボ', rod: '棒', holder: 'ホルダー', roll: 'ロール', cheek: '頬板',
  hub: 'ハブ', bearing: '軸受', bolt: 'ボルト', nut: 'ナット', gear: '歯車', pinion: 'ピニオン', motor: 'モーター',
  encoder: 'エンコーダー', guide: '案内', rail: 'レール', tube: '管', tilt: '傾き', shaft: '軸', spacer: 'スペーサー',
  washer: '座金', print: '印刷', alu: 'アルミ', mount: '台', sway: '振れ止め', switch: 'スイッチ', cover: 'カバー',
  main: '主', end: '端', seat: '座', rear: '後ろ', front: '前', horn: 'ホーン', disc: '円板', roller: 'ころ',
  carriage: '台車', pipe: 'パイプ', arm: '腕', hand: 'ハンド', setscrew: '止めねじ', pin: 'ピン', dowel: '位置決め',
  stop: '止め', pad: 'パッド', tray: '受け皿', rubber: 'ゴム', tape: 'テープ', gearhead: '減速機', riser: '持ち上げ',
  rivnut: 'リベットナット', standoff: '支柱', ledge: '棚', ring: '輪', adapter: 'アダプター', shim: '薄板',
  bottle: 'ボトル', dice: 'サイコロ', ref: '参照', v: '上下', h: '前後', low: '下', up: '上',
};
const jpName = n => n.split('_').map(w => JP[w] || JP[w.replace(/\d+$/, '')] || null).filter(Boolean).join('・');

// 材料ごとの色。先輩の機体の慣習（アルミ板・角パイプは明るい灰、モーターは黒、印刷ははっきりした色）と
// 本人の指定（11/14：印刷はオレンジ・モーターは黒・ベアリングに目印）に合わせる。上から順に最初に当たったもの。
const MATERIAL = [
  { re: /^ref_/, label: '参照（ボトル・サイコロ）', color: null },
  { re: /servo_rod|^rod_/, label: 'ステンレスの棒', color: 0xb9bdc3, metal: 0.7 },
  { re: /print_|_PLA|servo_plate|^collar_print/, label: '3Dプリント', color: 0xe8731a },
  { re: /motor|servo|encoder|gearhead/, label: 'モーター・サーボ', color: 0x1c1c1e },
  { re: /bearing/, label: 'ベアリング（目印）', color: 0xe6c21a },
  { re: /^guide_/, label: '案内レール・ブロック', color: 0x80868e, metal: 0.6 },
  { re: /^rack_/, label: '樹脂ラック', color: 0xecebe4 },
  { re: /gear_G4|_alu|^plate_|^tube_|cheek_P/, label: 'アルミ板・角パイプ', color: 0xc9cbce, metal: 0.35 },
  { re: /^gear_/, label: '鋼の歯車', color: 0x8d9198, metal: 0.6 },
  { re: /shaft|^pin_/, label: 'ステンレスの軸・ピン', color: 0xb9bdc3, metal: 0.7 },
  { re: /rubber|tape|switch/, label: 'ゴム・テープ・スイッチ', color: 0x2a2a2a },
  { re: /^(bolt|nut|collar|washer|standoff|rivnut|spacer|ring)_/, label: 'ねじ・ナット・カラー', color: 0x4a4b50, metal: 0.5 },
];
const matInfo = n => MATERIAL.find(m => m.re.test(n || '')) || null;

const q = new URLSearchParams(location.search);
const state = {
  pose: POSES.some(p => p.key === q.get('pose')) ? q.get('pose') : 'start',
  focus: q.get('focus') || 'all',
  sub: q.get('sub') || 'all',
  ghost: q.get('ghost') !== '0',
  groupColor: q.get('color') === 'group',
};

const $ = id => document.getElementById(id);
const stage = $('stage');
const msg = t => { $('msg').textContent = t; $('msg').hidden = !t; };

let G; // groups.json
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 1, 100000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0x666670, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
camera.add(sun); sun.position.set(1, 2, 3);
scene.add(camera);

function setBg() {
  const bg = getComputedStyle(document.body).getPropertyValue('--bg').trim() || '#f6f6f4';
  scene.background = new THREE.Color(bg);
}
setBg();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { setBg(); });

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(h, 1);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);

const mats = {};
const mat = (hex, metal = 0.1) => (mats[hex + '/' + metal] ||= new THREE.MeshStandardMaterial({ color: hex, roughness: metal > 0.3 ? 0.45 : 0.6, metalness: metal }));
const ghostMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa0, transparent: true, opacity: 0.12, depthWrite: false });
const pickMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd200, emissiveIntensity: 0.6 });

const cache = {};
let model = null;
let picked = null;
let firstFit = true;

function partName(o) {
  for (let x = o; x; x = x.parent) if (G.part[x.name]) return x.name;
  return null;
}

function load(pose) {
  if (cache[pose]) return Promise.resolve(cache[pose]);
  msg('読み込み中…');
  return new Promise((res, rej) => {
    new GLTFLoader().load(`arm_${pose}.glb`, gltf => {
      const root = gltf.scene;
      root.traverse(o => {
        if (o.isMesh) {
          o.userData.part = partName(o);
          o.userData.group = G.part[o.userData.part] || 'none';
          o.userData.sub = G.hand[o.userData.part] || null;
          o.userData.orig = o.material;
          o.userData.mat = matInfo(o.userData.part || o.name);
        }
      });
      cache[pose] = root;
      res(root);
    }, ev => {
      if (ev.total) msg(`読み込み中… ${(ev.loaded / 1e6).toFixed(1)} / ${(ev.total / 1e6).toFixed(1)} MB`);
      else msg(`読み込み中… ${(ev.loaded / 1e6).toFixed(1)} MB`);
    }, err => { msg('読み込めませんでした。ページを開き直してください。'); rej(err); });
  });
}

function inFocus(m) {
  if (state.focus === 'all') return true;
  if (m.userData.group !== state.focus) return false;
  if (state.focus === 'hand' && state.sub !== 'all') return m.userData.sub === state.sub;
  return true;
}

function paint() {
  if (!model) return;
  model.traverse(o => {
    if (!o.isMesh) return;
    const f = inFocus(o);
    o.visible = f || state.ghost;
    if (o === picked) o.material = pickMat;
    else if (!f) o.material = ghostMat;
    else if (!state.groupColor) {
      const m = o.userData.mat;
      o.material = m && m.color != null ? mat(m.color, m.metal || 0.1) : o.userData.orig;
    } else if (state.focus === 'hand' && o.userData.sub) o.material = mat(SUBCOLOR[o.userData.sub]);
    else o.material = mat(COLOR[o.userData.group]);
    o.renderOrder = f ? 0 : 1;
  });
}

function fit() {
  if (!model) return;
  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  model.traverse(o => { if (o.isMesh && inFocus(o)) box.expandByObject(o); });
  if (box.isEmpty()) box.setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  const r = box.getSize(new THREE.Vector3()).length() / 2;
  const vf = THREE.MathUtils.degToRad(camera.fov / 2);
  const hf = Math.atan(Math.tan(vf) * camera.aspect); // 縦長の画面では横で決まる
  const d = r / Math.sin(Math.min(vf, hf)) * 0.8;
  const dir = firstFit ? new THREE.Vector3(1, 0.7, 1.2).normalize()
    : camera.position.clone().sub(controls.target).normalize();
  firstFit = false;
  controls.target.copy(c);
  camera.position.copy(c.clone().add(dir.multiplyScalar(d)));
  camera.near = d / 100; camera.far = d * 100;
  camera.updateProjectionMatrix();
  controls.update();
}

async function show() {
  const root = await load(state.pose);
  if (model) scene.remove(model);
  model = root;
  scene.add(model);
  picked = null;
  paint();
  fit();
  msg('');
  syncUi();
}

// 押した部品の名前を出す（ドラッグとは分ける）
const ray = new THREE.Raycaster();
let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || !model) return;
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
  const hit = ray.intersectObject(model, true).find(h => h.object.visible && inFocus(h.object));
  picked = hit ? hit.object : null;
  paint();
  if (!picked) { $('info').firstChild.textContent = '部品を押すと、その名前がここに出ます。'; return; }
  const g = G.groups.find(x => x.key === picked.userData.group);
  const s = picked.userData.sub && G.hand_sub.find(x => x.key === picked.userData.sub);
  const raw = picked.userData.part || picked.name;
  const jp = jpName(raw);
  const mi = picked.userData.mat;
  $('info').firstChild.textContent = `${g ? g.label : '未分類'}${s ? '・' + s.label : ''}：${jp ? jp + '　' : ''}（${raw}）${mi ? '　材料：' + mi.label : ''}`;
});

// ボタン
function btn(parent, label, color, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  if (color != null) {
    const sw = document.createElement('span');
    sw.className = 'sw';
    sw.style.background = '#' + color.toString(16).padStart(6, '0');
    b.appendChild(sw);
  }
  b.appendChild(document.createTextNode(label));
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}
const ui = { poses: {}, groups: {}, subs: {} };
function buildUi() {
  for (const p of POSES) ui.poses[p.key] = btn($('poses'), p.label, null, () => { state.pose = p.key; show(); });
  ui.groups.all = btn($('groups'), '全体', null, () => { state.focus = 'all'; state.sub = 'all'; paint(); fit(); syncUi(); });
  for (const g of G.groups) {
    if (g.key === 'ref') continue;
    ui.groups[g.key] = btn($('groups'), g.label, COLOR[g.key], () => { state.focus = g.key; state.sub = 'all'; paint(); fit(); syncUi(); });
  }
  ui.subs.all = btn($('subs'), 'ハンド全部', null, () => { state.sub = 'all'; paint(); fit(); syncUi(); });
  for (const s of G.hand_sub) ui.subs[s.key] = btn($('subs'), s.label, SUBCOLOR[s.key], () => { state.sub = s.key; paint(); fit(); syncUi(); });
  $('gcolor').checked = state.groupColor;
  $('gcolor').addEventListener('change', e => { state.groupColor = e.target.checked; paint(); syncUi(); });
  $('ghost').checked = state.ghost;
  $('ghost').addEventListener('change', e => { state.ghost = e.target.checked; paint(); syncUi(); });
  $('fit').addEventListener('click', fit);
}
function syncUi() {
  for (const [k, b] of Object.entries(ui.poses)) b.setAttribute('aria-pressed', k === state.pose);
  for (const [k, b] of Object.entries(ui.groups)) b.setAttribute('aria-pressed', k === state.focus);
  for (const [k, b] of Object.entries(ui.subs)) b.setAttribute('aria-pressed', k === state.sub);
  $('subs').hidden = state.focus !== 'hand';
  document.body.classList.toggle('gcolor', state.groupColor);
  const u = new URLSearchParams({ pose: state.pose, focus: state.focus, sub: state.sub, ghost: state.ghost ? '1' : '0', color: state.groupColor ? 'group' : 'real' });
  history.replaceState(null, '', '?' + u);
  $('full').href = 'viewer.html?' + u;
  $('full').hidden = window.top === window;
}

renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

fetch('groups.json').then(r => r.json()).then(j => { G = j; buildUi(); resize(); return show(); })
  .catch(() => msg('部品の分け方を読み込めませんでした。'));
