"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/* =====================================================================
   L'objet de l'écran de connexion : une goutte de verre traversée de
   lumière bleue, qui respire lentement et se tourne vers le curseur.
   Un anneau de verre l'entoure, et sur cet anneau tourne un point bleu —
   le point du logo « MJ. ».

   Tout est calculé par shader : aucune texture, aucune image à charger.
   ===================================================================== */

const BLUE = new THREE.Color("#0071E3");

// Bruit de simplex 3D (Ian McEwan, Ashima Arts — domaine public / MIT).
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const blobVertex = /* glsl */ `
uniform float uTime;
uniform float uAmp;
varying vec3 vNormal;
varying vec3 vView;
varying float vNoise;
${NOISE}

float field(vec3 n){
  // Deux ondes lentes et larges : une goutte qui respire, pas une gelée.
  return snoise(n * 0.8 + vec3(0.0, uTime * 0.14, 0.0)) * 0.85
       + snoise(n * 1.5 - vec3(uTime * 0.09)) * 0.15;
}
vec3 displaced(vec3 n){ return n * (1.0 + field(n) * uAmp); }

void main(){
  vec3 n = normalize(position);
  // Normale recalculée sur la surface déformée, par différences finies.
  vec3 t = normalize(cross(n, abs(n.y) < 0.99 ? vec3(0.0,1.0,0.0) : vec3(1.0,0.0,0.0)));
  vec3 b = cross(n, t);
  float e = 0.012;
  vec3 p0 = displaced(n);
  vec3 p1 = displaced(normalize(n + t * e));
  vec3 p2 = displaced(normalize(n + b * e));
  vec3 dn = normalize(cross(p1 - p0, p2 - p0));
  vNoise = field(n);
  vec4 mv = modelViewMatrix * vec4(p0, 1.0);
  vNormal = normalize(normalMatrix * dn);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const blobFragment = /* glsl */ `
uniform vec3 uBlue;
uniform vec3 uLight;
uniform float uOpacity;
varying vec3 vNormal;
varying vec3 vView;
varying float vNoise;

