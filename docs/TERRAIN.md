# P01 / P02 | Photographic materials

## v0.5c scenery

Open Scenery on B. Trees 0 restores the original canopies. Choose 1 for a mixed grove or 2, 3 or 4 for umbrella pine, olive or cypress. Tree count still sets the total. Enable Grass and wildflowers for four tufts per original clump. Shrubs independently use up to 600 seeded grass locations. Cover radius limits shrub and grass cells. Tree geometry LOD and its radius also control the new vegetation. Shadow distance applies to trees and shrubs. Grass receives shadows only.

The new plants are original procedural meshes with vertex colors. src/scenery.js combines trunks, branches and foliage per species at two levels of detail, then instances them by cell. Replacements preserve the original tree bases. Movement of at least one meter or a settings change refreshes visibility. LOD and cover cutoffs apply to the nearest edge of a cell's bounding sphere. Abrupt transitions can be visible. With spatial batches off the new plants use 96 m cells to retain distance controls.

Coastal outcrops add deterministic groups of decorative stones without altering terrain height or collision. Enable Seaside rock PBR and Surface textures to cover outcrops and existing landscape rocks independently of masonry. Enable either Coastal outcrops or Rocks and coastal detail to see the material. The original geometry uses spherical UVs, so repetition can vary with rock size.

[Seaside Rock](https://polyhaven.com/a/seaside_rock) by Dimitrios Savva, [Poly Haven CC0](https://polyhaven.com/license), 2 m source width. Compressed 1K color, OpenGL normal and roughness maps total 1,647,874 bytes with 11 mip levels. Rebuild with `-Surface seaside_rock` using the script below. Hold ground, paving and building switches fixed when comparing scenery.

## v0.5b paving and architecture

Start on B. Keep Surface textures at 1 and enable each desired switch under Paving and Architecture. For a matched comparison load your existing settings and use Set A = current before editing B. Wait for all selected surfaces to report PBR active. Save B under a distinct preset name. Switching renderer reloads the page. The six optional sets share one decoder worker and load only on demand. Reusing existing material instances preserves batch membership. Enabled textures remain cached for instant switching until page reload.

All five additions use [Poly Haven CC0](https://polyhaven.com/license) diffuse, OpenGL normal and roughness maps. The corresponding asset folders use the source identifiers. The five compressed sets total 7,913,131 bytes on disk. GPU residency depends on the adapter's compressed format support.

| Control and source | Credit | Source width | KTX2 bytes |
|---|---|---:|---:|
| [Paving](https://polyhaven.com/a/cobblestone_pavement) | Charlotte Baglioni | 2.5 m | 1398828 |
| [White plaster](https://polyhaven.com/a/white_rough_plaster) | Rob Tuytel | 1 m | 1707008 |
| [Roof tiles](https://polyhaven.com/a/roof_tiles) | Stephan Seeliger | 2 m | 1682768 |
| [Weathered timber](https://polyhaven.com/a/weathered_brown_planks) | Dimitrios Savva, Rico Cilliers | 1.8 m | 1604322 |
| [Stone masonry](https://polyhaven.com/a/stone_wall_02) | Charlotte Baglioni, Dario Barresi | 2 m | 1520205 |

Paving shares world coordinates at intersections. Adjust its tile width in meters. Architecture retains the original per-mesh UVs. Building texture repeats scales those UVs uniformly, so physical texel density varies with instance size. Check stretching on beams, arches and roof slopes. The timber switch leaves tree trunks unchanged. Normal strengths multiply Surface relief.

To rebuild a set with the Windows commands below, append `-Surface cobblestone_pavement` to the encoder script invocation or substitute another identifier from tools/surfaces.json. Each set uses its own input cache directory.

## v0.5a terrain

Open /island.html. Select Maximus v0.3 A/B and set A to current B to isolate terrain. Under Terrain enable Dry Ground 01 PBR on B. Wait for “1K PBR active”. Save a named preset for use after reload. Default presets remain procedural. Surface textures must be enabled. Tile width defaults to 4 m. Normal strength multiplies Surface relief. Loading failures retain procedural ground and block mislabeled captures.

One scan covers the whole terrain with existing grass, sand and rock tints. The material compensates for darker albedo. Inspect repetition and brightness before adoption. Geometry and collision are unchanged. Maps load locally on first use and remain cached until reload.

## Sources

[Dry Ground 01](https://polyhaven.com/a/dry_ground_01) by Rob Tuytel, Poly Haven, [CC0](https://polyhaven.com/license), 4 m wide. Source JPEG URLs and SHA-256 hashes are pinned in tools/terrain.ps1. Three.js r188 supplies the [Apache 2.0 Basis Universal transcoder](https://github.com/BinomialLLC/basis_universal/blob/master/LICENSE).

| File | Encoding | Space | Bytes |
|---|---|---|---:|
| diff.ktx2 | ETC1S | sRGB | 222364 |
| nor_gl.ktx2 | UASTC + Zstd | linear | 1302239 |
| rough.ktx2 | ETC1S | linear | 189067 |

All maps are 1024 square with 11 mip levels. Total 1,713,670 bytes excluding decoder and loader. GPU memory depends on transcode support.

## Optional Windows rebuild

Normal builds use committed files. To regenerate, cache the verified sources and development-only encoder outside the project. Review source changes before updating hashes.

```powershell
$tool = Join-Path $env:TEMP 'exni-terrain-tools'
npm.cmd install --prefix $tool basisu@1.16.3 --ignore-scripts --no-audit --no-fund
./tools/terrain.ps1 -Encoder "$tool/node_modules/basisu/bin/win/x64/basisu.exe" -Source "$tool/source"
npm.cmd test
```
