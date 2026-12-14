/** The live background: aurora shader, light ribbons and a particle DNA helix with one mutated pair. */
import * as THREE from 'three';

const NOISE = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }`;

function aurora(uniforms: Record<string, THREE.IUniform>) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `${NOISE}
        uniform float uTime, uScroll, uFlash; uniform vec3 uFlashColor; varying vec2 vUv;
        void main(){
          float t = uTime * .05;
          float a = noise(vUv*2.2 + vec2(t, uScroll*2.)); float b = noise(vUv*3.1 - vec2(uScroll, t*1.3));
          vec3 col = vec3(.027,.035,.047);
          col += vec3(.04,.22,.14) * smoothstep(.45,.95,a) * (1.-vUv.x*.6);
          col += vec3(.07,.11,.30) * smoothstep(.5,.95,b) * vUv.y;
          col += vec3(.22,.04,.13) * smoothstep(.55,1.,noise(vUv*2.6+t)) * (1.-vUv.y);
          col += uFlashColor * uFlash * (.35 - .25*distance(vUv, vec2(.5)));
          gl_FragColor = vec4(col, 1.);
        }`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

function helix(uniforms: Record<string, THREE.IUniform>) {
  const pos: number[] = [];
  const color: number[] = [];
  const size: number[] = [];
  const acid = new THREE.Color('#b6ff3c');
  const cyan = new THREE.Color('#4fd8ff');
  const red = new THREE.Color('#ff526e');
  const add = (x: number, y: number, z: number, c: THREE.Color, s: number) => {
    pos.push(x, y, z);
    color.push(c.r, c.g, c.b);
    size.push(s);
  };
  const jitter = () => (Math.random() - 0.5) * 0.14;
  const at = (y: number, strand: number) => {
    const a = y * 1.05 + strand * Math.PI;
    return [Math.cos(a) * 1.35, y, Math.sin(a) * 1.35];
  };
  for (let strand = 0; strand < 2; strand++) {
    for (let i = 0; i < 2200; i++) {
      const y = (i / 2200) * 13 - 6.5;
      const [x, , z] = at(y, strand);
      add(x + jitter(), y + jitter(), z + jitter(), strand ? cyan : acid, 0.5 + Math.random());
    }
  }
  for (let r = 0; r < 34; r++) {
    const y = (r / 33) * 12.6 - 6.3;
    const a = at(y, 0);
    const b = at(y, 1);
    const mutated = r === 17;
    for (let i = 0; i <= 26; i++) {
      const k = i / 26;
      add(a[0] + (b[0] - a[0]) * k, y, a[2] + (b[2] - a[2]) * k, mutated ? red : acid, mutated ? 2.2 : 0.45);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  return new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 color; attribute float size; uniform float uTime, uScale; uniform vec2 uMouse; varying vec3 vColor;
        void main(){
          vec3 p = position;
          p.x += sin(uTime*1.3 + position.y*3.) * .03;
          vec4 mv = modelViewMatrix * vec4(p,1.);
          vec4 clip = projectionMatrix * mv;
          vec2 away = clip.xy/clip.w - uMouse;               // particles step away from the cursor
          clip.xy += normalize(away + .0001) * smoothstep(.28, 0., length(away)) * .09 * clip.w;
          gl_Position = clip;
          gl_PointSize = size * uScale / -mv.z;
          vColor = color;
        }`,
      fragmentShader: `
        uniform float uDim; varying vec3 vColor;
        void main(){
          float d = length(gl_PointCoord - .5);
          gl_FragColor = vec4(vColor, smoothstep(.5, .05, d) * uDim);
        }`,
    }),
  );
}

function ribbon(uniforms: Record<string, THREE.IUniform>, color: string, y: number, z: number, phase: number) {
  const points = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(i * 3.2 - 12.8, y + Math.sin(i + phase) * 1.4, z));
  return new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 180, 0.018, 6),
    new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uColor: { value: new THREE.Color(color) }, uPhase: { value: phase } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime, uPhase; varying vec2 vUv;
        void main(){ vUv=uv; vec3 p=position; p.y += sin(uTime*.6 + p.x*.45 + uPhase)*.6;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.); }`,
      fragmentShader: `
        uniform float uTime, uDim, uPhase; uniform vec3 uColor; varying vec2 vUv;
        void main(){ float pulse = pow(fract(vUv.x*1.5 - uTime*.12 + uPhase), 6.);
          gl_FragColor = vec4(uColor, (.12 + pulse*.8) * sin(vUv.x*3.14159) * uDim); }`,
    }),
  );
}

export function startScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.z = 12;

  const uniforms = {
    uTime: { value: 0 },
    uScroll: { value: 0 },
    uDim: { value: 1 },
    uScale: { value: 60 },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color() },
    uMouse: { value: new THREE.Vector2(9, 9) },
  };
  const dna = helix(uniforms);
  dna.rotation.z = -0.22;
  scene.add(aurora(uniforms), dna, ribbon(uniforms, '#b6ff3c', -3, -3, 0), ribbon(uniforms, '#4fd8ff', 2.6, -5, 2), ribbon(uniforms, '#ff526e', 0, -7, 4));

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    uniforms.uScale.value = innerHeight * renderer.getPixelRatio() * 0.045;
  };
  const move = (e: PointerEvent) => uniforms.uMouse.value.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  const flash = (e: Event) => {
    uniforms.uFlash.value = 1;
    uniforms.uFlashColor.value.set((e as CustomEvent).detail ? '#b6ff3c' : '#ff2d55');
  };
  addEventListener('resize', resize);
  addEventListener('pointermove', move);
  addEventListener('mv:flash', flash);
  resize();

  let frame = 0;
  let scroll = 0;
  let dim = 1;
  const draw = (ms: number) => {
    // the helix is bright on the story page and stays out of the way while solving
    const story = document.querySelector<HTMLElement>('.story');
    const telling = Boolean(story?.offsetParent);
    const target = telling ? Math.min(1, scrollY / Math.max(1, story!.offsetHeight)) : 0;
    scroll += (target - scroll) * 0.08;
    const wide = innerWidth > 900;
    dim += ((telling && scroll < 0.93 ? (wide ? 1 : 0.22) : 0.16) - dim) * 0.06;
    uniforms.uTime.value = still ? 0 : ms / 1000;
    uniforms.uScroll.value = scroll;
    uniforms.uDim.value = dim;
    uniforms.uFlash.value *= 0.93;
    dna.rotation.y = (still ? 0 : ms / 3600) + scroll * 7;
    dna.position.x = wide ? Math.cos(scroll * Math.PI * 4) * 3.9 : 0;
    camera.position.z = 12 - Math.sin(scroll * Math.PI) * 2;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    removeEventListener('resize', resize);
    removeEventListener('pointermove', move);
    removeEventListener('mv:flash', flash);
    renderer.dispose();
  };
}
