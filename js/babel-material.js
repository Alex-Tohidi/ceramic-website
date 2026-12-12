// The look of Babel in Bloom in the configurator: white porcelain with a
// sprayed glaze, strongest at the base and thinning to a white summit, as in
// the studio renders and the printed piece. Done in the shader on world
// position, so it needs no texture and follows any size:
//
// - the glaze is mottled where the spray lands thicker or thinner, with a
//   few dark specks, and it is glossy where it is thick; bare porcelain at the
//   summit is satin;
// - with the light on, the faces turned towards the axis (the inside of each
//   wall, the reveals of the arches and the inside of the cells) glow warm,
//   as the LED in the base lights the tower from inside.

import * as THREE from "three";

const NOISE = /* glsl */ `
float bbHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float bbNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bbHash(i), bbHash(i + vec3(1,0,0)), f.x), mix(bbHash(i + vec3(0,1,0)), bbHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(bbHash(i + vec3(0,0,1)), bbHash(i + vec3(1,0,1)), f.x), mix(bbHash(i + vec3(0,1,1)), bbHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float bbFbm(vec3 p) { return 0.5 * bbNoise(p) + 0.3 * bbNoise(p * 2.03 + 7.1) + 0.2 * bbNoise(p * 4.1 + 3.3); }
`;

export function babelMaterial() {
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.5,
    clearcoat: 0.6,
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide,
    shadowSide: THREE.DoubleSide,
  });
  const uniforms = {
    uGlaze: { value: new THREE.Color("#2f8a5e") },
    uPorcelain: { value: new THREE.Color("#f1eee7") },
    uTop: { value: 1000 },
    uBaseY: { value: 100 },
    uR: { value: 185 },
    uGlow: { value: 0 },
    uGlowColor: { value: new THREE.Color("#ffb45e") },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBbPos;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvBbPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vBbPos;
        uniform vec3 uGlaze, uPorcelain, uGlowColor;
        uniform float uTop, uBaseY, uGlow, uR;
        ${NOISE}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float bbS = clamp(vBbPos.y / uTop, 0.0, 1.0);
        float bbN = bbFbm(vBbPos * 0.03);           // spray mottling, a few cm across
        float bbEdge = (bbN - 0.5) * 0.16;           // the glaze line wanders
        float bbAmt = 1.0 - smoothstep(0.1 + bbEdge, 0.9 + bbEdge, bbS);
        bbAmt = clamp(pow(bbAmt, 0.85) * (0.9 + 0.2 * bbN), 0.0, 1.0);
        vec3 bbGlaze = uGlaze * (0.9 + 0.2 * bbFbm(vBbPos * 0.08 + 2.0));
        vec3 bbCol = mix(uPorcelain, bbGlaze, bbAmt);
        float bbSpeck = step(0.9, bbNoise(vBbPos * 0.9));
        bbCol *= 1.0 - 0.2 * bbSpeck * bbAmt;
        diffuseColor.rgb *= bbCol;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.6, 0.2, bbAmt);`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 wn = normalize(inverseTransformDirection(normal, viewMatrix));
          float rl = length(vBbPos.xz);
          float inward = rl > 1.0 ? clamp(-dot(wn.xz, vBbPos.xz / rl), 0.0, 1.0) : 0.0;
          // the LED on the floor inside the first level, seen down the cells
          float led = (wn.y > 0.8 && abs(vBbPos.y - uBaseY) < 2.0 && rl < uR * 0.78) ? 1.2 : 0.0;
          float fall = (1.0 - 0.6 * bbS) * smoothstep(uBaseY, uBaseY + 15.0, vBbPos.y); // not inside the solid base
          totalEmissiveRadiance += uGlowColor * uGlow * (inward * fall + led) * mix(vec3(1.0), uPorcelain, 0.5);
        }`,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_physical_fragment>",
      `#include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
        material.clearcoat *= bbAmt;
      #endif`,
    );
  };
  return { material, uniforms };
}
