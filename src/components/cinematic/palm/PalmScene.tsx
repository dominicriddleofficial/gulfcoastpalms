import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  type BufferGeometry,
  DoubleSide,
  type WebGLRenderer,
  type Texture,
  type WebGLRenderTarget,
} from 'three';
import { palmGeometry } from './palmGeometry';
import { bakeSunlight, sunProjection } from './sunlight';

type SceneProps = {
  progress: number;
  active: boolean;
  onReady: (canAnimate: boolean) => void;
  onError: () => void;
};

// Each pinna shares its frond's bending and adds its own flexible tip motion.
// Keep the shadow lookup on the rest pose to avoid shimmer in the breeze.
const vertexShader = /* glsl */ `
  ${sunProjection}
  uniform float breeze, trim;
  attribute vec4 motion;
  varying vec3 sunCoord, reflected, ambient, grain;
  varying float dropped;
  void main() {
    vec3 pos = position;
    float stem = motion.x;
    float tip = motion.y;
    float phase = motion.z;
    float cut = motion.w;
    sunCoord = sunlightAt(pos);
    dropped = 0.;
    grain = vec3(0.);
    vec3 n = normalize(normal);
    float ndl = dot(n, sun);
    if (phase < 0.) {
      grain = vec3(motion.xy, -phase);
      float occlusion = smoothstep(0.5, 2.0, -pos.y);
      vec3 radial = normalize(vec3(pos.x + 0.011 * pos.y * pos.y, 0., pos.z - 0.057 * sin(pos.y)));
      // Narrow cut edges lack smooth vertex normals. Use the underlying cylinder
      // for the broad response, then let the individual scales pick up the light.
      float lit = max(dot(radial, sun) * 0.72 + abs(ndl) * 0.28, 0.);
      float bounce = pow(max(dot(radial, normalize(vec3(-0.22,0.,-1.))),0.),2.);
      float wrap = pow(max(dot(radial, normalize(vec3(0.66,0.,0.45))),0.),3.);
      ambient = color * (vec3(0.15,0.17,0.22) + vec3(0.23, 0.26, 0.29) * wrap
        + vec3(1.22,0.96,0.69) * bounce) * (0.63 + occlusion * 0.5);
      reflected = color * vec3(1.76, 1.54, 1.39) * lit;
    } else {
      float gust = sin(breeze * 0.83 + phase * 1.6 - stem * 2.12)
        + 0.35 * sin(breeze * 1.7 + phase * 2.65 - stem * 1.3);
      float flutter = sin(breeze * 3.62 - stem * 16. + phase * 5.3);
      float wind = 0.53 + 0.47 * sin(breeze * 0.61);
      pos.x += stem * stem * (gust * 0.052 + 0.087 * wind);
      pos.y += gust * 0.049 * stem * stem + tip * tip * (0.034 * flutter + 0.04 * gust);
      pos.z += 0.036 * gust * stem * stem + 0.032 * tip * flutter;
      if (cut > 0.) {
        float fall = clamp((trim - cut) / 0.23, 0., 1.);
        vec2 axis = vec2(cos(phase), sin(phase));
        float radius = dot(pos.xz, axis);
        float turn = (0.79 + 0.25 * cos(phase)) * fall;
        float height = pos.y;
        // A released frond pitches downward from the base, rolls slightly,
        // and accelerates out of frame. Travel is reversible with the scroll.
        pos.xz += axis * (radius * (cos(turn) - 1.) + height * sin(turn) + (1.96 + 0.47 * sin(phase * 9.)) * fall)
          + vec2(axis.y, -axis.x) * (0.26 * fall * sin(phase * 4.) * radius);
        pos.y = height * cos(turn) - radius * sin(turn) - fall * fall * 9.8;
        dropped = smoothstep(0., 0.22, fall);
      }
      // Leaflets are thin enough for a warm transmitted glow. The cool sky and
      // a soft green bounce from beneath keep shaded fronds distinct.
      vec3 view = normalize(cameraPosition - pos);
      float edge = pow(max(0., 1. - abs(dot(view, n))), 3.);
      float translucency = clamp(0.2 - dot(view, sun), 0., 1.);
      float gloss = pow(abs(dot(n, normalize(view + sun))), 28.);
      float sky = 0.45 + 0.45 * abs(n.y) + 0.25 * stem;
      vec3 fill = mix(vec3(0.12,0.25,0.23), vec3(0.34,0.47,0.57), stem);
      if (cut > 0.) fill = vec3(0.36,0.34,0.33);
      ambient = color * fill * sky;
      vec3 direct = color * vec3(2.14,1.94,1.52) * (abs(ndl) + 0.10 + 0.39 * translucency);
      reflected = direct + gloss * vec3(0.5,0.43,0.37) * stem
        + edge * vec3(0.063,0.068,0.041) * stem;
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D lightMap;
  uniform float trim;
  varying vec3 sunCoord, reflected, ambient, grain;
  varying float dropped;

  float shadowAt(vec2 uv) {
    vec2 depth = texture2D(lightMap, uv).rg;
    float shadow = smoothstep(0.0024, 0.009, depth.r - sunCoord.z);
    if (depth.g > 0.) shadow *= 1. - smoothstep(depth.g, depth.g + 0.035, trim);
    return shadow;
  }

  float hash(vec2 v) {
    vec3 q = fract(v.xyx * vec3(.1031, .11369, .13787));
    q += dot(q, q.yzx + 19.19);
    return fract((q.x + q.y) * q.z);
  }
  float woodyNoise(vec2 uv) {
    vec2 f = fract(uv);
    f = f * f * (3. - 2. * f);
    vec2 p = floor(uv);
    return mix(mix(hash(p), hash(p+vec2(1.,0.)), f.x),
               mix(hash(p+vec2(0.,1.)), hash(p+vec2(1.,1.)), f.x), f.y);
  }

  void main() {
    vec2 uv = sunCoord.xy;
    float shadow = (shadowAt(uv + vec2(-0.0008, -0.00031)) +
                    shadowAt(uv + vec2(0.00031, -0.0008)) +
                    shadowAt(uv + vec2(0.0008, 0.00031)) +
                    shadowAt(uv + vec2(-0.00031, 0.0008))) * 0.25;
    vec3 surface = ambient + reflected * (1. - 0.93 * mix(shadow, 0.27, dropped));
    if (grain.z > 1.5 && grain.z < 2.5) {
      vec2 wood = grain.xy;
      wood.x += 0.105 * sin(wood.y * 2.9 + wood.x * 1.8);
      vec2 offset = sunCoord.zy * 46.;
      float strand = woodyNoise(wood * vec2(12., 5.) + offset);
      float pores = woodyNoise(wood * vec2(18., 15.) - offset);
      float weather = woodyNoise(wood * vec2(3.7, 4.3));
      float seam = smoothstep(0.74, 0.95, abs(wood.x));
      float fissure = smoothstep(0.57, 0.82, strand) * (1. - smoothstep(0.11, 0.53, wood.y));
      surface *= 0.10 + 0.65 * pores + 0.71 * strand + 0.51 * weather - 0.48 * fissure;
      float heel = smoothstep(0.56, 0.91, wood.y - weather * 0.14);
      surface *= (1. - 0.75 * seam) * (1. - 0.7 * heel);
      surface *= mix(vec3(1.25,0.68,0.38), vec3(0.9,1.19,1.45), weather);
    }
    // Filmic shoulder retains detail in hard sun.
    surface = max(vec3(0.), surface);
    gl_FragColor = vec4(surface / (1. + 0.275 * surface), 1.);
    #include <colorspace_fragment>
  }
`;

