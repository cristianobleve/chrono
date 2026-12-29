param(
    [switch]$TrustCurrentUser,
    [string]$Subject = "CN=Chrono Local Development",
    [string]$OutDir = "dist\dev-cert"
)

$ErrorActionPreference = "Stop"

$existing = Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert |
    Where-Object { $_.Subject -eq $Subject -and $_.NotAfter -gt (Get-Date).AddDays(7) } |
    Sort-Object NotAfter -Descending |
    Select-Object -First 1

if (-not $existing) {
    $existing = New-SelfSignedCertificate `
        -Type CodeSigningCert `
        -Subject $Subject `
        -CertStoreLocation "Cert:\CurrentUser\My" `
        -KeyAlgorithm RSA `
        -KeyLength 2048 `
        -HashAlgorithm SHA256 `
        -NotAfter (Get-Date).AddYears(3)
    Write-Host "Created local Code Signing certificate: $($existing.Thumbprint)"
} else {
    Write-Host "Reusing existing Code Signing certificate: $($existing.Thumbprint)"
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$cerPath = Join-Path (Resolve-Path $OutDir) "chrono-local-dev.cer"
Export-Certificate -Cert $existing -FilePath $cerPath | Out-Null
Write-Host "Exported public certificate to: $cerPath"

if ($TrustCurrentUser) {
    Import-Certificate -FilePath $cerPath -CertStoreLocation "Cert:\CurrentUser\Root" | Out-Null
    Import-Certificate -FilePath $cerPath -CertStoreLocation "Cert:\CurrentUser\TrustedPublisher" | Out-Null
    Write-Host "Installed into CurrentUser\Root and CurrentUser\TrustedPublisher for local verification."
} else {
    Write-Host "Run with -TrustCurrentUser to trust this local development certificate on your user account."
}

Write-Host ""
Write-Host "Note: Self-signed certificates suppress Unknown Publisher prompts only on machines"
Write-Host "where chrono-local-dev.cer is trusted. Public distribution still requires an OV/EV"
Write-Host "Code Signing certificate or Microsoft Azure Trusted Signing."
Write-Host ""
Write-Host "Sign bundle builds with PowerShell:"
Write-Host "`$env:CHRONO_SIGN_THUMBPRINT = `"$($existing.Thumbprint)`""
Write-Host "node scripts/build-bundle.mjs"
