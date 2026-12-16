import * as THREE from "three";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import data from "./poppins-capitales.json";

/* =====================================================================
   Le prénom d'un nouveau membre, en lettres 3D posées sur un sol noir.
   Le point bleu du logo « MJ. » arrive en rebondissant, relève chaque
   lettre et devient le point final. « Bonjour » le relance sur les têtes
   des lettres.

   Tout le mouvement se déduit du temps écoulé : rien ne s'accumule, donc
   rien ne dérive. La boucle s'arrête dès que la scène est au repos ou
   hors de l'écran. Chargé à la demande (voir PrenomPoint.tsx).

   Fluidité : la préparation (une lettre 3D, puis les matières) est
   découpée en petites étapes qui rendent la main au navigateur entre
   chacune, pour que le défilement et les touches restent instantanés.
   Chaque lettre n'est calculée qu'une fois, puis réutilisée.
   ===================================================================== */
const R = 0.15, D = 0.2, GAP = 0.035;
type Glyph = { ha: number; o: string };
const glyphs: Record<string, Glyph> = data.glyphs;
/** Le dessin d'une lettre ; à défaut, la même sans son accent (Š → S). */
const known = (ch: string) => (glyphs[ch] ? ch : ch.normalize("NFD").charAt(0));

type L = { pivot: THREE.Group; x: number; h: number; hit: number };
type G = { geo: THREE.BufferGeometry; w: number; h: number };

/** Rend la main au navigateur (défilement, touches) avant de continuer. */
const pause = () => {
  const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return s?.yield ? s.yield() : new Promise<void>((r) => setTimeout(r, 0));
};

export type Stage = ReturnType<typeof createStage>;

