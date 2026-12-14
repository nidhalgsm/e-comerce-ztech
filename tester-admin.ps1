# =====================================================================
# Z.TECH — Test rapide de l'API back-office (étape 2b)
# Lancement depuis le dossier ztech (avec « pnpm dev » qui tourne dans backend) :
#   powershell -ExecutionPolicy Bypass -File .\tester-admin.ps1
# Le script se connecte avec le compte gérant (via Supabase Auth),
# puis appelle quelques routes /api/admin et affiche le résultat.
# =====================================================================
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Read-EnvFile($path) {
  $vars = @{}
  if (-not (Test-Path $path)) { throw "Fichier introuvable : $path (lancez d'abord configurer.ps1)" }
  foreach ($line in Get-Content $path) {
    if ($line -match '^\s*([A-Z0-9_]+)=(.*)$') { $vars[$Matches[1]] = $Matches[2].Trim() }
  }
  return $vars
}

$front = Read-EnvFile (Join-Path $root 'frontend\.env.local')
$supabaseUrl = $front['NEXT_PUBLIC_SUPABASE_URL']
$anonKey = $front['NEXT_PUBLIC_SUPABASE_ANON_KEY']
$api = if ($front['NEXT_PUBLIC_API_URL']) { $front['NEXT_PUBLIC_API_URL'] } else { 'http://localhost:4000/api' }
if ($supabaseUrl -notmatch '^https://') { throw 'NEXT_PUBLIC_SUPABASE_URL manquant dans frontend\.env.local' }

Write-Host ''
Write-Host '=== Test API back-office Z.TECH ===' -ForegroundColor Yellow
$email = Read-Host 'E-mail du compte gerant'
$sec = Read-Host 'Mot de passe' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try { $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }

# 1. Connexion Supabase -> jeton
$login = Invoke-RestMethod -Method Post -Uri "$supabaseUrl/auth/v1/token?grant_type=password" `
  -Headers @{ apikey = $anonKey } -ContentType 'application/json' `
  -Body (@{ email = $email; password = $password } | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($login.access_token)" }
Write-Host '  OK  Connexion' -ForegroundColor Green

# 2. Appels de test
$tests = @(
  @{ name = 'Profil (/me)';            url = "$api/me" },
  @{ name = 'Tableau de bord';         url = "$api/admin/dashboard" },
  @{ name = 'Commandes';               url = "$api/admin/orders" },
  @{ name = 'Produits';                url = "$api/admin/products" },
  @{ name = 'Parametres';              url = "$api/admin/settings" },
  @{ name = 'Equipe';                  url = "$api/admin/team" }
)
foreach ($t in $tests) {
  try {
    $r = Invoke-RestMethod -Uri $t.url -Headers $headers
    $preview = ($r | ConvertTo-Json -Depth 3 -Compress)
    if ($preview.Length -gt 160) { $preview = $preview.Substring(0, 160) + '...' }
    Write-Host ("  OK  {0,-18} {1}" -f $t.name, $preview) -ForegroundColor Green
  } catch {
    $msg = $_.ErrorDetails.Message
    if (-not $msg) { $msg = $_.Exception.Message }
    Write-Host ("  ERR {0,-18} {1}" -f $t.name, $msg) -ForegroundColor Red
  }
}
Write-Host ''
Write-Host 'Termine. Envoyez une capture si une ligne est en rouge.' -ForegroundColor Yellow
