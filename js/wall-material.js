// The wall piece's surface: bare clay on the sides and back, glaze on the
// front. One material for the whole piece, so it reads as one piece of clay.
// Per vertex, the geometry gives how much glaze there is ("glaze", 0 to 1:
// thin over the rounded edges, full on top) and where it pools ("pool", at
// crossings and around the hub). The shader adds what a real glaze does: it
// breaks lighter over the edges, pools deeper and glassier in the hollows,
// varies a little everywhere, and is glossy where the clay is matt.
// Printed layer lines run across the sides, in the piece's own height (its
// y), since it hangs with its layers parallel to the wall.

import * as THREE from "three";

export function wallMaterial({ layerMm = 1.35 } = {}) {
  const uniforms = {
    uClay: { value: new THREE.Color("#ecebe6") },
    uGlaze: { value: new THREE.Color("#2b8a84") },
    uLayer: { value: layerMm },
  };
  const material = new THREE.MeshPhysicalMaterial({
    roughness: 0.85,
    metalness: 0,
    clearcoat: 1, // scaled by the glaze in the shader
    clearcoatRoughness: 0.08,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float glaze;\nattribute float pool;\nvarying float vGlaze;\nvarying float vPool;\nvarying vec3 vPos;\nvarying vec3 vUpView;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvGlaze = glaze;\nvPool = pool;\nvPos = position;\nvUpView = normalize((modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform vec3 uClay;
        uniform vec3 uGlaze;
        uniform float uLayer;
        varying float vGlaze;
        varying float vPool;
        varying vec3 vPos;
        varying vec3 vUpView;
        float glazeAmt;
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
        float n1 = fbm(vPos * 0.18);
        float n2 = fbm(vPos * 0.6 + 7.0);
        float spk = noise3(vPos * 2.7);
        // where the glaze reaches: a wandering edge just down the sides
        float g = smoothstep(0.12, 0.5, vGlaze + (n1 - 0.5) * 0.35);
        // how thick it lies: thin and pale over the edges, deep in the pools
        float thick = clamp(0.12 + 0.62 * smoothstep(0.4, 1.0, vGlaze) * (0.75 + 0.5 * n2) + 0.75 * vPool, 0.0, 1.4);
        vec3 thin = mix(uClay, uGlaze, 0.3);
        vec3 glazeCol = mix(thin, uGlaze, smoothstep(0.0, 0.8, thick));
        glazeCol = mix(glazeCol, uGlaze * 0.5, smoothstep(0.75, 1.35, thick)); // pools go deep
        glazeCol *= 0.94 + 0.12 * n2;
        glazeCol = mix(glazeCol, uClay, 0.18 * step(0.93, spk) * (1.0 - vPool)); // pinholes of clay
        vec3 clayCol = uClay * (0.88 + 0.14 * fbm(vPos * 0.9));
        diffuseColor.rgb = mix(clayCol, glazeCol, g);
        glazeAmt = g;`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(0.9, 0.14 + 0.12 * n2 - 0.08 * vPool, glazeAmt);",
      )
      .replace(
        "#include <lights_physical_fragment>",
        "#include <lights_physical_fragment>\nmaterial.clearcoat = glazeAmt;",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          // printed layer lines on the bare sides
          float phase = vPos.y / uLayer * 6.2831853;
          float fade = clamp(1.6 - fwidth(phase) * 0.8, 0.0, 1.0) * (1.0 - glazeAmt);
          vec3 tilt = vUpView - normal * dot(vUpView, normal);
          normal = normalize(normal + tilt * sin(phase) * 0.45 * fade);
          diffuseColor.rgb *= 1.0 - 0.1 * fade * (0.5 - 0.5 * cos(phase));
          // a glaze surface is never quite flat
          normal = normalize(normal + 0.04 * glazeAmt * (vec3(noise3(vPos * 0.8), noise3(vPos * 0.8 + 3.1), noise3(vPos * 0.8 + 5.7)) - 0.5));
        }`,
      );
  };
  return { material, uniforms };
}
