// Printed layer lines: each clay bead of the 3D print shows as a fine
// horizontal ridge. Done in the shader (no texture, no extra geometry): the
// normal is tilted up and down with the height so light catches each bead,
// with a slight darkening in the grooves. Lines fade out when the camera is
// so far away that they would shimmer.

export function addLayerLines(material, { layerMm = 1.35, strength = 0.35 } = {}) {
  const before = material.onBeforeCompile; // keep any shader change made earlier
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uLayer = { value: layerMm };
    shader.uniforms.uStrength = { value: strength };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vWorldY;")
      .replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nvWorldY = (modelMatrix * vec4(transformed, 1.0)).y;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vWorldY;\nuniform float uLayer;\nuniform float uStrength;",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          float phase = vWorldY / uLayer * 6.2831853;
          float fade = clamp(1.6 - fwidth(phase) * 0.8, 0.0, 1.0);
          vec3 upView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 tilt = upView - normal * dot(upView, normal);
          normal = normalize(normal + tilt * sin(phase) * uStrength * fade);
          diffuseColor.rgb *= 1.0 - 0.1 * fade * (0.5 - 0.5 * cos(phase));
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}
