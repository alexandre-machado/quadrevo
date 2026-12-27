$ErrorActionPreference = 'Stop'
foreach ($name in @('TENANT_ID', 'SELLER_ID', 'CLIENT_ID', 'CLIENT_SECRET', 'PRODUCT_ID', 'PACKAGE_FILE')) {
    if (![Environment]::GetEnvironmentVariable($name)) { throw "Missing configuration: $name" }
}
$package = Join-Path (Resolve-Path release).Path $env:PACKAGE_FILE
if (!(Test-Path -LiteralPath $package -PathType Leaf)) { throw 'MSIX package not found.' }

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
    throw 'Publish the first version in Partner Center before enabling automatic updates.'
}
if ($app.pendingApplicationSubmission.id) {
    throw 'A submission is pending in Partner Center. Complete or review it before deploying.'
}

msstore reconfigure --tenantId $env:TENANT_ID --sellerId $env:SELLER_ID --clientId $env:CLIENT_ID --clientSecret $env:CLIENT_SECRET
if ($LASTEXITCODE -ne 0) { throw 'Partner Center authentication failed.' }
msstore publish $package -id $env:PRODUCT_ID --uploadTimeout 300
if ($LASTEXITCODE -ne 0) { throw 'The update could not be published.' }
