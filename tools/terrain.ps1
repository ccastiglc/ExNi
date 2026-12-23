# Poly Haven CC0. See docs/TERRAIN.md.
param([Parameter(Mandatory)][string]$Encoder, [Parameter(Mandatory)][string]$Source,
      [string]$Surface = 'dry_ground_01')
$ErrorActionPreference = 'Stop'
$hashes = @{
  diff = '75222FC97A82B635A09CF8F2891DD58BC42E49599B9FDA920B2C50193FE85E9F'
  nor_gl = '8FAF30F0656721F861DBA573006C3F90E38FCDA8DAD481D2369145B114C6B45E'
  rough = '1E2587819279786A45B3A6B766CD75CD571E7E524B787EBD7E534BC7F9BD143E'
}
$folder = 'terrain'
if ($Surface -ne 'dry_ground_01') {
  $manifest = Get-Content -Raw (Join-Path $PSScriptRoot 'surfaces.json') | ConvertFrom-Json
  if ($Surface -cnotin $manifest.PSObject.Properties.Name) { throw 'Unknown surface' }
  foreach ($map in @($hashes.Keys)) { $hashes[$map] = $manifest.$Surface.$map }
  $folder = $Surface
}
$out = Join-Path $PSScriptRoot "../assets/$folder"
$Source = Join-Path $Source $Surface
New-Item -ItemType Directory -Force -Path $Source,$out | Out-Null
foreach ($map in $hashes.Keys) {
  $name = "${Surface}_${map}_1k.jpg"
  $file = Join-Path $Source $name
  if (!(Test-Path -LiteralPath $file)) {
    Invoke-WebRequest -UseBasicParsing "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/$Surface/$name" -OutFile $file
  }
  if ((Get-FileHash -LiteralPath $file).Hash -ne $hashes[$map]) { throw "Source changed: $name" }
  $options = switch ($map) {
    diff { '-q','200' }
    nor_gl { '-uastc','-normal_map','-mip_renorm' }
    rough { '-linear','-q','200' }
  }
  $encoded = Join-Path $Source "$map.ktx2"
  & $Encoder -file $file -output_file $encoded -ktx2 -mipmap -y_flip @options
  if ($LASTEXITCODE) { throw "Encoding failed: $name" }
  & $Encoder -validate $encoded
  if ($LASTEXITCODE) { throw "Validation failed: $name" }
}
foreach ($map in $hashes.Keys) {
  Copy-Item -LiteralPath (Join-Path $Source "$map.ktx2") -Destination $out
}