export function createStage(canvas: HTMLCanvasElement) {
  const font = new Font({
    ...data,
    familyName: "Poppins",
    boundingBox: { yMin: -200, yMax: 900 },
    underlineThickness: 50,
  } as unknown as ConstructorParameters<typeof Font>[0]);
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true });
  // Téléphone : 1,5 pixel par point suffit à des lettres nettes sur fond
  // sombre, et coûte presque deux fois moins qu'un rendu en 2×.
  gl.setPixelRatio(Math.min(devicePixelRatio, matchMedia("(pointer: coarse)").matches ? 1.5 : 2));
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.VSMShadowMap;
  // L'ombre n'est recalculée que si les lettres ou le point bougent ;
  // quand seule la caméra suit le curseur, l'ombre d'avant reste juste.
  gl.shadowMap.autoUpdate = false;
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#131316");
  scene.fog = new THREE.Fog("#131316", 6, 14);
  const pm = new THREE.PMREMGenerator(gl);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.3;
  const cam = new THREE.PerspectiveCamera(24, 2, 0.1, 100);
  const sun = new THREE.DirectionalLight("#ffffff", 2.1);
  sun.castShadow = true;
  // Téléphone : ombre calculée sur une carte deux fois moins fine, avec un
  // flou deux fois plus court en pixels — la même douceur à l'écran, pour
  // environ huit fois moins de travail à chaque image.
  const light = matchMedia("(pointer: coarse)").matches;
  sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
  sun.shadow.radius = light ? 3.5 : 7;
  sun.shadow.blurSamples = light ? 10 : 20;
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: "#232327", roughness: 0.62, metalness: 0.1, envMapIntensity: 0.25 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const ink = new THREE.MeshPhysicalMaterial({ color: "#f4f4f6", roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const blue = new THREE.MeshPhysicalMaterial({ color: "#0071e3", emissive: "#0071e3", emissiveIntensity: 0.55, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), blue);
  ball.castShadow = true;
  // Le point éclaire les lettres et le sol sur son passage.
  const glow = new THREE.PointLight("#1f86ff", 2.2, 3.2, 1.7);
  scene.add(ball, glow);
  const word = new THREE.Group();
  scene.add(word);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let letters: L[] = [],
    width = 1, top = 0.7, endX = 0, t0 = -1e9, mode: "in" | "hello" = "in", dur = 0, raf = 0, hop = 0.2, visible = false, pending = false, shade = true;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };

  // Une lettre 3D, calculée une seule fois puis réutilisée.
  const cache = new Map<string, G>();
  function glyph(ch: string): G {
    const hit = cache.get(ch);
    if (hit) return hit;
    const shapes = font.generateShapes(ch, 1);
    let geo: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shapes, { depth: D - 0.08, curveSegments: 14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.036, bevelOffset: -0.03, bevelSegments: 8 });
    geo.deleteAttribute("uv");
    geo = toCreasedNormals(mergeVertices(geo, 1e-4), 0.7);
    geo.computeBoundingBox();
    // Ç : la cédille passe sous la ligne ; la lettre est tassée pour tenir debout à hauteur des autres.
    if (geo.boundingBox!.min.y < -0.06) geo.scale(1, 0.74 / (geo.boundingBox!.max.y - geo.boundingBox!.min.y), 1).computeBoundingBox();
    const b = geo.boundingBox!, w = b.max.x - b.min.x, cx = (b.max.x + b.min.x) / 2;
    const sits = b.min.y < 0.2; // lettres posées au sol ; tiret et apostrophe restent en l'air
    geo.translate(-cx, sits ? -b.min.y : 0, -D / 2 + 0.04);
    const g = { geo, w, h: b.max.y - (sits ? b.min.y : 0) };
    cache.set(ch, g);
    return g;
  }

  let token = 0, ready = false, dead = false, prep: Promise<void> | null = null;
  /** Écrit un prénom. Vrai une fois affiché ; faux si un autre prénom est
      arrivé entre-temps (ou la scène a été fermée). */
  async function show(name: string): Promise<boolean> {
    const my = ++token;
    const chars = [...name.normalize("NFC").toUpperCase()];
    for (const raw of chars) {
      const ch = known(raw);
      if (!glyphs[ch] || cache.has(ch)) continue;
      glyph(ch);
      await pause();
      if (my !== token || dead) return false;
    }
    word.clear();
    letters = [];
    let x = 0;
    for (const raw of chars) {
      const ch = known(raw);
      if (!glyphs[ch]) {
        if (/\s/.test(raw)) x += 0.22;
        continue;
      }
      const { geo, w, h } = glyph(ch);
      const m = new THREE.Mesh(geo, ink);
      m.castShadow = m.receiveShadow = true;
      const pivot = new THREE.Group();
      pivot.add(m);
      pivot.position.x = x + w / 2;
      word.add(pivot);
      letters.push({ pivot, x: x + w / 2, h, hit: 0 });
      x += w + GAP;
    }
    endX = x + R + 0.015;
    width = endX + R;
    shade = true;
    top = Math.max(0.7, ...letters.map((l) => l.h));
    for (const l of letters) { l.x -= width / 2; l.pivot.position.x = l.x; }
    endX -= width / 2;
    hop = Math.min(0.24, 1.7 / letters.length);
    letters.forEach((l, i) => (l.hit = 0.42 + i * hop));
    // Matières et ombres préparées sans bloquer la page (une seule fois).
    // Le premier rendu les préparera si le navigateur ne sait pas le faire.
    prep ??= gl.compileAsync(scene, cam).catch(() => {}).then(() => {
      ready = true;
    });
    await prep;
    if (my !== token || dead) return false;
    play("in");
    if (!raf) draw();
    return true;
  }
  function play(m: typeof mode) {
    mode = m;
    // Hors de l'écran, l'entrée attend que le membre arrive dessus.
    pending = !visible && !still;
    t0 = still ? -1e9 : performance.now();
    dur = 0.42 + letters.length * hop + 2.2;
    wake();
  }
  // Rebonds : liste de points d'appui (instant, x, hauteur) reliés par des paraboles.
  function ballAt(t: number): [number, number, number, number] {
    const n = letters.length;
    const pts: number[][] = mode === "in" ? [[0, -width / 2 - 2.2, 1.5, 0.4]] : [[0, endX, 0, 0]];
    letters.forEach((l) => pts.push([l.hit, l.x, mode === "in" ? 0.02 : l.h, mode === "in" ? 0.3 : 0]));
    let T = 0.42 + n * hop + 0.1;
    pts.push([T, endX, 0, 0]);
    for (const d of [0.3, 0.2, 0.12]) pts.push([(T += d), endX, 0, 0]);
    if (t >= T) return [endX, R, 0, 1];
    let i = 0;
    while (i < pts.length - 2 && t >= pts[i + 1][0]) i++;
    const a = pts[i], b = pts[i + 1], s = b[0] - a[0], k = (t - a[0]) / s;
    const arc = 0.5 * 14 * s * s * k * (1 - k) * (i === 0 && mode === "in" ? 0.6 : 1) + (mode === "hello" && i === 0 ? 1.4 * k * (1 - k) : 0);
    const near = Math.min(k, 1 - k) * s;
    const sq = 1 - 0.28 * Math.max(0, 1 - near / 0.03) * (i === 0 && k < 0.5 ? 0 : 1);
    return [a[1] + (b[1] - a[1]) * k, R * sq + a[2] + (b[2] - a[2]) * k + arc, a[3] + (b[3] - a[3]) * k, sq];
  }
  function draw() {
    const t = (performance.now() - t0) / 1000;
    for (const l of letters) {
      const u = t - l.hit, p = l.pivot;
      p.scale.set(1, 1, 1);
      p.rotation.set(0, 0, 0);
      p.position.y = 0;
      if (mode === "in") {
        if (u < 0) {
          p.rotation.x = -Math.PI / 2;
          p.position.y = D / 2 + 0.03;
        } else {
          const e = Math.exp(-5.2 * u);
          p.rotation.x = -(Math.PI / 2) * e * Math.cos(10.5 * u);
          p.rotation.z = 0.12 * e * Math.sin(13 * u);
          p.position.y = Math.max(0, 2.1 * u - 7 * u * u) + (D / 2) * Math.abs(Math.sin(p.rotation.x));
        }
      } else if (u > 0) {
        const q = 0.24 * Math.exp(-6 * u) * Math.cos(19 * u);
        p.scale.set(1 + q * 0.45, 1 - q, 1 + q * 0.45);
      }
    }
    const [bx, by, bz, sq] = ballAt(t);
    ball.position.set(bx, by, bz);
    glow.position.set(bx, by + 0.02, bz + 0.12);
    ball.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    look.x += (look.tx - look.x) * 0.09;
    look.y += (look.ty - look.y) * 0.09;
    const half = Math.tan((cam.fov * Math.PI) / 360);
    const dist = Math.max(width / (2 * half * cam.aspect * 0.8), top / (2 * half * 0.6));
    const az = -0.2 + look.x * 0.3, el = 0.2 - look.y * 0.1;
    cam.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist + top * 0.42, Math.cos(az) * Math.cos(el) * dist);
    cam.lookAt(0, top * 0.46, 0);
    // Le noir du fond recule avec la caméra : un prénom long reste éclairé.
    (scene.fog as THREE.Fog).near = dist + 0.8;
    (scene.fog as THREE.Fog).far = dist + 9;
    sun.position.set(-width * 0.35 - 1.5, 4.5, 3.6);
    const c = sun.shadow.camera, r = width / 2 + 1.6;
    c.left = -r; c.right = r; c.top = 2.6; c.bottom = -2.6; c.far = 20; c.updateProjectionMatrix();
    if (t < dur + 0.1 || shade) gl.shadowMap.needsUpdate = true;
    shade = false;
    gl.render(scene, cam);
    return t < dur || Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) > 0.002;
  }
  const loop = () => {
    raf = draw() && visible ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => {
    if (!raf && visible && ready) raf = requestAnimationFrame(loop);
  };
  const io = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) return;
      if (pending) play(mode);
      else wake();
    },
    { threshold: 0.35 },
  );
  io.observe(canvas);
  const ro = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w) return;
    gl.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    if (pending) t0 = performance.now();
    shade = true;
    // Pas d'image avant la préparation des matières en arrière-plan : un
    // rendu trop tôt les préparerait d'un bloc et figerait la page.
    if (letters.length && ready) draw();
  });
  ro.observe(canvas);
  return {
    show,
    hello: () => play("hello"),
    /** Position du curseur, de -0.5 à 0.5 : la caméra se décale un peu. */
    point(x: number, y: number) {
      if (still) return;
      look.tx = x;
      look.ty = y;
      wake();
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      for (const g of cache.values()) g.geo.dispose();
      for (const o of [floor, ball]) o.geometry.dispose();
      for (const m of [ink, blue, floor.material]) m.dispose();
      scene.environment?.dispose();
      pm.dispose();
      gl.dispose();
    },
  };
}
