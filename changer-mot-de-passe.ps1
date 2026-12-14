# =====================================================================
# Z.TECH — Changer le mot de passe d'un compte (gérant, employé ou client)
# Lancement depuis le dossier ztech :
#   powershell -ExecutionPolicy Bypass -File .\changer-mot-de-passe.ps1
# Utilise la clé secrète Supabase de backend\.env (API admin de Supabase Auth).
# Aucun e-mail n'est envoyé : le nouveau mot de passe est actif tout de suite.
# =====================================================================
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

# --- Lecture de backend\.env ---
$envPath = Join-Path $root 'backend\.env'
if (-not (Test-Path $envPath)) { throw "Fichier introuvable : $envPath (lancez d'abord configurer.ps1)" }
$vars = @{}
foreach ($line in Get-Content $envPath) {
  if ($line -match '^\s*([A-Z0-9_]+)=(.*)$') { $vars[$Matches[1]] = $Matches[2].Trim() }
}
$url = $vars['SUPABASE_URL']
$key = $vars['SUPABASE_SERVICE_ROLE_KEY']
if ($url -notmatch '^https://') { throw 'SUPABASE_URL invalide dans backend\.env' }
if (-not $key -or $key.StartsWith('<')) { throw 'SUPABASE_SERVICE_ROLE_KEY manquante dans backend\.env' }
$headers = @{ apikey = $key; Authorization = "Bearer $key" }

function Read-Secret($label) {
  $sec = Read-Host $label -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

Write-Host ''
Write-Host '=== Changer un mot de passe Z.TECH ===' -ForegroundColor Yellow

# --- 1. Trouver le compte par e-mail ---
$email = (Read-Host 'E-mail du compte').Trim().ToLower()
$user = $null
$page = 1
do {
  $res = Invoke-RestMethod -Uri "$url/auth/v1/admin/users?page=$page&per_page=200" -Headers $headers
  $user = $res.users | Where-Object { $_.email -and $_.email.ToLower() -eq $email } | Select-Object -First 1
  $page++
} while (-not $user -and $res.users.Count -eq 200)

if (-not $user) {
  Write-Host "Aucun compte avec l'e-mail $email." -ForegroundColor Red
  $all = Invoke-RestMethod -Uri "$url/auth/v1/admin/users?page=1&per_page=200" -Headers $headers
  if ($all.users.Count -gt 0) {
    Write-Host 'Comptes existants :'
    $all.users | ForEach-Object { Write-Host "  - $($_.email)" }
  } else {
    Write-Host '(Aucun compte dans ce projet Supabase : le compte gerant n a jamais ete cree ici.)' -ForegroundColor Yellow
  }
  $create = Read-Host "Creer le compte GERANT $email maintenant ? (O/N)"
  if ($create -notmatch '^[oOyY]') { exit 1 }

  do {
    $p1 = Read-Secret 'Mot de passe du nouveau compte (8 caracteres minimum) [masque]'
    $p2 = Read-Secret 'Retapez le mot de passe [masque]'
    $ok = ($p1.Length -ge 8) -and ($p1 -ceq $p2)
    if ($p1.Length -lt 8) { Write-Host '  Trop court : 8 caracteres minimum.' -ForegroundColor Red }
    elseif ($p1 -cne $p2) { Write-Host '  Les deux mots de passe sont differents.' -ForegroundColor Red }
  } until ($ok)

  $body = @{ email = $email; password = $p1; email_confirm = $true } | ConvertTo-Json
  $created = Invoke-RestMethod -Method Post -Uri "$url/auth/v1/admin/users" -Headers $headers `
    -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body))
  Write-Host "  OK  Compte cree : $($created.email)" -ForegroundColor Green

  $roleBody = @{ role = 'gerant' } | ConvertTo-Json
  Invoke-RestMethod -Method Patch -Uri "$url/rest/v1/profiles?id=eq.$($created.id)" `
    -Headers ($headers + @{ Prefer = 'return=minimal' }) -ContentType 'application/json' -Body $roleBody | Out-Null
  $check = Invoke-RestMethod -Uri "$url/rest/v1/profiles?id=eq.$($created.id)&select=role" -Headers $headers
  if ($check -and $check[0].role -eq 'gerant') {
    Write-Host '  OK  Role gerant attribue.' -ForegroundColor Green
  } else {
    Write-Host '  Le role n a pas pu etre verifie : dans Supabase > SQL Editor, lancez :' -ForegroundColor Red
    Write-Host "  update public.profiles set role = 'gerant' where email = '$email';"
  }
  Write-Host ''
  Write-Host 'Termine. Vous pouvez vous connecter avec ce compte.' -ForegroundColor Yellow
  exit 0
}

$prof = Invoke-RestMethod -Uri "$url/rest/v1/profiles?id=eq.$($user.id)&select=role,first_name,last_name" -Headers $headers
$role = if ($prof -and $prof[0].role) { $prof[0].role } else { 'inconnu' }
Write-Host "  Compte trouve : $($user.email) - role : $role" -ForegroundColor Green

# --- 2. Nouveau mot de passe (2 fois) ---
do {
  $p1 = Read-Secret 'Nouveau mot de passe (8 caracteres minimum) [masque]'
  $p2 = Read-Secret 'Retapez le mot de passe [masque]'
  $ok = ($p1.Length -ge 8) -and ($p1 -ceq $p2)
  if ($p1.Length -lt 8) { Write-Host '  Trop court : 8 caracteres minimum.' -ForegroundColor Red }
  elseif ($p1 -cne $p2) { Write-Host '  Les deux mots de passe sont differents.' -ForegroundColor Red }
} until ($ok)

$body = @{ password = $p1; email_confirm = $true } | ConvertTo-Json
Invoke-RestMethod -Method Put -Uri "$url/auth/v1/admin/users/$($user.id)" -Headers $headers `
  -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) | Out-Null
Write-Host '  OK  Mot de passe change.' -ForegroundColor Green

# --- 3. Rôle gérant (facultatif) ---
if ($role -ne 'gerant') {
  $answer = Read-Host 'Donner le role GERANT a ce compte ? (O/N)'
  if ($answer -match '^[oOyY]') {
    $roleBody = @{ role = 'gerant' } | ConvertTo-Json
    Invoke-RestMethod -Method Patch -Uri "$url/rest/v1/profiles?id=eq.$($user.id)" `
      -Headers ($headers + @{ Prefer = 'return=minimal' }) -ContentType 'application/json' -Body $roleBody | Out-Null
    Write-Host '  OK  Role gerant attribue.' -ForegroundColor Green
  }
}

Write-Host ''
Write-Host 'Termine. Vous pouvez vous connecter avec le nouveau mot de passe.' -ForegroundColor Yellow
