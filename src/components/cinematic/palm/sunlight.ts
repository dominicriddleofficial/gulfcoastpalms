import {
  type BufferGeometry,
  Camera,
  Color,
  DoubleSide,
  Mesh,
  NearestFilter,
  RGFormat,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';

// The sun is stationary in object space as the camera circles the palm.
// Depth increases toward the sun. The whole visible tree fits in this box.
export const sunProjection = /* glsl */ `
  const vec3 sun = normalize(vec3(-0.87, 1.03, 0.37));
  vec3 sunlightAt(vec3 p) {
    vec3 right = normalize(vec3(sun.z, 0., -sun.x));
    vec3 above = cross(sun, right);
    return 0.5 + vec3(dot(p, right) / 10., dot(p, above) / 10., dot(p, sun) / 14.);
  }
`;

/**
 * Bake a small directional depth buffer once, rather than rendering shadow
 * casters during each breeze frame. Green records which dry frond owns a
 * shadow, so its shadow releases at the corresponding point on the slider.
 */
export function bakeSunlight(gl: WebGLRenderer, tree: BufferGeometry, compact: boolean) {
  const size = compact ? 768 : 1280;
  const map = new WebGLRenderTarget(size, size, {
    format: RGFormat,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    generateMipmaps: false,
  });
  const material = new ShaderMaterial({
    side: DoubleSide,
    vertexShader: /* glsl */ `
      ${sunProjection}
      attribute vec4 motion;
      varying float cut;
      void main() {
        vec3 uv = sunlightAt(position);
        cut = motion.w;
        gl_Position = vec4(uv.xy * 2. - 1., 1. - 2. * uv.z, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float cut;
      void main() { gl_FragColor = vec4(1. - gl_FragCoord.z, cut, 0., 1.); }
    `,
  });
  const mesh = new Mesh(tree, material);
  mesh.frustumCulled = false;
  const scene = new Scene();
  scene.add(mesh);
  const previous = gl.getRenderTarget();
  const clear = gl.getClearColor(new Color());
  const alpha = gl.getClearAlpha();
  try {
    gl.setRenderTarget(map);
    gl.setClearColor(0, 0);
    gl.render(scene, new Camera());
  } catch (error) {
    map.dispose();
    throw error;
  } finally {
    gl.setRenderTarget(previous);
    gl.setClearColor(clear, alpha);
    material.dispose();
  }
  return map;
}
