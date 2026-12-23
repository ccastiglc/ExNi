# P01 | Photographic terrain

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
