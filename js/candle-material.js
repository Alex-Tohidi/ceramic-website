// The candle holder's surface: bare clay where it is not glazed, and a dipped
// glaze over the top. One material for the whole piece, so it reads as one
// piece of clay. The amount of glaze per vertex comes from the geometry
// (attribute "glaze", 0 to 1); the shader adds what a real dipped glaze does:
// it thins and breaks lighter at the edge and over the ribs, pools darker in
// the drips and hollows, and varies a little everywhere.

import * as THREE from "three";

export function candleMaterial() {
  const uniforms = {
    uClay: { value: new THREE.Color("#ecebe6") },
    uGlaze: { value: new THREE.Color("#2b8a84") },
  };
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0,
    side: THREE.DoubleSide,
    shadowSide: THREE.FrontSide,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float glaze;\nvarying float vGlaze;\nvarying vec3 vPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlaze = glaze;\nvPos = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uClay;
        uniform vec3 uGlaze;
        varying float vGlaze;
        varying vec3 vPos;
        float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float noise3(vec3 x) {
          vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float fbm(vec3 p) { return 0.5 * noise3(p) + 0.25 * noise3(p * 2.03) + 0.125 * noise3(p * 4.01); }`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float n1 = fbm(vPos * 0.12);
        float n2 = fbm(vPos * 0.5 + 7.0);
        // the edge of the glaze wanders a little, and breaks into speckles
        float g = smoothstep(0.15, 0.85, vGlaze + (n1 - 0.5) * 0.5);
        // thin glaze at the edge, thicker and darker where it pools
        float thick = clamp(0.55 + 0.6 * smoothstep(0.0, 1.0, vGlaze) * (0.6 + 0.8 * n2), 0.0, 1.0);
        vec3 glazeCol = mix(mix(uClay, uGlaze, 0.55), uGlaze * 0.78, thick);
        glazeCol *= 0.92 + 0.16 * n2;
        vec3 clayCol = uClay * (0.9 + 0.12 * fbm(vPos * 0.9));
        diffuseColor.rgb = mix(clayCol, glazeCol, g);
        float glazeAmt = g;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.88, 0.22 + 0.12 * n2, glazeAmt);",
      );
  };
  return { material, uniforms };
}
