# Run from the repository in PowerShell. Input is masked and never written to disk.
$ErrorActionPreference = 'Stop'
function Read-PrivateValue([string]$Prompt) {
    $secure = Read-Host -Prompt $Prompt -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secure.Dispose() }
}
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $env:ADMIN_EMAIL = Read-PrivateValue 'Admin email for STAGING (hidden)'
    $choice = Read-Host 'Press Enter for a NEW password account, or type GOOGLE to promote your existing Google viewer on STAGING'
    if ($choice -ceq 'GOOGLE') {
        $env:CONFIRM_OWNER_EMAIL = Read-PrivateValue 'Repeat the exact address to grant this Google account admin privileges (hidden)'
        node --env-file=.env.local scripts/bootstrap-admin.mjs --target=staging --promote-existing
        if ($LASTEXITCODE -ne 0) { throw 'No promotion. Sign in with the verified Google address on staging first.' }
        Write-Host 'Sign in again with Google at http://localhost:3000/login and open /admin.'
        return
    }
    if ($choice) { throw 'Unrecognized option. No changes made.' }
    $password = Read-PrivateValue 'Choose a unique STAGING password (at least 12 characters)'
    if ($password -cne (Read-PrivateValue 'Repeat the same password')) { throw 'Passwords differ.' }
    if ($password.Length -lt 12 -or [Text.Encoding]::UTF8.GetByteCount($password) -gt 72) { throw 'Use 12 characters or more, up to 72 UTF-8 bytes.' }
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    $env:ADMIN_PASSWORD_HASH = $password | node -e "const value=require('fs').readFileSync(0,'utf8').replace(/\r?\n$/,'');process.stdout.write(require('bcryptjs').hashSync(value,12))"
    if ($LASTEXITCODE -ne 0) { throw 'Password hashing failed.' }
    node --env-file=.env.local scripts/bootstrap-admin.mjs --target=staging
    if ($LASTEXITCODE -ne 0) { throw 'No account created. Existing user addresses cannot be promoted automatically.' }
    Write-Host 'Open http://localhost:3000/admin/login on this computer.'
    if ($env:CARZBOT_CHECK_LOCAL_ADMIN -eq '1') {
        $password | node --env-file=.env.local scripts/check-local-admin.mjs
        if ($LASTEXITCODE -ne 0) { throw 'Account exists, login verification is incomplete.' }
    }
} finally {
    $password = $null
    Remove-Item Env:ADMIN_EMAIL,Env:ADMIN_PASSWORD_HASH,Env:CONFIRM_OWNER_EMAIL -ErrorAction SilentlyContinue
    Pop-Location
}
