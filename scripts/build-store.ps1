param(
    [switch]$Development,
    [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'O pacote MSIX deve ser gerado no Windows.' }
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    $sdkRoot = Join-Path ([Environment]::GetEnvironmentVariable('ProgramFiles(x86)')) 'Windows Kits\10\bin'
    $makeAppx = Get-ChildItem -LiteralPath $sdkRoot -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '^10\.\d+\.\d+\.\d+$' } |
        Sort-Object { [version]$_.Name } -Descending |
        ForEach-Object { Join-Path $_.FullName 'x64\makeappx.exe' } |
        Where-Object { Test-Path -LiteralPath $_ } |
        Select-Object -First 1
    if (!$makeAppx) { throw 'Instale o Windows SDK com MakeAppx.exe.' }

    if ($Development) {
        $identity = [pscustomobject]@{
            name = 'Quadrevo.Development'
            publisher = 'CN=Quadrevo'
            publisherDisplayName = 'Quadrevo'
        }
    } elseif ($env:STORE_PACKAGE_NAME -or $env:STORE_PUBLISHER -or $env:STORE_PUBLISHER_DISPLAY_NAME) {
        $identity = [pscustomobject]@{
            name = $env:STORE_PACKAGE_NAME
            publisher = $env:STORE_PUBLISHER
            publisherDisplayName = $env:STORE_PUBLISHER_DISPLAY_NAME
        }
        foreach ($value in @($identity.name, $identity.publisher, $identity.publisherDisplayName)) {
            if ([string]::IsNullOrWhiteSpace($value) -or $value -match 'REPLACE_') {
                throw 'As variáveis de identidade do Partner Center estão incompletas.'
            }
        }
    } else {
        $identityPath = Join-Path $root 'store/identity.local.json'
        if (!(Test-Path -LiteralPath $identityPath)) {
            throw 'Copie store/identity.example.json para store/identity.local.json e preencha os dados do Partner Center.'
        }
        $identity = Get-Content -LiteralPath $identityPath -Raw | ConvertFrom-Json
        foreach ($value in @($identity.name, $identity.publisher, $identity.publisherDisplayName)) {
            if ([string]::IsNullOrWhiteSpace($value) -or $value -match 'REPLACE_') {
                throw 'A identidade oficial do Partner Center está incompleta.'
            }
        }
    }
    $config = Get-Content -LiteralPath 'src-tauri/tauri.conf.json' -Raw | ConvertFrom-Json
    if ($config.version -notmatch '^(\d+)\.(\d+)\.(\d+)$') {
        throw 'A versão Tauri deve ter três componentes numéricos para MSIX.'
    }
    $parts = @($Matches[1], $Matches[2], $Matches[3])
    foreach ($part in $parts) {
        if ([long]$part -gt 65535) { throw 'Cada componente da versão deve estar entre 0 e 65535.' }
    }
    $version = ($parts -join '.') + '.0'

    if (!$SkipBuild) {
        $env:Path = (Join-Path $env:USERPROFILE '.cargo\bin') + ';' + $env:Path
        & npm run build
        if ($LASTEXITCODE -ne 0) { throw 'A compilação do Quadrevo falhou.' }
    }
    $exe = Join-Path $root 'src-tauri/target/release/quadrevo.exe'
    if (!(Test-Path -LiteralPath $exe)) { throw 'Executável de produção não encontrado.' }
    $reader = [IO.BinaryReader]::new([IO.File]::OpenRead($exe))
    try {
        $reader.BaseStream.Position = 0x3c
        $peOffset = $reader.ReadInt32()
        $reader.BaseStream.Position = $peOffset
        if ($reader.ReadUInt32() -ne 0x4550) { throw 'Executável PE inválido.' }
        $machine = $reader.ReadUInt16()
    } finally { $reader.Dispose() }
    $architecture = switch ($machine) {
        0x8664 { 'x64' }
        0xAA64 { 'arm64' }
        0x014c { 'x86' }
        default { throw 'Arquitetura PE não suportada.' }
    }

    $output = Join-Path $root 'artifacts/store'
    if ($Development) { $output = Join-Path $output 'development' }
    $stage = Join-Path $output ('.work/' + [guid]::NewGuid().ToString())
    $assets = Join-Path $stage 'Assets'
    New-Item -ItemType Directory -Path $assets -Force | Out-Null
    Copy-Item -LiteralPath $exe -Destination (Join-Path $stage 'quadrevo.exe')
    Add-Type -AssemblyName System.Drawing
    $source = [Drawing.Image]::FromFile((Join-Path $root 'src-tauri/icons/icon.png'))
    try {
        foreach ($logo in @(@('StoreLogo.png', 50), @('Square44x44Logo.png', 44), @('Square150x150Logo.png', 150))) {
            $size = [int]$logo[1]
            $bitmap = [Drawing.Bitmap]::new($size, $size)
            $graphics = [Drawing.Graphics]::FromImage($bitmap)
            try {
                $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                $graphics.DrawImage($source, 0, 0, $size, $size)
                $bitmap.Save((Join-Path $assets $logo[0]), [Drawing.Imaging.ImageFormat]::Png)
            } finally {
                $graphics.Dispose()
                $bitmap.Dispose()
            }
        }
    } finally { $source.Dispose() }

    $manifest = Get-Content -LiteralPath 'store/AppxManifest.xml.template' -Raw -Encoding UTF8
    $values = @{
        Name = $identity.name
        Publisher = $identity.publisher
        PublisherDisplayName = $identity.publisherDisplayName
        Version = $version
        Architecture = $architecture
    }
    foreach ($key in $values.Keys) {
        $manifest = $manifest.Replace(('{{' + $key + '}}'), [Security.SecurityElement]::Escape([string]$values[$key]))
    }
    $null = [xml]$manifest
    [IO.File]::WriteAllText((Join-Path $stage 'AppxManifest.xml'), $manifest, [Text.UTF8Encoding]::new($false))
    $suffix = if ($Development) { '_DEV' } else { '' }
    $package = Join-Path $output ("Quadrevo_${version}_${architecture}${suffix}.msix")
    & $makeAppx pack /d $stage /p $package /o
    if ($LASTEXITCODE -ne 0) { throw 'MakeAppx não conseguiu gerar o pacote.' }
    Write-Host "Pacote MSIX gerado em $package"
    if ($Development) { Write-Warning 'Pacote de teste com identidade provisória. Não envie à Store.' }
} finally {
    Pop-Location
}
