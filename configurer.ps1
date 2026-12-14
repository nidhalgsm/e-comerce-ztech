# =====================================================================
# Z.TECH — Configuration automatique des fichiers .env
# Lancement (depuis le dossier ztech) :
#   powershell -ExecutionPolicy Bypass -File .\configurer.ps1
# Le script pose 3 questions et écrit :
#   backend\.env  et  frontend\.env.local
# =====================================================================
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$utf8 = New-Object System.Text.UTF8Encoding $false

Write-Host ''
Write-Host '=== Configuration Z.TECH ===' -ForegroundColor Yellow
Write-Host 'Les valeurs se trouvent dans Supabase > Project Settings.' 
Write-Host ''

# 1. URL du projet
do {
  $url = (Read-Host '1/3  Project URL (ex. https://abcd1234.supabase.co)').Trim().TrimEnd('/')
  $okUrl = $url -match '^https://[a-z0-9]{10,40}\.supabase\.co$'
  if (-not $okUrl) { Write-Host '     Adresse invalide : elle doit ressembler a https://xxxxxxxx.supabase.co' -ForegroundColor Red }
} until ($okUrl)

# 2. Clé secrète (masquée à l'écran)
function Read-Secret($label) {
  $sec = Read-Host $label -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { return ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)).Trim() }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
do {
  $secret = Read-Secret '2/3  Secret key (sb_secret_... ou service_role eyJ...) [masquee]'
  $okSecret = ($secret -like 'sb_secret_*' -or $secret -like 'eyJ*') -and $secret.Length -ge 30
  if (-not $okSecret) { Write-Host '     Cle invalide : elle commence par sb_secret_ ou eyJ' -ForegroundColor Red }
} until ($okSecret)

# 3. Clé publique
do {
  $anon = (Read-Host '3/3  Publishable key (sb_publishable_... ou anon eyJ...)').Trim()
  $okAnon = ($anon -like 'sb_publishable_*' -or $anon -like 'eyJ*') -and $anon.Length -ge 30 -and $anon -ne $secret
  if (-not $okAnon) { Write-Host '     Cle invalide (ou identique a la cle secrete) : elle commence par sb_publishable_ ou eyJ' -ForegroundColor Red }
} until ($okAnon)

$notify = (Read-Host 'Facultatif : e-mail qui recoit les nouvelles commandes (Entree pour passer)').Trim()

function Write-Env($relPath, $template, $values) {
  $path = Join-Path $root $relPath
  $dir = Split-Path -Parent $path
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
  if (Test-Path $path) { Copy-Item $path "$path.bak" -Force }
  $text = [IO.File]::ReadAllText((Join-Path $root $template), $utf8)
  foreach ($k in $values.Keys) {
    $pattern = '(?m)^' + [regex]::Escape($k) + '=.*$'
    $text = [regex]::Replace($text, $pattern, { param($m) "$k=$($values[$k])" }.GetNewClosure())
  }
  [IO.File]::WriteAllText($path, $text, $utf8)
  Write-Host "  OK  $relPath" -ForegroundColor Green
}

Write-Host ''
Write-Env 'backend\.env' 'backend\.env.example' @{
  'SUPABASE_URL' = $url
  'SUPABASE_SERVICE_ROLE_KEY' = $secret
  'SHOP_NOTIFY_EMAIL' = $notify
}
Write-Env 'frontend\.env.local' 'frontend\.env.example' @{
  'NEXT_PUBLIC_SUPABASE_URL' = $url
  'NEXT_PUBLIC_SUPABASE_ANON_KEY' = $anon
}

Write-Host ''
Write-Host 'Termine. Etape suivante :' -ForegroundColor Yellow
Write-Host '  cd backend'
Write-Host '  pnpm dev'
Write-Host '  puis ouvrir http://localhost:4000/api/home'
