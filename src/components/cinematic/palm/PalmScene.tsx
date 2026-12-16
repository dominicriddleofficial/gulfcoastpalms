import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { type BufferGeometry, DoubleSide, type WebGLRenderer } from 'three';
import { palmGeometry } from './palmGeometry';

type SceneProps = {
  progress: number;
  active: boolean;
  onReady: (canAnimate: boolean) => void;
  onError: () => void;
};

// One GPU pass. Vertex motion follows the hierarchy stem -> pinna -> tip.
// Moving the camera also changes the sun glint on individual leaf facets.
const vertexShader = /* glsl */ `
  uniform float breeze, trim;
  attribute vec4 motion;
  varying vec3 pigment;
  varying vec3 bark;
  void main() {
    vec3 pos = position;
    float stem = motion.x;
    float tip = motion.y;
    float phase = motion.z;
    float cut = motion.w;
    float gust = sin(breeze + phase + 2.1 * stem);
    float flutter = sin(breeze * 2.28 + 4.0 * phase + stem * 13.0);
    pos.x += stem * stem * (gust * 0.062 + 0.052 * sin(breeze * .61));
    pos.y += gust * 0.049 * stem * stem + tip * (0.039 * flutter + 0.043 * gust);

    if (cut > 0.0) {
      float fall = smoothstep(cut, cut + 0.23, trim);
      vec2 axis = vec2(cos(phase), sin(phase));
      float radius = dot(pos.xz, axis);
      float turn = fall * 1.13;
      pos.xz += axis * (radius * (cos(turn) - 1.0) + pos.y * sin(turn) + 1.9 * fall);
      pos.y = pos.y * cos(turn) - radius * sin(turn) - fall * fall * 10.0;
    }

    vec3 sun = normalize(vec3(-0.85, 1.0, 0.5));
    vec3 n = normalize(normalMatrix * normal);
    float diffuse = dot(n, sun);
    float exposure = smoothstep(-2.7, 2.7, dot(mat3(modelViewMatrix) * pos, sun));
    vec3 light = vec3(0.21, 0.29, 0.28) + vec3(1.62, 1.35, 0.97) * abs(diffuse);
    light *= mix(vec3(0.49, 0.58, 0.63), vec3(1.43, 1.23, 0.97), exposure);
    if (cut > 0.0) light *= 1.16;
    float glint = pow(abs(dot(n, normalize(vec3(-0.75, 1.0, 1.35)))), 24.0);
    pigment = color * light + glint * vec3(0.09, 0.12, 0.08) * stem;
    bark = phase < 0.0 ? position + vec3(16.0) : vec3(0.0);
    if (phase < 0.0) {
      pigment = color * (vec3(0.32, 0.35, 0.37) + vec3(1.38, 1.34, 1.2) * max(diffuse, 0.0));
    }
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 pigment;
  varying vec3 bark;
  void main() {
    vec3 surface = pigment;
    if (bark.y > 0.0) {
      // Fine woody grain, fixed to the surface instead of screen space.
      vec3 p = fract(bark * vec3(9.71, 0.92, 8.98));
      p += dot(p, p.zyx + 31.71);
      surface *= 0.68 + 0.57 * fract((p.x + p.y) * p.z);
    }
    gl_FragColor = vec4(surface, 1.0);
    #include <colorspace_fragment>
  }
`;

function softwareRenderer(gl: WebGLRenderer) {
  const context = gl.getContext();
  const info = context.getExtension('WEBGL_debug_renderer_info');
  return !!info && /swiftshader|llvmpipe|software/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
}

function Palm({progress, active, onReady, onError, compact}: SceneProps & { compact: boolean }) {
  const {gl, invalidate} = useThree();
  // A static, demand-driven pose between gestures saves battery on phones.
  const preference = useMemo(() =>
    window.matchMedia('(min-width: 901px) and (orientation: landscape) and (prefers-reduced-motion: no-preference)'), []);
  const [canAnimate, setCanAnimate] = useState(!compact && preference.matches);
  const [geometry, setGeometry] = useState<BufferGeometry>();
  const uniforms = useMemo(() => ({trim: {value: 0}, breeze: {value: 0}}), []);
  const notified = useRef(false);
  const error = useRef(onError);
  error.current = onError;

  // Yield between fronds to keep the native scroll thread responsive
  // while the browser still displays the matching WebP poster.
  useEffect(() => {
    const builder = palmGeometry(compact);
    let id: number;
    let tree: BufferGeometry | undefined;
    function drawBatch() {
      const deadline = performance.now() + 5;
      try {
        do {
          const next = builder.next();
          if (next.done) {
            tree = next.value;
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
      tree?.dispose();
    };
  }, [compact]);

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

  useEffect(() => { invalidate(); }, [geometry, progress, invalidate]);

  useFrame(({camera, size}) => {
    if (!geometry) return;
    const t = Math.min(1, Math.max(0, progress));
    const angle = t * 1.7 - 0.28;
    const zoom = 1 + 0.034 * Math.sin(Math.PI * t);
    const distance = Math.min(30, Math.max(21.1, 23.25 * size.height / size.width)) / zoom;
    const y = 3.88 - 0.19 * distance;
    camera.position.set(distance * Math.sin(angle), y - 1.6 * Math.sin(t * Math.PI), distance * Math.cos(angle));
    camera.lookAt(0, y, 0);
    uniforms.trim.value = t;
  });
  function visible() {
    if (notified.current) return;
    notified.current = true;
    onReady(canAnimate);
  }
  return geometry && <mesh geometry={geometry} onAfterRender={visible}>
    <shaderMaterial vertexColors side={DoubleSide} uniforms={uniforms}
      vertexShader={vertexShader} fragmentShader={fragmentShader} />
  </mesh>;
}

class Boundary extends Component<{ onError: () => void; children: ReactNode }> {
  state = {failed: false};
  static getDerivedStateFromError() { return {failed: true}; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function PalmScene(props: SceneProps) {
  const [compact, setCompact] = useState<boolean>();
  return (
    <Boundary onError={props.onError}>
      <Canvas aria-hidden="true" style={{pointerEvents: 'none'}} dpr={compact === false ? [1, 1.6] : 1}
        onCreated={({gl}) => setCompact(softwareRenderer(gl))} resize={{scroll: false}}
        camera={{fov: 22, near: 0.1, far: 100}}
        gl={{alpha: true, antialias: true, powerPreference: 'low-power'}}
        frameloop="demand">
        {compact !== undefined && <Palm compact={compact} {...props} />}
      </Canvas>
    </Boundary>
  );
}
