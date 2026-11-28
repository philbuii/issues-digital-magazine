import {
  BackSide,
  CanvasTexture,
  DoubleSide,
  FrontSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
  type Material,
} from 'three'
import { LEAF_THICKNESS } from './book-geometry'
import { MAGAZINE_STYLE } from './magazine-style'

/**
 * Adds the fold shadow: each page gets darker toward the spine (uv.x = 0 on both
 * sides of a leaf, since the geometry starts at the spine).
 */
function withGutterShadow(material: Material, strength: number) {
  const width = MAGAZINE_STYLE.gutterShadowWidth
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vGutterU;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvGutterU = uv.x;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGutterU;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float gutterFade = 1.0 - smoothstep(0.0, ${width.toFixed(3)}, vGutterU);
        diffuseColor.rgb *= 1.0 - ${strength.toFixed(3)} * gutterFade * gutterFade;
        float spineLine = 1.0 - smoothstep(0.0, 0.006, vGutterU);
        diffuseColor.rgb *= 1.0 - ${(strength * 0.6).toFixed(3)} * spineLine;`,
      )
  }
  material.customProgramCacheKey = () => `gutter-${strength}`
}

export type PageFinish = 'inner' | 'cover'

/** Material for one side of a leaf. Set `map` (and `needsUpdate`) when its image arrives. */
export function createPageMaterial(
  finish: PageFinish,
  side: 'front' | 'back',
  paperColor: string,
  gutterStrength: number = MAGAZINE_STYLE.gutterShadow,
): MeshStandardMaterial {
  const material =
    finish === 'cover'
      ? new MeshPhysicalMaterial({
          roughness: MAGAZINE_STYLE.coverRoughness,
          clearcoat: MAGAZINE_STYLE.coverClearcoat,
          clearcoatRoughness: MAGAZINE_STYLE.coverClearcoatRoughness,
        })
      : new MeshStandardMaterial({ roughness: MAGAZINE_STYLE.innerRoughness })
  material.metalness = 0
  material.color.set(paperColor)
  material.envMapIntensity = MAGAZINE_STYLE.environment
  material.side = side === 'front' ? FrontSide : BackSide
  material.shadowSide = DoubleSide
  withGutterShadow(material, gutterStrength)
  return material
}

/** Puts a page image on a page material (white base so the image keeps its colors). */
export function setPageImage(
  material: MeshStandardMaterial,
  texture: CanvasTexture | null,
  paperColor: string,
) {
  if (material.map === texture) return
  material.map = texture
  material.color.set(texture ? '#ffffff' : paperColor)
  material.needsUpdate = true
}

export function createPageTexture(canvas: HTMLCanvasElement, mirrored: boolean): CanvasTexture {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  if (mirrored) {
    // The back of a leaf is seen from behind, so flip it horizontally.
    texture.repeat.set(-1, 1)
    texture.offset.set(1, 0)
  }
  return texture
}

/**
 * Material for the paper block of a stack: fine lines between the leaves, faded out
 * where they would be smaller than a pixel.
 */
export function createEdgeMaterial(paperColor: string): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color: paperColor,
    roughness: 0.9,
    metalness: 0,
  })
  material.envMapIntensity = MAGAZINE_STYLE.environment
  const strength = MAGAZINE_STYLE.edgeLines.toFixed(3)
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vStackZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStackZ = position.z;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vStackZ;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float leaf = vStackZ / ${LEAF_THICKNESS.toFixed(5)};
        float w = fwidth(leaf);
        float d = abs(fract(leaf) - 0.5);
        float line = smoothstep(0.36 - w, 0.36 + w, d);
        line = mix(line, 0.25, clamp(w * 1.5 - 0.3, 0.0, 1.0));
        diffuseColor.rgb *= 1.0 - ${strength} * line;`,
      )
  }
  material.customProgramCacheKey = () => 'page-edges'
  return material
}
