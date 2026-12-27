$ErrorActionPreference = 'Stop'
foreach ($name in @('TENANT_ID', 'SELLER_ID', 'CLIENT_ID', 'CLIENT_SECRET', 'PRODUCT_ID', 'PACKAGE_FILE')) {
    if (![Environment]::GetEnvironmentVariable($name)) { throw "Configuração ausente: $name" }
}
$package = Join-Path (Resolve-Path release).Path $env:PACKAGE_FILE
if (!(Test-Path -LiteralPath $package -PathType Leaf)) { throw 'Pacote MSIX não encontrado.' }

# Publishing with MSStore CLI can replace a pending draft. Check the Store first.
$token = Invoke-RestMethod -Method Post -Uri "https://login.microsoftonline.com/$env:TENANT_ID/oauth2/token" -Body @{
    grant_type = 'client_credentials'
    client_id = $env:CLIENT_ID
    client_secret = $env:CLIENT_SECRET
    resource = 'https://manage.devcenter.microsoft.com'
}
$headers = @{ Authorization = "Bearer $($token.access_token)" }
$app = Invoke-RestMethod -Method Get -Headers $headers -Uri "https://manage.devcenter.microsoft.com/v1.0/my/applications/$env:PRODUCT_ID"
if (!$app.lastPublishedApplicationSubmission.id) {
    throw 'Publique a primeira versão no Partner Center antes de ativar atualizações automáticas.'
}
if ($app.pendingApplicationSubmission.id) {
    throw 'Existe uma submissão pendente no Partner Center. Conclua ou revise essa submissão antes de executar o deploy.'
}

msstore reconfigure --tenantId $env:TENANT_ID --sellerId $env:SELLER_ID --clientId $env:CLIENT_ID --clientSecret $env:CLIENT_SECRET
if ($LASTEXITCODE -ne 0) { throw 'Falha na autenticação do Partner Center.' }
msstore publish $package -id $env:PRODUCT_ID --uploadTimeout 300
if ($LASTEXITCODE -ne 0) { throw 'Falha ao publicar a atualização.' }