void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vView);
  float facing = max(dot(N, V), 0.0);
  float fres = pow(1.0 - facing, 2.4);

  // Corps du verre : presque blanc en face, teinté vers le bas, comme un
  // verre épais posé dans une pièce claire.
  vec3 glass = mix(vec3(0.985, 0.99, 1.0), vec3(0.82, 0.9, 1.0), clamp(0.5 - N.y * 0.6, 0.0, 1.0));
  // Lumière bleue prise dans la matière, qui ondule avec le bruit.
  float core = smoothstep(0.15, 1.0, facing) * (0.55 + 0.45 * vNoise);
  vec3 col = mix(glass, vec3(0.5, 0.74, 1.0), core * 0.22);
  // Bords : le bleu de la marque, plus dense en rasant.
  col = mix(col, uBlue, smoothstep(0.05, 0.9, fres) * 0.95);
  col += vec3(0.72, 0.86, 1.0) * pow(fres, 7.0) * 0.7;

  // Reflets : une tache nette qui suit le curseur, et un halo large.
  vec3 L = normalize(uLight);
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0);
  float spec = pow(nh, 110.0) * 1.1 + pow(nh, 14.0) * 0.12;
  col += vec3(spec);

  float alpha = clamp(0.5 + fres * 0.5 + spec, 0.0, 1.0) * uOpacity;
  gl_FragColor = vec4(col, alpha);
}`;

const ringFragment = /* glsl */ `
uniform vec3 uBlue;
uniform float uOpacity;
varying vec3 vNormal;
varying vec3 vView;
void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vView);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 1.5);
  vec3 col = mix(vec3(0.93, 0.96, 1.0), uBlue, 0.35 + fres * 0.5);
  gl_FragColor = vec4(col, (0.35 + fres * 0.5) * uOpacity);
}`;

const simpleVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vView;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const dotFragment = /* glsl */ `
uniform vec3 uBlue;
uniform vec3 uLight;
uniform float uOpacity;
varying vec3 vNormal;
varying vec3 vView;
void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vView);
  vec3 L = normalize(uLight);
  float diff = max(dot(N, L), 0.0);
  float spec = pow(max(dot(N, normalize(L + V)), 0.0), 60.0);
  vec3 col = uBlue * (0.55 + 0.6 * diff) + vec3(spec * 0.8);
  gl_FragColor = vec4(col, uOpacity);
}`;

type Pointer = { x: number; y: number };

const uniformsOf = (mesh: THREE.Mesh | null) =>
  (mesh?.material as THREE.ShaderMaterial | undefined)?.uniforms;

const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

function Objects({ pointer, still, detail }: { pointer: React.RefObject<Pointer>; still: boolean; detail: number }) {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  const dot = useRef<THREE.Mesh>(null);
  const blob = useRef<THREE.Mesh>(null);
  const ringMesh = useRef<THREE.Mesh>(null);
  const smoothed = useRef<Pointer>({ x: 0, y: 0 });
  const start = useRef<number | null>(null);

  const light = useMemo(() => new THREE.Vector3(0.6, 0.9, 1.2), []);

  const blobMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: blobVertex,
        fragmentShader: blobFragment,
        transparent: true,
        // La goutte écrit sa profondeur : la moitié de l'anneau qui passe
        // derrière elle disparaît, ce qui donne la sensation de volume.
        depthWrite: true,
        uniforms: {
          uTime: { value: 0 },
          uAmp: { value: 0.1 },
          uBlue: { value: BLUE },
          uLight: { value: light },
          uOpacity: { value: still ? 1 : 0 },
        },
      }),
    [light, still],
  );
  const ringMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: simpleVertex,
        fragmentShader: ringFragment,
        transparent: true,
        depthWrite: false,
        uniforms: { uBlue: { value: BLUE }, uOpacity: { value: still ? 1 : 0 } },
      }),
    [still],
  );
  const dotMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: simpleVertex,
        fragmentShader: dotFragment,
        transparent: true,
        uniforms: { uBlue: { value: BLUE }, uLight: { value: light }, uOpacity: { value: still ? 1 : 0 } },
      }),
    [light, still],
  );

  useEffect(
    () => () => {
      blobMat.dispose();
      ringMat.dispose();
      dotMat.dispose();
    },
    [blobMat, ringMat, dotMat],
  );

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (start.current === null) start.current = t;
    const intro = still ? 1 : easeOutExpo(Math.min((t - start.current) / 1.3, 1));

    // Le curseur est suivi avec retard : un mouvement amorti, jamais sec.
    const k = 1 - Math.pow(0.0015, delta);
    smoothed.current.x += (pointer.current.x - smoothed.current.x) * k;
    smoothed.current.y += (pointer.current.y - smoothed.current.y) * k;
    const { x, y } = smoothed.current;

    // Les uniformes se modifient par les maillages (refs), jamais
    // directement sur les objets mémorisés pendant le rendu.
    const blobU = uniformsOf(blob.current);
    if (blobU) {
      blobU.uTime.value = still ? 2.0 : t;
      blobU.uOpacity.value = intro;
      // Le vecteur lumière est partagé avec le point bleu.
      (blobU.uLight.value as THREE.Vector3).set(0.55 + x * 1.6, 0.85 + y * 1.4, 1.2);
    }
    const ringU = uniformsOf(ringMesh.current);
    if (ringU) ringU.uOpacity.value = intro;
    const dotU = uniformsOf(dot.current);
    if (dotU) dotU.uOpacity.value = intro;

    if (group.current) {
      const s = 0.82 + 0.18 * intro;
      group.current.scale.setScalar(s);
      group.current.rotation.x = -y * 0.35;
      group.current.rotation.y = x * 0.5 + (still ? 0 : t * 0.05);
      group.current.position.y = still ? 0 : Math.sin(t * 0.6) * 0.04;
    }
    if (ring.current) {
      ring.current.rotation.z = still ? 0.4 : 0.4 + t * 0.08;
    }
    if (dot.current) {
      const a = still ? 2.2 : 2.2 + t * 0.42;
      dot.current.position.set(Math.cos(a) * 1.62, Math.sin(a) * 1.62, 0);
    }
  });

  return (
    <group ref={group}>
      <mesh ref={blob} material={blobMat}>
        <icosahedronGeometry args={[1, detail]} />
      </mesh>
      <group rotation={[1.18, 0.22, 0]}>
        <group ref={ring}>
          <mesh ref={ringMesh} material={ringMat}>
            <torusGeometry args={[1.62, 0.012, 16, 220]} />
          </mesh>
          <mesh ref={dot} material={dotMat}>
            <sphereGeometry args={[0.085, 32, 32]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function GlassScene({ still = false, compact = false }: { still?: boolean; compact?: boolean }) {
  const pointer = useRef<Pointer>({ x: 0, y: 0 });
  const canvas = useRef<HTMLCanvasElement>(null);
  // Hors de l'écran (formulaire défilé sur téléphone, onglet en fond),
  // la scène ne calcule plus rien ; elle reprend dès qu'elle revient.
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShown(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (still) return;
    // On suit le curseur sur TOUTE la page, pas seulement sur le panneau :
    // l'objet réagit aussi quand on remplit le formulaire à gauche.
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [still]);

  return (
    <Canvas
      className="!absolute inset-0"
      ref={canvas}
      frameloop={still ? "demand" : shown ? "always" : "never"}
      dpr={compact ? [1, 1.5] : [1, 2]}
      camera={{ position: [0, 0, compact ? 4.4 : 6.6], fov: 35 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
    >
      <Objects pointer={pointer} still={still} detail={compact ? 28 : 56} />
    </Canvas>
  );
}