function preferCompact(gl: WebGLRenderer) {
  if (navigator.hardwareConcurrency <= 4 && window.matchMedia('(max-width: 900px)').matches) return true;
  const context = gl.getContext();
  const info = context.getExtension('WEBGL_debug_renderer_info');
  return !!info && /swiftshader|llvmpipe|software/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
}

function Palm({ progress, active, onReady, onError, compact }: SceneProps & { compact: boolean }) {
  const { gl, invalidate } = useThree();
  // A static, demand-driven pose between gestures saves battery on phones.
  const preference = useMemo(
    () =>
      window.matchMedia(
        '(min-width: 901px) and (orientation: landscape) and (prefers-reduced-motion: no-preference)',
      ),
    [],
  );
  const [canAnimate, setCanAnimate] = useState(!compact && preference.matches);
  const [geometry, setGeometry] = useState<BufferGeometry>();
  const uniforms = useMemo(
    () => ({ trim: { value: 0 }, breeze: { value: 0 }, lightMap: { value: null as Texture | null } }),
    [],
  );
  const notified = useRef(false);
  const error = useRef(onError);
  error.current = onError;

  // Yield between fronds to keep the native scroll thread responsive
  // while the browser still displays the matching WebP poster.
  useEffect(() => {
    const builder = palmGeometry(compact);
    let id: number;
    let tree: BufferGeometry | undefined;
    let map: WebGLRenderTarget | undefined;
    function drawBatch() {
      const deadline = performance.now() + 5;
      try {
        do {
          const next = builder.next();
          if (next.done) {
            tree = next.value;
            map = bakeSunlight(gl, tree, compact);
            uniforms.lightMap.value = map.texture;
            setGeometry(tree);
            return;
          }
        } while (performance.now() < deadline);
        id = window.setTimeout(drawBatch, 0);
      } catch {
        error.current();
      }
    }
    id = window.setTimeout(drawBatch, 0);
    return () => {
      window.clearTimeout(id);
      map?.dispose();
      tree?.dispose();
    };
  }, [compact, gl, uniforms]);

  useEffect(() => {
    const canvas = gl.domElement;
    const fail = () => {
      notified.current = true;
      error.current();
    };
    const original = gl.debug.onShaderError;
    gl.debug.onShaderError = fail;
    canvas.addEventListener('webglcontextlost', fail);
    return () => {
      gl.debug.onShaderError = original;
      canvas.removeEventListener('webglcontextlost', fail);
    };
  }, [gl]);

  useEffect(() => {
    if (compact) return;
    const sync = () => {
      setCanAnimate(preference.matches);
      if (notified.current) onReady(preference.matches);
    };
    preference.addEventListener?.('change', sync);
    return () => preference.removeEventListener?.('change', sync);
  }, [compact, onReady, preference]);

  useEffect(() => {
    if (!geometry || !active || !canAnimate) return;
    const id = window.setInterval(() => {
      uniforms.breeze.value += 0.045;
      invalidate();
    }, 40);
    return () => window.clearInterval(id);
  }, [active, geometry, canAnimate, invalidate, uniforms]);

  useEffect(() => {
    invalidate();
  }, [geometry, progress, invalidate]);

  useFrame(({ camera, size }) => {
    if (!geometry) return;
    const t = Math.min(1, Math.max(0, progress));
    // The low point of the orbit exposes the cuts beneath the crown, then
    // returns to the same camera height and scale as the two WebP stills.
    const angle = t * 2.05 - 0.29;
    const travel = Math.sin(Math.PI * t);
    const zoom = 1 + 0.089 * travel * travel;
    const distance = Math.min(30, Math.max(21.1, (23.7 * size.height) / size.width)) / zoom;
    const y = 4.07 - 0.19 * distance - 0.15 * travel * travel;
    camera.position.set(distance * Math.sin(angle), y - 4.9 * travel, distance * Math.cos(angle));
    camera.lookAt(0, y, 0);
    uniforms.trim.value = t;
  });
  function visible() {
    if (notified.current) return;
    notified.current = true;
    onReady(canAnimate);
  }
  return (
    geometry && (
      <mesh geometry={geometry} onAfterRender={visible}>
        <shaderMaterial
          vertexColors
          side={DoubleSide}
          uniforms={uniforms}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
        />
      </mesh>
    )
  );
}

class Boundary extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function PalmScene(props: SceneProps) {
  const [compact, setCompact] = useState<boolean>();
  return (
    <Boundary onError={props.onError}>
      <Canvas
        aria-hidden="true"
        style={{ pointerEvents: 'none' }}
        dpr={compact === false ? [1, 1.6] : 1}
        onCreated={({ gl }) => setCompact(preferCompact(gl))}
        resize={{ scroll: false }}
        camera={{ fov: 22, near: 0.1, far: 100 }}
        gl={{ alpha: true, antialias: true, powerPreference: 'low-power' }}
        frameloop="demand"
      >
        {compact !== undefined && <Palm compact={compact} {...props} />}
      </Canvas>
    </Boundary>
  );
}
