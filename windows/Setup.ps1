<#
  Butchies KI Studio – Setup-Assistent (Windows 10/11)
  1 Willkommen · 2 Systemprüfung · 3 Windows-Teil · 4 USB-Stick · 5 KI-Auswahl
  6 Stick/Zugangsdaten · 7 Online-Prüfung · 8 Stick erstellen · 9 Fertig (+ Mini-PC live verfolgen)

  * holt immer die neuesten Butchies-Dateien und den Modell-Katalog von GitHub
  * merkt sich Downloads (Offline-Modus für weitere Sticks)
  * KI-Autopilot: macht alles, was keine Entscheidung braucht, selbst – jederzeit abschaltbar
  * löscht einen Stick NUR nach ausdrücklicher Bestätigung
#>
param([switch]$Elevated, [switch]$NoSelfUpdate, [switch]$SelfTest)

$ErrorActionPreference = "Stop"
$Repo = "Butchies/Butchies-ki-studio"
$SetupVersion = "0.0.0"   # wird beim Bauen durch VERSION ersetzt
$SetupBuild = 0           # wird beim Bauen durch die Build-Nummer ersetzt
$ReleaseRef = "main"
$LogoPng = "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"
# Komplettes Paket (installer, server, Taskleiste) – wird beim Bauen der EXE eingefügt
$EmbeddedPayload = "__PAYLOAD__"

# --- Administratorrechte (für das Formatieren des Sticks) ---------------------------
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) {
  $self = if ($PSCommandPath) { $PSCommandPath } else { [Diagnostics.Process]::GetCurrentProcess().MainModule.FileName }
  if ($self -like "*.exe") { Start-Process $self -Verb RunAs -ArgumentList ("-Elevated" + $(if ($NoSelfUpdate) { " -NoSelfUpdate" } else { "" })) }
  else { Start-Process powershell.exe -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$self`" -Elevated" }
  exit
}

Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase, System.Windows.Forms, System.Net.Http
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# --- Selbst-Update: neuere Setup.exe von GitHub holen (sha256 geprüft, nie älter) ----
function VerTuple($v) { $n = @([regex]::Matches("$v", '\d+') | ForEach-Object { [int]$_.Value }); while ($n.Count -lt 3) { $n += 0 }; $n }
function VerNewerOrSame($a, $b) { $x = VerTuple $a; $y = VerTuple $b; for ($i = 0; $i -lt 3; $i++) { if ($x[$i] -ne $y[$i]) { return $x[$i] -gt $y[$i] } }; $true }
$selfExe = [Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
if (-not $SelfTest -and -not $NoSelfUpdate -and $SetupBuild -gt 0 -and $selfExe -like "*.exe" -and $selfExe -notlike "*powershell*") {
  try {
    $wc = New-Object Net.WebClient; $wc.Headers.Add("User-Agent", "ButchiesKISetup")
    $man = $wc.DownloadString("https://raw.githubusercontent.com/$Repo/refs/heads/main/download/update.json") | ConvertFrom-Json
    $newBuild = [int]("0" + $man.build)
    if ($newBuild -gt $SetupBuild -and (VerNewerOrSame $man.version $SetupVersion) -and $man.sha256) {
      $tmpExe = Join-Path $env:TEMP ("Butchies-KI-Setup-" + $newBuild + ".exe")
      $wc.DownloadFile("https://raw.githubusercontent.com/$Repo/refs/heads/main/download/Butchies-KI-Setup.exe", $tmpExe)
      $hash = (Get-FileHash $tmpExe -Algorithm SHA256).Hash.ToLowerInvariant()
      if ($hash -eq "$($man.sha256)".ToLowerInvariant()) {
        Start-Process $tmpExe -ArgumentList "-Elevated -NoSelfUpdate"
        exit
      }
      Remove-Item $tmpExe -Force -ErrorAction SilentlyContinue
    }
  } catch { }   # offline oder GitHub nicht erreichbar -> einfach mit dieser Version weiter
}

$Home2 = Join-Path $env:APPDATA "ButchiesKI"
$Cache = Join-Path $Home2 "cache"
New-Item -ItemType Directory -Force -Path $Home2, $Cache | Out-Null
$ScriptDir = if ($PSScriptRoot) { $PSScriptRoot } else { Split-Path -Parent ([Diagnostics.Process]::GetCurrentProcess().MainModule.FileName) }

# --- Gemeinsamer Zustand mit dem Hintergrund-Thread --------------------------------
$sync = [hashtable]::Synchronized(@{
  Ver = 0; Rows = (New-Object Collections.ArrayList); Percent = -1; PercentText = ""; Busy = $false; Done = ""; Error = ""
  Autopilot = $true; Log = (New-Object Collections.ArrayList)
  Repo = $Repo; ReleaseRef = $ReleaseRef; Cache = $Cache; Home = $Home2; ScriptDir = $ScriptDir; SetupVersion = $SetupVersion
  Latest = ""; LatestApp = ""; Catalog = $null; Embedded = $EmbeddedPayload; Disks = @(); Choice = @{}; Follow = $null; ExtractDir = ""
})

# =====================================================================================
# Hintergrund-Arbeiten (laufen in eigenem Thread, melden über $sync)
# =====================================================================================
$workerCode = {
param($sync, $task)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Net.Http
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$http = New-Object System.Net.Http.HttpClient
$http.Timeout = [TimeSpan]::FromHours(6)
$http.DefaultRequestHeaders.UserAgent.ParseAdd("ButchiesKISetup/$($sync.SetupVersion)")

function Ping { $sync.Ver++ }
function Log($t) { [void]$sync.Log.Add((Get-Date -Format "HH:mm:ss ") + $t); Ping }
function Row($key, $state, $title, $sub = "", $right = "", $action = "") {
  $r = $null
  foreach ($x in $sync.Rows) { if ($x.Key -eq $key) { $r = $x } }
  if (-not $r) { $r = @{ Key = $key }; [void]$sync.Rows.Add($r) }
  $r.State = $state; $r.Title = $title; $r.Sub = $sub; $r.Right = $right; $r.Action = $action; Ping
}
function Pct($p, $t) { $sync.Percent = [int][Math]::Max(0, [Math]::Min(100, $p)); if ($t) { $sync.PercentText = $t }; Ping }
function Versuch($name, [scriptblock]$sb) {
  $max = if ($sync.Autopilot) { 3 } else { 1 }
  for ($i = 1; $i -le $max; $i++) {
    try { return (& $sb) } catch {
      Log "$name – Versuch $i fehlgeschlagen: $($_.Exception.Message)"
      if ($i -eq $max) { throw }
      Start-Sleep -Seconds (3 * $i)
    }
  }
}
function GetText($url) { Versuch $url { $http.GetStringAsync($url).Result } }
function Download($url, $dest, $label, $pFrom, $pTo) {
  if (Test-Path $dest) { return }
  Versuch $label {
    $part = "$dest.part"
    $have = if (Test-Path $part) { (Get-Item $part).Length } else { 0 }
    $req = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Get, $url)
    if ($have -gt 0) { $req.Headers.Range = New-Object System.Net.Http.Headers.RangeHeaderValue($have, $null) }
    $resp = $http.SendAsync($req, [System.Net.Http.HttpCompletionOption]::ResponseHeadersRead).Result
    if (-not $resp.IsSuccessStatusCode) { throw "HTTP $([int]$resp.StatusCode)" }
    if ($have -gt 0 -and [int]$resp.StatusCode -ne 206) { $have = 0 }
    $len = $resp.Content.Headers.ContentLength
    $total = if ($len) { [double]$len + $have } else { 0 }
    $in = $resp.Content.ReadAsStreamAsync().Result
    $out = if ($have -gt 0) { [IO.File]::Open($part, "Append") } else { [IO.File]::Create($part) }
    $buf = New-Object byte[] (4MB); $done = $have; $sw = [Diagnostics.Stopwatch]::StartNew(); $last = 0
    try {
      while (($n = $in.Read($buf, 0, $buf.Length)) -gt 0) {
        $out.Write($buf, 0, $n); $done += $n
        if ($total -gt 0 -and $sw.ElapsedMilliseconds - $last -gt 400) {
          $last = $sw.ElapsedMilliseconds
          $speed = ($done - $have) / [Math]::Max(1, $sw.Elapsed.TotalSeconds)
          $rest = ($total - $done) / [Math]::Max(1, $speed)
          Row $label "spin" $label ("{0:N1} / {1:N1} GB" -f ($done / 1GB), ($total / 1GB)) ("{0:N0} MB/s · noch ca. {1}" -f ($speed / 1MB), $(if ($rest -gt 90) { "{0:N0} Min." -f ($rest / 60) } else { "{0:N0} s" -f $rest }))
          Pct ($pFrom + ($pTo - $pFrom) * $done / $total) $label
        }
      }
    } finally { $out.Close(); $in.Close() }
    Move-Item -Force $part $dest
  }
}

# ---------------------------------------------------------------- Aufgaben
switch ($task) {

"studio-auth" {
  $inputData = $sync.AuthInput
  $sync.AuthInput = $null
  $target = $sync.Choice.Host
  if (-not $target) { $target = "butchies-ki" }
  $handler = New-Object System.Net.Http.HttpClientHandler
  $handler.AllowAutoRedirect = $false
  $client = New-Object System.Net.Http.HttpClient -ArgumentList $handler
  $client.Timeout = [TimeSpan]::FromSeconds(8)
  $result = @{ Mode = $inputData.Mode; Error = "" }
  try {
    if ($inputData.Mode -ne "probe") {
      $path = switch ($inputData.Mode) { "setup" { "setup" } "reset" { "login/reset" } default { "login" } }
      $json = @{ password = $inputData.Password; pin = $inputData.Pin; code = $inputData.Code } | ConvertTo-Json -Compress
      $body = New-Object System.Net.Http.StringContent -ArgumentList $json, ([Text.Encoding]::UTF8), "application/json"
      $reply = $client.PostAsync("http://$target/api/$path", $body).GetAwaiter().GetResult()
      if (-not $reply.IsSuccessStatusCode) {
        $errorBody = $reply.Content.ReadAsStringAsync().GetAwaiter().GetResult() | ConvertFrom-Json
        throw $errorBody.error
      }
    }
    $state = $client.GetStringAsync("http://$target/api/state").GetAwaiter().GetResult() | ConvertFrom-Json
    if ($inputData.Mode -eq "probe") {
      if (-not $state.ok) { throw "Kein Studio-Server an dieser Adresse gefunden." }
      $result.Mode = if ($state.needs_password) { "setup" } else { "login" }
      $saved = Join-Path $sync.Home "passwort.dat"
      if ($result.Mode -eq "login" -and (Test-Path $saved)) {
        try {
          $secure = Get-Content $saved -Raw | ConvertTo-SecureString
          $credential = New-Object System.Net.NetworkCredential("", $secure)
          $json = @{ password = $credential.Password } | ConvertTo-Json -Compress
          $body = New-Object System.Net.Http.StringContent -ArgumentList $json, ([Text.Encoding]::UTF8), "application/json"
          $reply = $client.PostAsync("http://$target/api/login", $body).GetAwaiter().GetResult()
          if ($reply.IsSuccessStatusCode) {
            $state = $client.GetStringAsync("http://$target/api/state").GetAwaiter().GetResult() | ConvertFrom-Json
            $result.Success = [bool]$state.logged_in
          }
        } catch { $result.Success = $false }
      }
    } elseif (-not $state.logged_in) {
      throw "Die Studio-Sitzung konnte nicht bestätigt werden."
    } else {
      $pwFile = Join-Path $sync.Home "passwort.dat"
      if ($inputData.Remember) {
        ConvertTo-SecureString $inputData.Password -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -Path $pwFile
      } elseif (Test-Path $pwFile) { Remove-Item $pwFile -Force }
      $result.Success = $true
    }
  } catch { $result.Error = $_.Exception.Message }
  finally { $client.Dispose() }
  $sync.AuthResult = $result
  $sync.Done = "studio-auth"; Ping
}

"start" {
  try { $sync.Latest = (GetText "https://raw.githubusercontent.com/$($sync.Repo)/refs/heads/$($sync.ReleaseRef)/VERSION").Trim() } catch { $sync.Latest = "" }
  $sync.LatestApp = ""
  try { $sync.LatestApp = ((GetText "https://api.github.com/repos/$($sync.Repo)/releases/latest") | ConvertFrom-Json).tag_name -replace '^app-v','' } catch {}
  try {
    $cat = GetText "https://raw.githubusercontent.com/$($sync.Repo)/refs/heads/$($sync.ReleaseRef)/modelle.json"
    Set-Content -Path (Join-Path $sync.Cache "modelle.json") -Value $cat -Encoding UTF8
  } catch {}
  $f = Join-Path $sync.Cache "modelle.json"
  if (Test-Path $f) {
    $sync.Catalog = Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json
    # Jede Größen-Variante als eigene Zeile (ID "modell@nr"); Empfehlung für den Mini-PC (Ryzen 9 5900HX / 64 GB) markiert
    $flat = @()
    foreach ($m in $sync.Catalog.models) {
      if (-not $m.variants) { $flat += $m; continue }
      $i = 0
      foreach ($v in $m.variants) {
        $stars = if ($v.stars) { " " + ([string][char]0x2605 * [int]$v.stars) + ([string][char]0x2606 * (5 - [int]$v.stars)) } else { "" }
        $tag = if ($v.rec) { "Empfehlung für deinen Mini-PC · " } else { "" }
        $flat += [pscustomobject]@{
          id = "$($m.id)@$i"; name = "$($m.name) · $($v.label)$stars"; repo = $m.repo; pattern = $v.pattern
          size_gb = [double]$v.size_gb + [double]$(if ($m.mmproj_gb) { $m.mmproj_gb } else { 0 })
          desc = $tag + $m.desc + $(if ($v.speed) { " · ca. $($v.speed)" } else { "" })
          default = [bool]($m.default -and $v.rec); base = $m.id; mmproj = $m.mmproj
        }
        $i++
      }
    }
    $sync.Catalog.models = $flat
  }
  $sync.Done = "start"; Ping
}

"system" {
  $sync.Rows.Clear(); $ok = $true
  # [Environment]::OSVersion meldet in der EXE fälschlich Windows 8 (6.2) – deshalb aus der Registry lesen
  $cv = Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion"
  $major = [int]$cv.CurrentMajorVersionNumber; $bnum = [int]$cv.CurrentBuildNumber
  $build = $cv.DisplayVersion
  $name = if ($bnum -ge 22000) { "Windows 11" } else { "Windows 10" }
  if ($major -ge 10 -and $bnum -ge 17763 -and [Environment]::Is64BitOperatingSystem) { Row os ok "Windows 10 oder 11 (64 Bit)" "ab Windows 10 Version 1809" "$name $build" }
  else { Row os bad "Windows 10 oder 11 (64 Bit)" "Dieses Windows ist zu alt" "$name $build"; $ok = $false }
  Start-Sleep -Milliseconds 300
  Row admin ok "Administratorrechte" "nötig für das Formatieren des Sticks"
  Start-Sleep -Milliseconds 300
  $net = 0; try { $net = (Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full").Release } catch {}
  if ($PSVersionTable.PSVersion.Major -ge 5 -and $net -ge 461808) { Row ps ok "PowerShell 5.1 und .NET Framework 4.7.2+" "in Windows enthalten" }
  else { Row ps bad "PowerShell 5.1 und .NET Framework 4.7.2+" "Bitte Windows Update ausführen"; $ok = $false }
  Start-Sleep -Milliseconds 300
  $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($edge) { Row edge ok "Microsoft Edge" "für das Butchies-KI-Fenster und das Mikrofon" }
  else { Row edge info "Microsoft Edge" "nicht gefunden – die Oberfläche öffnet dann im Standard-Browser" "optional" }
  Start-Sleep -Milliseconds 300
  Row net spin "Internetverbindung" "GitHub, Ubuntu und Hugging Face"
  $reach = 0
  foreach ($u in "https://api.github.com", "https://releases.ubuntu.com/24.04/", "https://huggingface.co") {
    try { $r = $http.GetAsync($u).Result; if ($r.IsSuccessStatusCode -or [int]$r.StatusCode -lt 500) { $reach++ } } catch {}
  }
  if ($reach -eq 3) { Row net ok "Internetverbindung" "GitHub, Ubuntu und Hugging Face erreichbar" }
  elseif ((Get-ChildItem $sync.Cache -Filter *.iso -ErrorAction SilentlyContinue)) { Row net info "Internetverbindung" "nicht alles erreichbar – Offline-Modus mit gespeicherten Dateien" "offline" }
  else { Row net bad "Internetverbindung" "Ohne Internet und ohne gespeicherte Dateien geht es nicht weiter"; $ok = $false }
  $drive = (Get-Item $sync.Home).PSDrive.Name
  $free = (Get-PSDrive $drive).Free
  if ($free -ge 5GB) { Row disk ok "Freier Speicherplatz" "mind. 5 GB für Downloads" ("{0:N0} GB frei" -f ($free / 1GB)) }
  else { Row disk bad "Freier Speicherplatz" "mind. 5 GB nötig auf $($drive):" ("{0:N1} GB frei" -f ($free / 1GB)); $ok = $false }
  $amd = Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | Where-Object { $_.Name -match "AMD|Radeon" } | Select-Object -First 1
  if ($amd) { Row gpu info "AMD-Grafiktreiber" "optional – nur für den späteren Turbo-Modus" "$($amd.Name) · $($amd.DriverVersion)" "amd" }
  else { Row gpu info "AMD-Grafiktreiber" "optional – nur für den späteren Turbo-Modus" "nicht nötig" }
  $sync.Done = if ($ok) { "system-ok" } else { "system-fail" }; Ping
}

"windows" {
  $sync.Rows.Clear(); Pct 0 "Windows-Teil"
  $src = $sync.ExtractDir
  Row dir spin "Programmordner anlegen" $sync.Home
  New-Item -ItemType Directory -Force -Path $sync.Home | Out-Null
  Row dir ok "Programmordner anlegen" $sync.Home; Pct 15
  Row tray spin "Taskleisten-Programm »Butchies KI«" "Status-Symbol mit Auslastung"
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match 'Weck-Helfer\.ps1|Butchies-KI\.ps1' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Copy-Item -Force (Join-Path $src "windows\Butchies-KI.ps1") (Join-Path $sync.Home "Butchies-KI.ps1")
  $host2 = $sync.Choice.Host; if (-not $host2) { $host2 = "butchies-ki" }
  $tcfg = Join-Path $sync.Home "taskleiste.json"
  $oldConfig = if (Test-Path $tcfg) { try { Get-Content $tcfg -Raw | ConvertFrom-Json } catch {} }
  if (-not $oldConfig -or $oldConfig.host -ne $host2) {
    $legacyPassword = Join-Path $sync.Home "passwort.dat"
    if (Test-Path $legacyPassword) { Remove-Item $legacyPassword -Force }
    @{ host = $host2; mac = ""; ip = "" } | ConvertTo-Json | Set-Content $tcfg -Encoding UTF8
  }
  $originHost = $host2
  Row tray ok "Taskleisten-Programm »Butchies KI«" "Status-Symbol mit Auslastung"; Pct 35
  $ps1 = Join-Path $sync.Home "Butchies-KI.ps1"
  $protocol = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey("Software\Classes\butchies-ki-ssh")
  try {
    $protocol.SetValue("", "URL:Butchies KI Linux-Konsole")
    $protocol.SetValue("URL Protocol", "")
    $handler = $protocol.CreateSubKey("shell\open\command")
    try {
      $engine = Join-Path $PSHOME "powershell.exe"
      $handler.SetValue("", ('"{0}" -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "{1}" -ConsoleOnly' -f $engine, $ps1))
    } finally { $handler.Dispose() }
  } finally { $protocol.Dispose() }
  $sh = New-Object -ComObject WScript.Shell
  Copy-Item -Force (Join-Path $src "windows\logo.ico") (Join-Path $sync.Home "logo.ico") -ErrorAction SilentlyContinue
  # Alte Desktop-App (0.4.31–0.4.34) entfernen – die Oberfläche öffnet jetzt im Edge-Fenster
  $oldDesktop = Join-Path $sync.Home "desktop-app"
  Get-Process -Name "Butchies-KI-Studio" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  if (Test-Path $oldDesktop) { Remove-Item $oldDesktop -Recurse -Force -ErrorAction SilentlyContinue }
  $edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
  Row lnk spin "Desktop-Verknüpfung und Startmenü"
  $startMenu = Join-Path ([Environment]::GetFolderPath("Programs")) "Butchies KI"
  New-Item -ItemType Directory -Force -Path $startMenu | Out-Null
  foreach ($dir in @([Environment]::GetFolderPath("Desktop"), $startMenu)) {
    $l = $sh.CreateShortcut((Join-Path $dir "Butchies KI.lnk"))
    if ($edge) {
      $l.TargetPath = $edge
      $l.Arguments = "--app=http://localhost:8765/ --user-data-dir=`"$($sync.Home)\edge-profil`" --window-size=1400,900 --unsafely-treat-insecure-origin-as-secure=http://$host2,http://$host2.local"
    } else { $l.TargetPath = "http://localhost:8765/" }
    $ico = Join-Path $sync.Home "logo.ico"
    if (Test-Path $ico) { $l.IconLocation = "$ico,0" } elseif ($edge) { $l.IconLocation = "$edge,0" }
    $l.Save()
  }
  Row lnk ok "Desktop-Verknüpfung und Startmenü"; Pct 65
  Row auto spin "Mit Windows starten" "Autostart"
  $startup = [Environment]::GetFolderPath("Startup")
  foreach ($old in "Butchies KI Weck-Helfer.lnk") { $p = Join-Path $startup $old; if (Test-Path $p) { Remove-Item $p -Force } }
  $l = $sh.CreateShortcut((Join-Path $startup "Butchies KI.lnk"))
  $l.TargetPath = "powershell.exe"; $l.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$ps1`""; $l.WindowStyle = 7; $l.Save()
  Row auto ok "Mit Windows starten" "Autostart"; Pct 80
  Row unin spin "Eintrag in »Apps & Features«" "zum sauberen Deinstallieren"
  $un = Join-Path $sync.Home "Deinstallieren.ps1"
  @'
$ErrorActionPreference = "SilentlyContinue"
Add-Type -AssemblyName PresentationFramework
if ([Windows.MessageBox]::Show("Butchies KI (Taskleisten-Programm) von diesem PC entfernen?`nDer Mini-PC bleibt unverändert.", "Butchies KI deinstallieren", "YesNo", "Question") -ne "Yes") { exit }
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'Butchies-KI\.ps1' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Remove-Item (Join-Path ([Environment]::GetFolderPath("Startup")) "Butchies KI.lnk") -Force
Remove-Item (Join-Path ([Environment]::GetFolderPath("Desktop")) "Butchies KI.lnk") -Force
Remove-Item (Join-Path ([Environment]::GetFolderPath("Programs")) "Butchies KI") -Recurse -Force
Remove-Item "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\ButchiesKI" -Recurse -Force
Remove-Item "HKCU:\Software\Classes\butchies-ki-ssh" -Recurse -Force
Start-Sleep -Seconds 1
Remove-Item (Join-Path $env:APPDATA "ButchiesKI") -Recurse -Force
[Windows.MessageBox]::Show("Butchies KI wurde entfernt.", "Butchies KI") | Out-Null
'@ | Set-Content -Path $un -Encoding UTF8
  $k = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\ButchiesKI"
  New-Item -Path $k -Force | Out-Null
  Set-ItemProperty $k -Name DisplayName -Value "Butchies KI Studio (Taskleiste)"
  Set-ItemProperty $k -Name DisplayVersion -Value $sync.SetupVersion
  Set-ItemProperty $k -Name Publisher -Value "Butchies"
  Set-ItemProperty $k -Name UninstallString -Value "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$un`""
  Set-ItemProperty $k -Name NoModify -Value 1 -Type DWord
  Set-ItemProperty $k -Name NoRepair -Value 1 -Type DWord
  Row unin ok "Eintrag in »Apps & Features«" "zum sauberen Deinstallieren"; Pct 92
  # Neues Windows-Programm (Fenster + Taskleisten-Symbol) von GitHub holen und still installieren.
  # Klappt das nicht (offline), bleibt das bisherige Taskleisten-Programm aktiv.
  Row app spin "Windows-Programm »Butchies KI Studio«" "Fenster, Chat und Symbol unten rechts"
  $appExe = Join-Path $env:LOCALAPPDATA "Programs\Butchies KI Studio\Butchies-KI-Studio.exe"
  $appOk = $false
  $appLog = Join-Path $sync.Cache "windows-programm-install.log"
  # laufende alte Version sauber beenden (neue Programme kennen --quit), sonst hart
  if (Test-Path $appExe) { try { Start-Process -FilePath $appExe -ArgumentList "--quit" -Wait -WindowStyle Hidden -ErrorAction Stop } catch {} }
  Get-Process -Name "Butchies-KI-Studio" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  # alle Hilfsprogramme aus dem Programmordner (KI, Musik, Bilder) mit beenden
  Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.ExecutablePath -and $_.ExecutablePath -like ($sync.Home + "\*") -and $_.ProcessId -ne $PID } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match 'Butchies-KI\.ps1' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  for ($try = 1; $try -le 3 -and -not $appOk; $try++) {
    try {
      if ($try -gt 1) { Row app spin "Windows-Programm »Butchies KI Studio«" "Versuch $try von 3 …"; Start-Sleep -Seconds 3 }
      # steckt in der Setup.exe – nur falls nicht, aus dem Internet holen
      $appSetup = Join-Path $src "windows\Butchies-KI-Studio-Setup.exe"
      if (-not (Test-Path $appSetup)) {
        $appSetup = Join-Path $sync.Cache "Butchies-KI-Studio-Setup.exe"
        Invoke-WebRequest -UseBasicParsing "https://github.com/Butchies/Butchies-ki-studio/releases/latest/download/Butchies-KI-Studio-Setup.exe" -OutFile $appSetup -TimeoutSec 300
      }
      $p = Start-Process -FilePath $appSetup -ArgumentList "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /CLOSEAPPLICATIONS /NOSTART=1 /LOG=`"$appLog`" /TASKS=`"desktopicon,autostart`"" -PassThru -Wait
      $appOk = ($p.ExitCode -eq 0) -and (Test-Path $appExe)
      if (-not $appOk) { Add-Content -Path (Join-Path $sync.Cache "setup.log") -Value "Windows-Programm Versuch ${try}: Exitcode $($p.ExitCode)" }
    } catch { Add-Content -Path (Join-Path $sync.Cache "setup.log") -Value "Windows-Programm Versuch ${try}: $_" }
  }
  $sync.AppExe = if ($appOk) { $appExe } else { "" }
  if ($appOk) { Row app ok "Windows-Programm »Butchies KI Studio«" "installiert – Symbol unten rechts" }
  else { Row app info "Windows-Programm »Butchies KI Studio«" "konnte nicht installiert werden – bisheriges Taskleisten-Programm bleibt" }
  Pct 97
  if ($appOk) {
    Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue |
      Where-Object { $_.CommandLine -match 'Butchies-KI\.ps1' } |
      ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Remove-Item (Join-Path ([Environment]::GetFolderPath("Startup")) "Butchies KI.lnk") -Force -ErrorAction SilentlyContinue
    # über explorer.exe starten -> läuft NICHT als Administrator; zeigt nur das Symbol + Schnell-Fenster
    Start-Process explorer.exe -ArgumentList "`"$appExe`""
  } elseif (-not $sync.Choice.WindowsOnly) {
    Start-Process powershell.exe -WindowStyle Hidden -ArgumentList "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$ps1`" -MiniPC $host2"
  } else { $sync.StartTrayOnClose = $true }
  Pct 100 "Windows-Teil fertig"
  $sync.Done = "windows"; Ping
}

"payload" {
  # Neueste Butchies-Dateien von GitHub (Offline: letzter Stand im Cache, sonst neben dem Setup)
  $dir = Join-Path $sync.Cache ("butchies-studio-" + $sync.SetupVersion)
  $zip = "$dir.zip"
  if ($sync.Embedded -or $sync.Choice.WindowsOnly) {
    $localRoot = Split-Path $sync.ScriptDir -Parent
    if ($sync.Embedded -eq ("__PAY" + "LOAD__") -and (Test-Path (Join-Path $localRoot "windows\Butchies-KI.ps1"))) {
      $sync.ExtractDir = $localRoot; $sync.Done = "payload"; Ping; return
    }
    if ($sync.Embedded -and $sync.Embedded -ne ("__PAY" + "LOAD__")) {
      $tempDir = Join-Path $sync.Cache ("windows-" + $sync.SetupVersion)
      if (-not (Test-Path (Join-Path $tempDir "butchies-ki-studio\windows\Butchies-KI.ps1"))) {
        $tempZip = "$tempDir.zip"
        [IO.File]::WriteAllBytes($tempZip, [Convert]::FromBase64String($sync.Embedded))
        Expand-Archive -Path $tempZip -DestinationPath $tempDir -Force
      }
      $sync.ExtractDir = Join-Path $tempDir "butchies-ki-studio"; $sync.Done = "payload"; Ping; return
    }
  }
  try {
    $bytes = $http.GetByteArrayAsync("https://codeload.github.com/$($sync.Repo)/zip/refs/heads/$($sync.ReleaseRef)").Result
    [IO.File]::WriteAllBytes($zip, $bytes)
    if (Test-Path $dir) { Remove-Item $dir -Recurse -Force }
    Expand-Archive -Path $zip -DestinationPath $dir -Force
  } catch { Log "GitHub nicht erreichbar – nehme gespeicherten Stand" }
  if (-not (Test-Path $dir) -and $sync.Embedded -and $sync.Embedded -ne ("__PAY" + "LOAD__")) {
    Log "Nehme das in der Setup.exe enthaltene Paket"
    [IO.File]::WriteAllBytes($zip, [Convert]::FromBase64String($sync.Embedded))
    Expand-Archive -Path $zip -DestinationPath $dir -Force
  }
  $root = Get-ChildItem $dir -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path (Join-Path $_.FullName "server\server.py") } | Select-Object -First 1
  if ($root) { $sync.ExtractDir = $root.FullName }
  elseif (Test-Path (Join-Path (Split-Path $sync.ScriptDir -Parent) "server\server.py")) { $sync.ExtractDir = Split-Path $sync.ScriptDir -Parent }
  else { $sync.Error = "Butchies-Dateien nicht gefunden (kein Internet und kein gespeicherter Stand)." }
  $sync.Done = "payload"; Ping
}

"scan" {
  $list = @()
  foreach ($d in (Get-Disk | Where-Object { $_.BusType -eq "USB" -and $_.Size -ge 4GB -and -not $_.IsBoot -and -not $_.IsSystem })) {
    $info = @{ Number = $d.Number; Name = $d.FriendlyName; Size = $d.Size; Letter = ""; Butchies = $false; Version = ""; Ubuntu = ""; Models = $false }
    foreach ($p in (Get-Partition -DiskNumber $d.Number -ErrorAction SilentlyContinue)) {
      $v = $p | Get-Volume -ErrorAction SilentlyContinue
      if ($v.FileSystemLabel -eq "BUTCHIESKI" -and $p.DriveLetter) {
        $info.Letter = "$($p.DriveLetter):\"; $info.Butchies = $true
        $vf = Join-Path $info.Letter "butchies\VERSION"; if (Test-Path $vf) { $info.Version = (Get-Content $vf -Raw).Trim() } else { $info.Version = "älter als 0.4" }
        $di = Join-Path $info.Letter ".disk\info"; if (Test-Path $di) { $info.Ubuntu = (Get-Content $di -Raw).Trim() }
      }
      if ($v.FileSystemLabel -eq "BKIMODELLE") { $info.Models = $true }
      if (-not $info.Letter -and $p.DriveLetter) { $info.Letter = "$($p.DriveLetter):\" }
    }
    $list += $info
  }
  $sync.Disks = $list; $sync.Done = "scan"; Ping
}

"catalogsizes" {
  # Größe und Verfügbarkeit jedes Modells live bei Hugging Face prüfen
  if (-not $sync.Catalog) { $sync.Done = "catalogsizes"; Ping; return }
  foreach ($m in $sync.Catalog.models) {
    try {
      $j = (GetText "https://huggingface.co/api/models/$($m.repo)?blobs=true") | ConvertFrom-Json
      $f = $j.siblings | Where-Object { $_.rfilename -like "*$($m.pattern)" -and $_.rfilename -notmatch "/" -and $_.rfilename -notmatch "UD-" } | Sort-Object { $_.rfilename.Length } | Select-Object -First 1
      if ($f) { $m | Add-Member -Force NoteProperty live_gb ([Math]::Round($f.size / 1e9, 1)); $m | Add-Member -Force NoteProperty file $f.rfilename; $m | Add-Member -Force NoteProperty ok $true }
      else { $m | Add-Member -Force NoteProperty ok $false }
    } catch { $m | Add-Member -Force NoteProperty ok $null }
    Ping
  }
  $sync.Done = "catalogsizes"; Ping
}

"online" {
  $sync.Rows.Clear(); Pct 0 "Online-Prüfung"
  $c = $sync.Choice
  Row app spin "Butchies KI Studio" "GitHub: $($sync.Repo)"
  if (-not $sync.ExtractDir) { throw "Butchies-Dateien fehlen" }
  $ver = (Get-Content (Join-Path $sync.ExtractDir "VERSION") -Raw).Trim()
  Row app ok "Butchies KI Studio" "GitHub: $($sync.Repo)" "$ver ✓"; Pct 5
  Row iso spin "Ubuntu Server 24.04 – neueste Version suchen" "releases.ubuntu.com"
  $sumsFile = Join-Path $sync.Cache "SHA256SUMS"
  try { Set-Content $sumsFile (GetText "https://releases.ubuntu.com/24.04/SHA256SUMS") -Encoding ASCII } catch { Log "Ubuntu-Server nicht erreichbar – nehme gespeicherte Liste" }
  if (-not (Test-Path $sumsFile)) { throw "Ubuntu-Versionsliste nicht verfügbar (kein Internet?)" }
  $best = $null
  foreach ($line in (Get-Content $sumsFile)) {
    if ($line -match '^([0-9a-f]{64}) \*?(ubuntu-24\.04(\.(\d+))?-live-server-amd64\.iso)\s*$') {
      $n = if ($Matches[4]) { [int]$Matches[4] } else { 0 }
      if (-not $best -or $n -gt $best.N) { $best = @{ Hash = $Matches[1]; Name = $Matches[2]; N = $n } }
    }
  }
  if (-not $best) { throw "Keine passende Ubuntu-ISO gefunden" }
  $iso = Join-Path $sync.Cache $best.Name
  $c.Iso = $iso; $c.IsoName = $best.Name
  Row iso ok "Ubuntu Server – neueste Version" "releases.ubuntu.com" $best.Name; Pct 8
  if (Test-Path $iso) { Row dl ok "Ubuntu-ISO" "schon gespeichert (Offline-Modus)" }
  else { Download "https://releases.ubuntu.com/24.04/$($best.Name)" $iso "Ubuntu-ISO herunterladen" 8 60 }
  Row sum spin "Prüfsumme (SHA-256)" "Schutz vor beschädigten Downloads"
  $h = (Get-FileHash $iso -Algorithm SHA256).Hash.ToLower()
  if ($h -ne $best.Hash) { Remove-Item $iso -Force; Row sum bad "Prüfsumme (SHA-256)" "Download beschädigt – wird beim nächsten Versuch neu geladen"; throw "Prüfsumme der Ubuntu-ISO falsch" }
  Row sum ok "Prüfsumme (SHA-256)" "stimmt"; Pct 62
  if ($c.ModelsOnStick -and $c.Models.Count -gt 0) {
    $i = 0
    foreach ($m in $c.Models) {
      $i++
      $file = if ($m.file) { $m.file } else { $null }
      if (-not $file) {
        $j = (GetText "https://huggingface.co/api/models/$($m.repo)") | ConvertFrom-Json
        $file = ($j.siblings | Where-Object { $_.rfilename -like "*$($m.pattern)" -and $_.rfilename -notmatch "/" -and $_.rfilename -notmatch "UD-" } | Sort-Object { $_.rfilename.Length } | Select-Object -First 1).rfilename
      }
      $dest = Join-Path $sync.Cache $file
      Download "https://huggingface.co/$($m.repo)/resolve/main/$file" $dest "KI-Modell $($m.name)" (62 + 37 * ($i - 1) / $c.Models.Count) (62 + 37 * $i / $c.Models.Count)
      $baseId = if ($m.base) { $m.base } else { $m.id }
      $meta = @{ id = $baseId; name = ($m.name -replace ' · .*$', ''); repo = $m.repo }
      if ($m.mmproj) {
        # Bild-Teil (mmproj) gehört dazu – sonst kann die KI auf dem Stick-Mini-PC keine Bilder lesen
        $pname = if ($m.mmproj -like "mmproj*") { $m.mmproj } else { "mmproj-" + $m.mmproj }
        $pdest = Join-Path $sync.Cache $pname
        Download "https://huggingface.co/$($m.repo)/resolve/main/$($m.mmproj)" $pdest "Bild-Teil $($m.name)" (62 + 37 * ($i - 1) / $c.Models.Count) (62 + 37 * $i / $c.Models.Count)
        $meta.mmproj = $pname
        $m | Add-Member -Force NoteProperty localproj $pdest
      }
      $meta | ConvertTo-Json | Set-Content "$dest.json" -Encoding UTF8
      Row "m$i" ok "KI-Modell $($m.name)" "gespeichert – kommt mit auf den Stick"
      $m | Add-Member -Force NoteProperty localfile $dest
    }
  } else { Row mod info "KI-Modelle" "lädt der Mini-PC nach der Installation selbst" "später" }
  Pct 100 "Alles aktuell"
  $sync.Done = "online"; Ping
}

"create" {
  $sync.Rows.Clear(); Pct 0 "Stick erstellen"
  $c = $sync.Choice; $src = $sync.ExtractDir
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  function SchreibeLF($pfad, $text) { [IO.File]::WriteAllText($pfad, ($text -replace "`r`n", "`n"), $utf8) }
  $disk = Get-Disk -Number $c.Disk
  $usb = $null
  if ($c.Mode -eq "neu") {
    # --- Stick-Test (Lesen/Schreiben) vor dem Löschen ist nicht möglich – deshalb nach dem Formatieren
    Row fmt spin "Schnellformatierung" "Stick wird gelöscht und neu eingeteilt"
    # Formatieren mit diskpart (zuverlässiger als New-Partition bei USB-Sticks)
    $bootMB = if ($c.ModelsOnStick) { 8192 } else { [int][Math]::Min(($disk.Size / 1MB) - 16, 30720) }
    $dp = @("select disk $($c.Disk)", "attributes disk clear readonly noerr", "clean", "convert mbr",
            "create partition primary size=$bootMB", "format fs=fat32 quick label=BUTCHIESKI", "active", "assign")
    if ($c.ModelsOnStick) { $dp += @("create partition primary", "format fs=exfat quick label=BKIMODELLE", "assign") }
    $dpFile = Join-Path $env:TEMP "butchies-diskpart.txt"
    Set-Content -Path $dpFile -Value ($dp -join "`r`n") -Encoding ASCII
    $ok = $false
    for ($try = 1; $try -le 3 -and -not $ok; $try++) {
      $out = & diskpart.exe /s $dpFile 2>&1 | Out-String
      Log ("diskpart Versuch $try`r`n" + $out)
      Start-Sleep -Seconds 3
      Update-HostStorageCache -ErrorAction SilentlyContinue
      $v = Get-Partition -DiskNumber $c.Disk -ErrorAction SilentlyContinue | Get-Volume -ErrorAction SilentlyContinue | Where-Object { $_.FileSystemLabel -eq "BUTCHIESKI" -and $_.DriveLetter } | Select-Object -First 1
      if ($v) { $ok = $true } else { Start-Sleep -Seconds 3 }
    }
    Remove-Item $dpFile -Force -ErrorAction SilentlyContinue
    if (-not $ok) { throw "Formatieren fehlgeschlagen (siehe Protokoll). Stick abziehen, neu einstecken und erneut versuchen." }
    $usb = "$($v.DriveLetter):\"
    if ($c.ModelsOnStick) {
      $mv = Get-Partition -DiskNumber $c.Disk -ErrorAction SilentlyContinue | Get-Volume -ErrorAction SilentlyContinue | Where-Object { $_.FileSystemLabel -eq "BKIMODELLE" -and $_.DriveLetter } | Select-Object -First 1
      if (-not $mv) { throw "Bereich für KI-Modelle (exFAT) wurde nicht angelegt (siehe Protokoll)." }
      $c.ModelDrive = "$($mv.DriveLetter):\"
    }
    Row fmt ok "Schnellformatierung" "FAT32$(if ($c.ModelsOnStick) { ' + exFAT für KI-Modelle' }) · $usb"; Pct 5
  } else {
    $usb = $c.Letter
    Row fmt ok "Vorhandener Butchies-Stick" "wird nur abgeglichen, nicht gelöscht" $usb; Pct 5
  }
  # --- Stick-Test
  Row test spin "Stick-Test" "Schreiben und Lesen prüfen"
  $tf = Join-Path $usb "butchies-test.bin"
  $data = New-Object byte[] (32MB); (New-Object Random).NextBytes($data)
  [IO.File]::WriteAllBytes($tf, $data)
  $back = [IO.File]::ReadAllBytes($tf); Remove-Item $tf -Force
  $sha = [Security.Cryptography.SHA256]::Create()
  if ([BitConverter]::ToString($sha.ComputeHash($data)) -ne [BitConverter]::ToString($sha.ComputeHash($back))) { Row test bad "Stick-Test" "Gelesene Daten stimmen nicht – Stick defekt?"; throw "Stick-Test fehlgeschlagen" }
  Row test ok "Stick-Test" "32 MB geschrieben und fehlerfrei gelesen"; Pct 8
  # --- Ubuntu kopieren (bei Abgleich nur, wenn eine neuere ISO da ist)
  $needIso = $true
  if ($c.Mode -eq "abgleich" -and (Test-Path (Join-Path $usb "butchies\iso.txt"))) {
    $needIso = ((Get-Content (Join-Path $usb "butchies\iso.txt") -Raw).Trim() -ne $c.IsoName)
  }
  if ($needIso) {
    if ($c.Mode -eq "abgleich") { Get-ChildItem $usb -Force | Where-Object { $_.Name -notin @("butchies-protokoll", "System Volume Information") } | Remove-Item -Recurse -Force }
    Row iso spin "Ubuntu-Dateien kopieren" $c.IsoName
    $img = Mount-DiskImage -ImagePath $c.Iso -PassThru; Start-Sleep -Seconds 2
    $isoDrive = "$(($img | Get-Volume).DriveLetter):\"
    try {
      $files = @(Get-ChildItem -Path $isoDrive -Recurse -Force -File)
      $total = ($files | Measure-Object -Property Length -Sum).Sum; $done = 0
      foreach ($f in $files) {
        $dst = Join-Path $usb $f.FullName.Substring($isoDrive.Length)
        $d2 = Split-Path -Parent $dst; if (-not (Test-Path $d2)) { New-Item -ItemType Directory -Force -Path $d2 | Out-Null }
        Copy-Item -LiteralPath $f.FullName -Destination $dst -Force
        $done += $f.Length
        Row iso spin "Ubuntu-Dateien kopieren" ("{0:N1} / {1:N1} GB" -f ($done / 1GB), ($total / 1GB)) ([IO.Path]::GetFileName($f.Name))
        Pct (8 + 62 * $done / $total) "Ubuntu auf den Stick kopieren"
      }
    } finally { Dismount-DiskImage -ImagePath $c.Iso | Out-Null }
    Get-ChildItem -Path $usb -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object { try { $_.Attributes = $_.Attributes -band (-bnot [IO.FileAttributes]::ReadOnly) } catch {} }
    $grub = Join-Path $usb "boot\grub\grub.cfg"
    $g = [IO.File]::ReadAllText($grub)
    $g = [regex]::Replace($g, 'set timeout=\d+', 'set timeout=5')
    $rx = New-Object Text.RegularExpressions.Regex('(linux\s+/casper/vmlinuz)(\s+)(---)')
    if (-not $rx.IsMatch($g)) { throw "Startzeile in grub.cfg nicht gefunden – unbekannte ISO-Version" }
    $g = $rx.Replace($g, '$1 autoinstall $3', 1)
    $g = $g.Replace('menuentry "Try or Install Ubuntu Server"', 'menuentry "Butchies KI Studio installieren (automatisch)"')
    SchreibeLF $grub $g
    Row iso ok "Ubuntu-Dateien kopieren" $c.IsoName
  } else { Row iso ok "Ubuntu-Dateien" "schon aktuell – nichts zu kopieren" $c.IsoName }
  Pct 72
  # --- Butchies-Dateien und Einstellungen
  Row bki spin "Automatische Installation einbauen" "Startmenü, Sicherheitsprüfung, Butchies-Dateien"
  $payload = Join-Path $usb "butchies"
  if (Test-Path $payload) { Remove-Item $payload -Recurse -Force }
  $textExt = @(".sh", ".py", ".yaml", ".yml", ".service", ".timer", ".html", ".js", ".css", ".json", ".md", ".txt")
  foreach ($sub in "installer", "server") {
    $von = Join-Path $src $sub
    Get-ChildItem -Path $von -Recurse -Force -File | ForEach-Object {
      $dst = Join-Path (Join-Path $payload $sub) $_.FullName.Substring($von.Length).TrimStart("\")
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $dst) | Out-Null
      if ($textExt -contains $_.Extension.ToLower()) { SchreibeLF $dst ([IO.File]::ReadAllText($_.FullName, $utf8)) }
      else { Copy-Item -LiteralPath $_.FullName -Destination $dst -Force }
    }
  }
  SchreibeLF (Join-Path $usb "autoinstall.yaml") ([IO.File]::ReadAllText((Join-Path $src "installer\autoinstall.yaml"), $utf8))
  function Q($s) { "'" + ($s -replace "'", "'\''") + "'" }
  $ids = ($c.Models | Where-Object { $_.id -notlike "custom*" } | ForEach-Object { $_.id }) -join ","
  $cfg = "# Butchies KI Studio – Einstellungen für die Installation`n# Das Passwort wird nach der Installation automatisch vom Stick gelöscht.`n" +
         "BKI_HOSTNAME=$(Q $c.Host)`nBKI_USERNAME=$(Q $c.User)`nBKI_PASSWORD=$(Q $c.Password)`n" +
         "BKI_MODELS=$(Q $ids)`nBKI_CUSTOM_MODELS=$(Q ($c.Custom -join ' '))`nBKI_EXTENSIONS=$(Q ($c.Extensions -join ','))`n"
  SchreibeLF (Join-Path $payload "config.env") $cfg
  $c.Password = $null
  SchreibeLF (Join-Path $payload "VERSION") ((Get-Content (Join-Path $src "VERSION") -Raw).Trim())
  SchreibeLF (Join-Path $payload "iso.txt") $c.IsoName
  Row bki ok "Automatische Installation einbauen" "Butchies $((Get-Content (Join-Path $src 'VERSION') -Raw).Trim()) · $($c.Host) · $($c.User)"; Pct 78
  # --- KI-Modelle auf den Stick
  if ($c.ModelsOnStick) {
    $md = if ($c.ModelDrive) { $c.ModelDrive } else { $d = Get-Volume -FileSystemLabel "BKIMODELLE" -ErrorAction SilentlyContinue; if ($d) { "$($d.DriveLetter):\" } }
    if (-not $md) { throw "Bereich BKIMODELLE auf dem Stick fehlt – bitte Stick neu erstellen statt abgleichen" }
    New-Item -ItemType Directory -Force -Path (Join-Path $md "models") | Out-Null
    $i = 0
    foreach ($m in $c.Models) {
      $i++
      if (-not $m.localfile) { continue }
      $dst = Join-Path $md ("models\" + [IO.Path]::GetFileName($m.localfile))
      if (-not (Test-Path $dst) -or (Get-Item $dst).Length -ne (Get-Item $m.localfile).Length) {
        Row "mc$i" spin "KI-Modell $($m.name) kopieren" ("{0:N1} GB" -f ((Get-Item $m.localfile).Length / 1GB))
        Copy-Item $m.localfile $dst -Force
        Copy-Item "$($m.localfile).json" "$dst.json" -Force
      }
      if ($m.localproj) {
        $pd = Join-Path $md ("models\" + [IO.Path]::GetFileName($m.localproj))
        if (-not (Test-Path $pd) -or (Get-Item $pd).Length -ne (Get-Item $m.localproj).Length) { Copy-Item $m.localproj $pd -Force }
      }
      Row "mc$i" ok "KI-Modell $($m.name)" "liegt auf dem Stick"
      Pct (78 + 14 * $i / $c.Models.Count) "KI-Modelle kopieren"
    }
  }
  # --- Abschlussprüfung
  Row chk spin "Abschlussprüfung" "jede Datei auf dem Stick wird nachgelesen"
  $bad = 0
  foreach ($f in (Get-ChildItem (Join-Path $usb "butchies") -Recurse -File)) { try { [void][IO.File]::ReadAllBytes($f.FullName) } catch { $bad++ } }
  foreach ($must in "autoinstall.yaml", "boot\grub\grub.cfg", "casper\vmlinuz", "butchies\installer\early.sh", "butchies\config.env") { if (-not (Test-Path (Join-Path $usb $must))) { $bad++ } }
  if ($bad -gt 0) { Row chk bad "Abschlussprüfung" "$bad Datei(en) fehlerhaft"; throw "Abschlussprüfung fehlgeschlagen" }
  Row chk ok "Abschlussprüfung" "alle Dateien in Ordnung"
  Pct 100 "Stick ist fertig"
  $sync.Done = "create"; Ping
}

"follow" {
  # Installation des Mini-PCs live mitverfolgen
  $h = $sync.Choice.Host; if (-not $h) { $h = "butchies-ki" }
  $phase = "setup"
  while (-not $sync.StopFollow) {
    $t = $null
    try {
      if ($phase -eq "setup") {
        $t = (GetText "http://butchies-ki-setup.local/status.json") | ConvertFrom-Json
        $sync.Follow = @{ Phase = "Installation"; Percent = [int]$t.percent; Text = $t.text; State = $t.state }
        if ($t.state -eq "fertig" -or $t.percent -ge 99) { $phase = "ki" }
      } else {
        $t = (GetText "http://${h}/api/state") | ConvertFrom-Json
        $j = $t.job
        if ($j.running) { $sync.Follow = @{ Phase = "Ersteinrichtung (KI laden)"; Percent = [int]$j.percent; Text = $j.text; State = "running" } }
        else { $sync.Follow = @{ Phase = "Fertig"; Percent = 100; Text = "Mini-PC ist bereit: http://$h"; State = "fertig" } }
      }
    } catch {
      if (-not $sync.Follow) { $sync.Follow = @{ Phase = "Warte auf Mini-PC"; Percent = 0; Text = "Mini-PC einschalten – er meldet sich hier, sobald die Installation läuft."; State = "wait" } }
      elseif ($phase -eq "ki" -and $sync.Follow.Phase -ne "Fertig") { $sync.Follow = @{ Phase = "Neustart"; Percent = 100; Text = "Mini-PC startet neu …"; State = "running" } }
    }
    Ping
    Start-Sleep -Seconds 3
  }
}
}
}

function Starte($task) {
  $sync.Busy = $true; $sync.Error = ""; $sync.Done = ""
  $rs = [runspacefactory]::CreateRunspace(); $rs.ApartmentState = "STA"; $rs.Open()
  $ps = [powershell]::Create(); $ps.Runspace = $rs
  [void]$ps.AddScript({
    param($sync, $task, $code)
    try { & ([scriptblock]::Create($code)) $sync $task }
    catch { $sync.Error = $_.Exception.Message; [void]$sync.Log.Add("FEHLER: " + $_.Exception.Message) }
    finally { $sync.Busy = $false; $sync.Ver++ }
  }).AddArgument($sync).AddArgument($task).AddArgument($workerCode.ToString())
  [void]$ps.BeginInvoke()
}

# =====================================================================================
# Oberfläche (WPF, Windows-11-Stil hell)
# =====================================================================================
$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="Butchies KI Studio – Einrichtung" Width="1000" Height="680" ResizeMode="CanMinimize" WindowStartupLocation="CenterScreen"
        Background="#F3F8FE" FontFamily="Segoe UI Variable Text, Segoe UI" FontSize="13" Foreground="#1A1A1A">
  <Window.Resources>
    <SolidColorBrush x:Key="Acc" Color="#0067C0"/>
    <Style x:Key="Btn" TargetType="Button">
      <Setter Property="Height" Value="36"/><Setter Property="MinWidth" Value="110"/><Setter Property="Padding" Value="18,0"/><Setter Property="FontWeight" Value="SemiBold"/><Setter Property="Foreground" Value="#14253D"/>
      <Setter Property="Background" Value="#FFFFFF"/><Setter Property="BorderBrush" Value="#D6E4F5"/><Setter Property="Cursor" Value="Hand"/>
      <Setter Property="Template"><Setter.Value><ControlTemplate TargetType="Button">
        <Border x:Name="b" CornerRadius="10" Background="{TemplateBinding Background}" BorderBrush="{TemplateBinding BorderBrush}" BorderThickness="1" Padding="{TemplateBinding Padding}">
          <ContentPresenter HorizontalAlignment="Center" VerticalAlignment="Center"/></Border>
        <ControlTemplate.Triggers>
          <Trigger Property="IsMouseOver" Value="True"><Setter TargetName="b" Property="Opacity" Value="0.86"/></Trigger>
          <Trigger Property="IsEnabled" Value="False"><Setter TargetName="b" Property="Opacity" Value="0.45"/></Trigger>
        </ControlTemplate.Triggers></ControlTemplate></Setter.Value></Setter>
    </Style>
    <Style x:Key="Primary" TargetType="Button" BasedOn="{StaticResource Btn}">
      <Setter Property="Background"><Setter.Value><LinearGradientBrush StartPoint="0,0" EndPoint="1,1"><GradientStop Color="#0067C0" Offset="0"/><GradientStop Color="#38A5F5" Offset="1"/></LinearGradientBrush></Setter.Value></Setter><Setter Property="BorderBrush" Value="#0067C0"/><Setter Property="Foreground" Value="White"/><Setter Property="FontWeight" Value="SemiBold"/>
    </Style>
    <Style TargetType="TextBox"><Setter Property="Height" Value="32"/><Setter Property="Padding" Value="8,5"/><Setter Property="BorderBrush" Value="#C9DCF2"/><Setter Property="BorderThickness" Value="1,1,1,2"/><Setter Property="Background" Value="#FFFFFF"/></Style>
    <Style TargetType="PasswordBox"><Setter Property="Height" Value="32"/><Setter Property="Padding" Value="8,5"/><Setter Property="BorderBrush" Value="#C9DCF2"/><Setter Property="BorderThickness" Value="1,1,1,2"/><Setter Property="Background" Value="#FFFFFF"/></Style>
    <Style x:Key="Card" TargetType="Border"><Setter Property="Background" Value="White"/><Setter Property="BorderBrush" Value="#DCE8F6"/><Setter Property="BorderThickness" Value="1"/><Setter Property="CornerRadius" Value="12"/><Setter Property="Padding" Value="14,11"/></Style>
  </Window.Resources>
  <Grid>
    <Grid.RowDefinitions><RowDefinition Height="48"/><RowDefinition/><RowDefinition Height="64"/></Grid.RowDefinitions>
    <Grid.ColumnDefinitions><ColumnDefinition Width="230"/><ColumnDefinition/></Grid.ColumnDefinitions>

    <!-- Kopfzeile -->
    <Border Grid.ColumnSpan="2" Background="#FFFFFF" BorderBrush="#E3EDF8" BorderThickness="0,0,0,1">
      <DockPanel Margin="16,0">
        <StackPanel Orientation="Horizontal" VerticalAlignment="Center">
          <Viewbox Width="26" Height="26"><Canvas Width="100" Height="100"><Rectangle Canvas.Left="4" Canvas.Top="4" Width="92" Height="92" RadiusX="22" RadiusY="22" Fill="#0067C0"/><Path Data="M33,24 H53 C63,24 69,29 69,37 C69,42 66,46 62,47 C68,48 72,53 72,59 C72,68 65,74 54,74 H33 Z" Stroke="White" StrokeThickness="8" StrokeLineJoin="Round"/><Ellipse Canvas.Left="72.5" Canvas.Top="16.5" Width="11" Height="11" Fill="#9FD8FF"/><Line X1="69" Y1="31" X2="75" Y2="25" Stroke="#9FD8FF" StrokeThickness="3.5" StrokeStartLineCap="Round" StrokeEndLineCap="Round"/></Canvas></Viewbox>
          <TextBlock Text="Butchies KI Studio – Einrichtung" Margin="10,0,0,0" VerticalAlignment="Center" FontWeight="SemiBold"/>
          <TextBlock x:Name="VerText" Margin="10,0,0,0" VerticalAlignment="Center" Foreground="#5B6F88"/>
        </StackPanel>
      </DockPanel>
    </Border>

    <!-- Schritte links -->
    <Border Grid.Row="1" BorderBrush="#E3EDF8" BorderThickness="0,0,1,0">
      <Border.Background><LinearGradientBrush StartPoint="0,0" EndPoint="0,1"><GradientStop Color="#FFFFFF" Offset="0"/><GradientStop Color="#EAF4FF" Offset="1"/></LinearGradientBrush></Border.Background>
      <DockPanel>
        <Border DockPanel.Dock="Bottom" x:Name="AutoPill" CornerRadius="12" Background="#E5F1FB" BorderBrush="#C9DCF2" BorderThickness="1" Padding="12,10" Margin="14,0,14,16" Cursor="Hand">
            <StackPanel Orientation="Horizontal">
              <Ellipse x:Name="AutoDot" Width="8" Height="8" Fill="#0067C0" Margin="0,0,8,0" VerticalAlignment="Center"/>
              <TextBlock Text="KI-Autopilot" FontWeight="SemiBold" Foreground="#003E73" VerticalAlignment="Center" Margin="0,0,10,0"/>
              <CheckBox x:Name="AutoToggle" IsChecked="True" VerticalAlignment="Center" ToolTip="Ausschalten: Du machst jeden Schritt selbst"/>
            </StackPanel>
          </Border>
        <StackPanel DockPanel.Dock="Top" Margin="20,18,10,6"><TextBlock FontSize="15" FontWeight="Bold" Foreground="#14253D"><Run Text="Butchies "/><Run Text="KI" Foreground="#0067C0"/><Run Text=" Studio"/></TextBlock><TextBlock Text="Einrichtung" Foreground="#5B6F88" FontSize="12"/></StackPanel>
        <StackPanel x:Name="StepList" Margin="16,8,10,0"/>
      </DockPanel>
    </Border>

    <!-- Seiten -->
    <Grid Grid.Row="1" Grid.Column="1" Margin="28,22,28,10">
      <!-- 1 Willkommen -->
      <StackPanel x:Name="PgWelcome" VerticalAlignment="Center" HorizontalAlignment="Center">
        <Grid Width="120" Height="120" HorizontalAlignment="Center">
          <Border x:Name="Logo" Width="112" Height="112" Background="Transparent">
            <Border.RenderTransform><TranslateTransform/></Border.RenderTransform>
            <Border.Effect><DropShadowEffect Color="#0067C0" BlurRadius="30" ShadowDepth="0" Opacity="0.45"/></Border.Effect>
            <Viewbox Width="112" Height="112"><Canvas Width="100" Height="100"><Rectangle Canvas.Left="4" Canvas.Top="4" Width="92" Height="92" RadiusX="22" RadiusY="22" Fill="#0067C0"/><Path Data="M33,24 H53 C63,24 69,29 69,37 C69,42 66,46 62,47 C68,48 72,53 72,59 C72,68 65,74 54,74 H33 Z" Stroke="White" StrokeThickness="8" StrokeLineJoin="Round"/><Ellipse Canvas.Left="72.5" Canvas.Top="16.5" Width="11" Height="11" Fill="#9FD8FF"/><Line X1="69" Y1="31" X2="75" Y2="25" Stroke="#9FD8FF" StrokeThickness="3.5" StrokeStartLineCap="Round" StrokeEndLineCap="Round"/></Canvas></Viewbox>
          </Border>
        </Grid>
        <TextBlock Text="Willkommen bei Butchies KI Studio" FontSize="26" FontWeight="SemiBold" HorizontalAlignment="Center" Margin="0,18,0,6"/>
        <TextBlock TextWrapping="Wrap" TextAlignment="Center" MaxWidth="500" Foreground="#5B6F88" Text="Deine eigene KI – offline auf deinem Mini-PC. Ich richte in ein paar Schritten alles für dich ein."/>
        <UniformGrid Columns="3" Margin="0,16,0,4" Width="560">
          <Border Style="{StaticResource Card}" Margin="4"><StackPanel><TextBlock Text="Windows-Programm" FontWeight="SemiBold" Foreground="#0067C0"/><TextBlock Text="Chat, Cockpit und Symbol unten rechts" TextWrapping="Wrap" Foreground="#5B6F88" FontSize="12"/></StackPanel></Border>
          <Border Style="{StaticResource Card}" Margin="4"><StackPanel><TextBlock Text="USB-Stick" FontWeight="SemiBold" Foreground="#0067C0"/><TextBlock Text="Mini-PC installiert sich danach ganz allein" TextWrapping="Wrap" Foreground="#5B6F88" FontSize="12"/></StackPanel></Border>
          <Border Style="{StaticResource Card}" Margin="4"><StackPanel><TextBlock Text="Deine KIs" FontWeight="SemiBold" Foreground="#0067C0"/><TextBlock Text="mit Empfehlung passend zur Hardware" TextWrapping="Wrap" Foreground="#5B6F88" FontSize="12"/></StackPanel></Border>
        </UniformGrid>
        <RadioButton x:Name="ExistingServer" GroupName="InstallMode" IsChecked="True" Content="Vorhandenen Linux-Server verbinden" Margin="0,18,0,8"/>
        <TextBox x:Name="ExistingHost" Text="butchies-ki" AutomationProperties.Name="Servername oder IPv4-Adresse" ToolTip="Servername oder IPv4-Adresse"/>
        <RadioButton x:Name="NewServer" GroupName="InstallMode" Content="Linux-Server per USB-Stick neu einrichten" Margin="0,12,0,0"/>
        <TextBlock x:Name="WelcomeInfo" HorizontalAlignment="Center" Margin="0,14,0,0" Foreground="#0F6B0F"/>
      </StackPanel>

      <!-- Allgemeine Fortschritts-Seite -->
      <DockPanel x:Name="PgRows" Visibility="Collapsed">
        <StackPanel DockPanel.Dock="Top">
          <TextBlock x:Name="RowsTitle" FontSize="22" FontWeight="SemiBold"/>
          <TextBlock x:Name="RowsSub" Foreground="#5B6F88" Margin="0,2,0,12" TextWrapping="Wrap"/>
          <Border x:Name="BigBox" Style="{StaticResource Card}" Margin="0,0,0,10" Visibility="Collapsed">
            <StackPanel>
              <DockPanel><TextBlock DockPanel.Dock="Right" x:Name="BigPct" FontSize="26" FontWeight="SemiBold" Foreground="#0067C0"/><TextBlock x:Name="BigText" FontWeight="SemiBold" VerticalAlignment="Center"/></DockPanel>
              <UniformGrid x:Name="Blocks" Columns="20" Height="12" Margin="0,8,0,0"/>
            </StackPanel>
          </Border>
        </StackPanel>
        <Border DockPanel.Dock="Bottom" x:Name="KiCard" Background="#E5F1FB" BorderBrush="#B7D6F0" BorderThickness="1" CornerRadius="12" Padding="12,9" Margin="0,8,0,0">
          <DockPanel>
            <Button DockPanel.Dock="Right" x:Name="KiSelf" Content="Selbst machen" Style="{StaticResource Btn}" MinWidth="0" Height="28" VerticalAlignment="Top"/>
            <StackPanel><TextBlock Text="KI-Autopilot" FontWeight="SemiBold" Foreground="#003E73"/><TextBlock x:Name="KiText" TextWrapping="Wrap" Foreground="#3B3B3B"/></StackPanel>
          </DockPanel>
        </Border>
        <ScrollViewer VerticalScrollBarVisibility="Auto"><StackPanel x:Name="Rows"/></ScrollViewer>
      </DockPanel>

      <!-- 4 USB-Frage -->
      <StackPanel x:Name="PgUsb" Visibility="Collapsed">
        <TextBlock Text="Hast du schon einen Butchies-Stick?" FontSize="22" FontWeight="SemiBold"/>
        <TextBlock Foreground="#5B6F88" Margin="0,2,0,14" TextWrapping="Wrap" Text="Auch ein vorhandener Stick wird eingesteckt – ich gleiche ihn mit den Neuerungen ab. Ein neuer Stick wird nur nach deiner Bestätigung gelöscht."/>
        <UniformGrid Columns="2">
          <RadioButton x:Name="RbHave" GroupName="u" Margin="0,0,6,0" Padding="10"><StackPanel><TextBlock Text="Ja – Stick abgleichen" FontSize="15" FontWeight="SemiBold"/><TextBlock TextWrapping="Wrap" Foreground="#5B6F88" Text="Version, Ubuntu und Butchies-Dateien prüfen, nur Geändertes erneuern."/></StackPanel></RadioButton>
          <RadioButton x:Name="RbNew" GroupName="u" Margin="6,0,0,0" Padding="10" IsChecked="True"><StackPanel><TextBlock Text="Nein – neuen Stick erstellen" FontSize="15" FontWeight="SemiBold"/><TextBlock TextWrapping="Wrap" Foreground="#5B6F88" Text="Stick mit mind. 4 GB (für KI-Modelle auf dem Stick: 32 GB)."/></StackPanel></RadioButton>
        </UniformGrid>
        <TextBlock Text="Gefundene USB-Sticks:" Margin="0,16,0,6" FontWeight="SemiBold"/>
        <ListBox x:Name="DiskList" Height="140" BorderBrush="#DCE8F6"/>
        <StackPanel Orientation="Horizontal" Margin="0,8,0,0"><Button x:Name="BtnRescan" Content="Neu suchen" Style="{StaticResource Btn}"/><TextBlock x:Name="UsbInfo" Margin="12,0,0,0" VerticalAlignment="Center" Foreground="#5B6F88"/></StackPanel>
      </StackPanel>

      <!-- 5 KI-Auswahl -->
      <DockPanel x:Name="PgKi" Visibility="Collapsed">
        <StackPanel DockPanel.Dock="Top">
          <TextBlock Text="Welche KI soll drauf?" FontSize="22" FontWeight="SemiBold"/>
          <TextBlock Foreground="#5B6F88" Margin="0,2,0,6" Text="Du entscheidest. Mehrere gleichzeitig gehen – wechseln kannst du später jederzeit."/>
          <Border Background="#DFF6DD" CornerRadius="10" Padding="10,3" HorizontalAlignment="Left" Margin="0,0,0,8"><TextBlock x:Name="KiListInfo" Foreground="#0F6B0F" FontSize="12"/></Border>
        </StackPanel>
        <StackPanel DockPanel.Dock="Bottom">
          <DockPanel Margin="0,6,0,6"><Button DockPanel.Dock="Right" x:Name="BtnCustom" Content="Hinzufügen" Style="{StaticResource Btn}" MinWidth="0" Margin="8,0,0,0"/><TextBox x:Name="CustomUrl" ToolTip="Hugging-Face-Link zu einer .gguf-Datei"/></DockPanel>
          <UniformGrid Columns="2">
            <RadioButton x:Name="RbLater" GroupName="m" IsChecked="True" Margin="0,0,6,0"><StackPanel><TextBlock Text="Mini-PC lädt selbst" FontWeight="SemiBold"/><TextBlock Foreground="#5B6F88" Text="nach der Installation · Stick ab 4 GB"/></StackPanel></RadioButton>
            <RadioButton x:Name="RbStick" GroupName="m" Margin="6,0,0,0"><StackPanel><TextBlock Text="Gleich mit auf den Stick" FontWeight="SemiBold"/><TextBlock Foreground="#5B6F88" Text="komplett offline · neuer Stick ab 32 GB"/></StackPanel></RadioButton>
          </UniformGrid>
          <TextBlock x:Name="KiSum" HorizontalAlignment="Right" Foreground="#5B6F88" Margin="0,6,0,0"/>
        </StackPanel>
        <ScrollViewer VerticalScrollBarVisibility="Auto"><StackPanel x:Name="KiList"/></ScrollViewer>
      </DockPanel>

      <!-- 6 Zugangsdaten / Bestätigung -->
      <StackPanel x:Name="PgStick" Visibility="Collapsed">
        <TextBlock x:Name="StickTitle" FontSize="22" FontWeight="SemiBold"/>
        <TextBlock x:Name="StickSub" Foreground="#5B6F88" Margin="0,2,0,12" TextWrapping="Wrap"/>
        <Grid>
          <Grid.ColumnDefinitions><ColumnDefinition/><ColumnDefinition Width="10"/><ColumnDefinition/><ColumnDefinition Width="10"/><ColumnDefinition/></Grid.ColumnDefinitions>
          <StackPanel><TextBlock Text="Name im Heimnetz" Foreground="#5B6F88" Margin="0,0,0,4"/><TextBox x:Name="TbHost" Text="butchies-ki"/></StackPanel>
          <StackPanel Grid.Column="2"><TextBlock Text="Benutzer (Linux/SSH)" Foreground="#5B6F88" Margin="0,0,0,4"/><TextBox x:Name="TbUser" Text="butchies"/></StackPanel>
          <StackPanel Grid.Column="4"><TextBlock Text="Passwort für Oberfläche + SSH (mind. 8 Zeichen)" Foreground="#5B6F88" Margin="0,0,0,4"/><PasswordBox x:Name="Pw1"/></StackPanel>
        </Grid>
        <StackPanel Orientation="Horizontal" Margin="0,8,0,0"><TextBlock Text="Passwort wiederholen:" Foreground="#5B6F88" VerticalAlignment="Center" Margin="0,0,8,0"/><PasswordBox x:Name="Pw2" Width="220"/></StackPanel>
        <Border Margin="0,12,0,0" Background="#E5F1FB" BorderBrush="#C9DCF2" BorderThickness="1" CornerRadius="12" Padding="14,10">
          <StackPanel>
            <TextBlock Text="Tipp: feste IP-Adresse (empfohlen)" FontWeight="SemiBold" Foreground="#003E73"/>
            <TextBlock TextWrapping="Wrap" Foreground="#14253D" Margin="0,3,0,0" Text="Nach der Installation in der FRITZ!Box: Heimnetz → Netzwerk → butchies-ki → Bearbeiten → „Diesem Netzwerkgerät immer die gleiche IPv4-Adresse zuweisen“ anhaken. Das Programm nutzt dann immer 192.168.178.86 und findet den Mini-PC auch wieder, falls sich die Adresse doch ändert."/>
          </StackPanel>
        </Border>
        <Border x:Name="WarnBox" Margin="0,16,0,0" Background="#FDE7E9" BorderBrush="#F1BBBC" BorderThickness="1" CornerRadius="8" Padding="14,10">
          <StackPanel>
            <TextBlock x:Name="WarnTitle" FontWeight="SemiBold"/>
            <TextBlock Foreground="#5C2B2B" Text="Fotos, Dokumente und andere Daten auf diesem Stick gehen verloren." Margin="0,2,0,8"/>
            <CheckBox x:Name="CbConfirm" Content="Ich habe verstanden – Stick löschen"/>
          </StackPanel>
        </Border>
        <TextBlock x:Name="StickErr" Foreground="#C42B1C" Margin="0,10,0,0" TextWrapping="Wrap"/>
      </StackPanel>

      <!-- 9 Fertig -->
      <StackPanel x:Name="PgDone" Visibility="Collapsed">
        <StackPanel Orientation="Horizontal">
          <Grid Width="84" Height="84"><Ellipse Fill="#DFF6DD"/><Path Data="M 22,44 L 36,58 L 62,28" Stroke="#0F7B0F" StrokeThickness="6" StrokeStartLineCap="Round" StrokeEndLineCap="Round" StrokeLineJoin="Round"/></Grid>
          <StackPanel Margin="18,0,0,0" VerticalAlignment="Center"><TextBlock Text="Alles bereit!" FontSize="24" FontWeight="SemiBold"/>
            <TextBlock TextWrapping="Wrap" MaxWidth="460" Foreground="#5B6F88" Text="Windows ist eingerichtet und der Stick ist fertig und geprüft. Das Butchies-KI-Symbol sitzt unten rechts in der Taskleiste."/></StackPanel>
        </StackPanel>
        <Border Style="{StaticResource Card}" Margin="0,16,0,0"><TextBlock TextWrapping="Wrap" LineHeight="22" Text="1. Stick und LAN-Kabel in den Mini-PC stecken (SSD eingebaut – sie wird komplett gelöscht)&#x0a;2. Mini-PC einschalten – er installiert sich selbst&#x0a;3. Hier siehst du den Fortschritt live – das Fenster darf offen bleiben"/></Border>
        <Border Style="{StaticResource Card}" Margin="0,10,0,0">
          <StackPanel>
            <DockPanel><TextBlock DockPanel.Dock="Right" x:Name="FPct" FontSize="22" FontWeight="SemiBold" Foreground="#0067C0"/><TextBlock x:Name="FPhase" FontWeight="SemiBold" VerticalAlignment="Center" Text="Mini-PC live"/></DockPanel>
            <UniformGrid x:Name="FBlocks" Columns="20" Height="10" Margin="0,8,0,6"/>
            <TextBlock x:Name="FText" Foreground="#5B6F88" TextWrapping="Wrap"/>
          </StackPanel>
        </Border>
      </StackPanel>
    </Grid>

    <!-- Fußzeile -->
    <Border x:Name="StudioGate" Grid.Row="1" Grid.ColumnSpan="2" Background="#EAF4FF" Visibility="Collapsed">
      <ScrollViewer VerticalScrollBarVisibility="Auto">
        <Border Width="440" HorizontalAlignment="Center" VerticalAlignment="Center" Margin="24" Padding="28,22"
                Background="White" BorderBrush="#CBDFF2" BorderThickness="1" CornerRadius="8">
          <StackPanel>
            <StackPanel Orientation="Horizontal">
              <Image x:Name="StudioLogo" Width="32" Height="32" Margin="0,0,10,0"/>
              <TextBlock Text="Butchies KI Studio" FontSize="20" FontWeight="SemiBold" Foreground="#14253D" VerticalAlignment="Center"/>
              <TextBlock Text="Offline" Foreground="#0067C0" Margin="10,0,0,0" VerticalAlignment="Center"/>
            </StackPanel>
            <Border Height="1" Margin="0,14" Background="#CBDFF2"/>
            <TextBlock x:Name="StudioTitle" Text="Anmelden" FontSize="26" FontWeight="SemiBold" Foreground="#14253D"/>
            <TextBlock x:Name="StudioHint" Foreground="#455A72" TextWrapping="Wrap" Margin="0,5,0,14"/>
            <StackPanel x:Name="StudioRecovery" Visibility="Collapsed">
              <TextBlock Text="sudo python3 /opt/butchies-ki/server.py --recovery-code" TextWrapping="Wrap"/>
              <TextBlock Text="Einmalcode" Margin="0,8,0,3"/>
              <TextBox x:Name="StudioCode" AutomationProperties.Name="Einmalcode"/>
              <TextBlock Text="Rücksetz-PIN (0000)" Margin="0,8,0,3"/>
              <PasswordBox x:Name="StudioPin" MaxLength="4" AutomationProperties.Name="Rücksetz-PIN"/>
            </StackPanel>
            <StackPanel x:Name="StudioFields">
              <TextBlock x:Name="StudioPasswordLabel" Text="Passwort" Margin="0,8,0,3"/>
              <PasswordBox x:Name="StudioPassword" AutomationProperties.Name="Studio-Passwort"/>
              <StackPanel x:Name="StudioRepeatPanel" Visibility="Collapsed">
                <TextBlock Text="Passwort wiederholen" Margin="0,8,0,3"/>
                <PasswordBox x:Name="StudioRepeat" AutomationProperties.Name="Passwort wiederholen"/>
              </StackPanel>
            </StackPanel>
            <TextBlock x:Name="StudioError" Foreground="#A52222" TextWrapping="Wrap" Margin="0,8,0,4"/>
            <CheckBox x:Name="StudioRemember" Content="Automatisch in der Taskleisten-App anmelden" Margin="0,0,0,10"/>
            <Button x:Name="StudioSubmit" Content="Anmelden" IsDefault="True" Style="{StaticResource Primary}"/>
            <Button x:Name="StudioSwitch" Content="Passwort zurücksetzen" Foreground="#0067C0"
                    Cursor="Hand" Background="Transparent" BorderThickness="0" Margin="0,8,0,0"/>
          </StackPanel>
        </Border>
      </ScrollViewer>
    </Border>
    <Border Grid.Row="2" Grid.ColumnSpan="2" Background="#FFFFFF" BorderBrush="#E3EDF8" BorderThickness="0,1,0,0">
      <DockPanel Margin="20,0">
        <TextBlock x:Name="ErrText" Foreground="#C42B1C" VerticalAlignment="Center" TextWrapping="Wrap" MaxWidth="440"/>
        <StackPanel Orientation="Horizontal" HorizontalAlignment="Right" VerticalAlignment="Center">
          <Button x:Name="BtnLog" Content="Protokoll" Style="{StaticResource Btn}" MinWidth="0" Margin="0,0,8,0"/>
          <Button x:Name="BtnBack" Content="Zurück" Style="{StaticResource Btn}" Margin="0,0,8,0"/>
          <Button x:Name="BtnNext" Content="Los geht's" Style="{StaticResource Primary}"/>
        </StackPanel>
      </DockPanel>
    </Border>
  </Grid>
</Window>
'@

$w = [Windows.Markup.XamlReader]::Parse($xaml)
try { $w.Icon = [Windows.Media.Imaging.BitmapFrame]::Create([IO.MemoryStream]::new([Convert]::FromBase64String($LogoPng))) } catch {}
$ui = @{}
foreach ($n in "AutoPill", "AutoDot", "AutoToggle", "VerText", "StepList", "PgWelcome", "Logo", "WelcomeInfo", "ExistingServer", "ExistingHost", "PgRows", "RowsTitle", "RowsSub", "BigBox", "BigPct", "BigText", "Blocks", "KiCard", "KiSelf", "KiText", "Rows",
  "PgUsb", "RbHave", "RbNew", "DiskList", "BtnRescan", "UsbInfo", "PgKi", "KiListInfo", "BtnCustom", "CustomUrl", "RbLater", "RbStick", "KiSum", "KiList",
  "PgStick", "StickTitle", "StickSub", "TbHost", "TbUser", "Pw1", "Pw2", "WarnBox", "WarnTitle", "CbConfirm", "StickErr", "PgDone", "FPct", "FPhase", "FBlocks", "FText",
  "StudioGate", "StudioLogo", "StudioTitle", "StudioHint", "StudioRecovery", "StudioFields", "StudioPasswordLabel",
  "StudioPassword", "StudioRepeatPanel", "StudioRepeat", "StudioPin", "StudioCode", "StudioError", "StudioRemember", "StudioSubmit", "StudioSwitch",
  "ErrText", "BtnLog", "BtnBack", "BtnNext") { $ui[$n] = $w.FindName($n) }

$ui.StudioLogo.Source = $w.Icon

function StudioMode($mode) {
  $script:studioMode = $mode
  $ui.StudioGate.Visibility = "Visible"
  $hasFields = $mode -in "login", "setup", "reset"
  $ui.StudioRemember.Visibility = if ($hasFields) { "Visible" } else { "Collapsed" }
  $ui.StudioFields.Visibility = if ($hasFields) { "Visible" } else { "Collapsed" }
  $ui.StudioRepeatPanel.Visibility = if ($mode -in "setup", "reset") { "Visible" } else { "Collapsed" }
  $ui.StudioRecovery.Visibility = if ($mode -eq "reset") { "Visible" } else { "Collapsed" }
  $ui.StudioSwitch.Visibility = if ($mode -in "login", "reset") { "Visible" } else { "Collapsed" }
  $ui.StudioSwitch.Content = if ($mode -eq "reset") { "Zurück zur Anmeldung" } else { "Passwort zurücksetzen" }
  $ui.StudioTitle.Text = switch ($mode) {
    "setup" { "Ersteinrichtung" }
    "reset" { "Passwort zurücksetzen" }
    "success" { "Erfolgreich angemeldet" }
    default { "Anmelden" }
  }
  $ui.StudioHint.Text = switch ($mode) {
    "setup" { "Lege dein Studio-Passwort fest. Mindestens 4 Zeichen." }
    "reset" { "Erzeuge auf dem Linux-Server einen Einmalcode und lege ein neues Passwort fest." }
    "success" { "Die Verbindung mit deinem Studio wurde bestätigt." }
    "probe" { "Der Installer prüft die Verbindung zum Studio-Server." }
    default { "Gib dein Passwort ein (das gleiche wie im Installer)." }
  }
  $ui.StudioPasswordLabel.Text = if ($mode -eq "login") { "Passwort" } else { "Neues Passwort" }
  $ui.StudioSubmit.Content = switch ($mode) {
    "probe" { "Erneut verbinden" }
    "success" { "Fertig" }
    "login" { "Anmelden" }
    default { "Passwort festlegen" }
  }
  $ui.StudioError.Text = ""
  $ui.StudioPassword.Clear(); $ui.StudioRepeat.Clear(); $ui.StudioPin.Clear(); $ui.StudioCode.Clear()
  if ($hasFields) { [void]$ui.StudioPassword.Focus() }
}

function StudioRequest($inputData) {
  $ui.StudioSubmit.IsEnabled = $false
  $ui.StudioSwitch.IsEnabled = $false
  $ui.StudioError.Text = ""
  $sync.AuthInput = $inputData
  Starte "studio-auth"
}

function StudioStart {
  $ui.BtnNext.IsEnabled = $false
  $ui.BtnBack.IsEnabled = $false
  StudioMode "probe"
  StudioRequest @{ Mode = "probe" }
}

$ui.StudioSwitch.Add_Click({
  StudioMode $(if ($script:studioMode -eq "reset") { "login" } else { "reset" })
})
$ui.StudioSubmit.Add_Click({
  $mode = $script:studioMode
  if ($mode -eq "success") { $w.Close(); return }
  if ($mode -eq "probe") { StudioRequest @{ Mode = "probe" }; return }
  $pw = $ui.StudioPassword.Password
  if ($pw.Length -lt 4) { $ui.StudioError.Text = "Mindestens 4 Zeichen eingeben."; return }
  if ($mode -in "setup", "reset" -and $pw -cne $ui.StudioRepeat.Password) {
    $ui.StudioError.Text = "Die Passwörter sind nicht gleich."; return
  }
  if ($mode -eq "reset" -and ($ui.StudioPin.Password -cne "0000" -or -not $ui.StudioCode.Text.Trim())) {
    $ui.StudioError.Text = "Einmalcode und Rücksetz-PIN 0000 eingeben."; return
  }
  StudioRequest @{ Mode = $mode; Password = $pw; Remember = [bool]$ui.StudioRemember.IsChecked; Code = $ui.StudioCode.Text.Trim(); Pin = $ui.StudioPin.Password }
  $ui.StudioPassword.Clear(); $ui.StudioRepeat.Clear()
})

function Brush($c) { (New-Object Windows.Media.BrushConverter).ConvertFromString($c) }
foreach ($g in $ui.Blocks, $ui.FBlocks) { for ($i = 0; $i -lt 20; $i++) { $r = New-Object Windows.Shapes.Rectangle; $r.Margin = "1.5,0"; $r.RadiusX = 2; $r.RadiusY = 2; $r.Fill = Brush "#DCE8F6"; [void]$g.Children.Add($r) } }
function SetBlocks($grid, $p) { $on = [Math]::Floor($p / 5); for ($i = 0; $i -lt 20; $i++) { $grid.Children[$i].Fill = if ($i -lt $on) { Brush "#0067C0" } else { Brush "#DCE8F6" } } }

# Logo schweben lassen
$fa = New-Object Windows.Media.Animation.DoubleAnimation(0, -8, [TimeSpan]::FromMilliseconds(1500))
$fa.AutoReverse = $true; $fa.RepeatBehavior = [Windows.Media.Animation.RepeatBehavior]::Forever
$fa.EasingFunction = New-Object Windows.Media.Animation.SineEase
$ui.Logo.RenderTransform.BeginAnimation([Windows.Media.TranslateTransform]::YProperty, $fa)

$Steps = @("Willkommen", "Systemprüfung", "Windows-Teil", "USB-Stick", "KI-Auswahl", "Zugangsdaten", "Online-Prüfung", "Stick erstellen", "Fertig")
$script:step = 0
$script:selfMode = @{}

function ZeigeSchritte {
  $ui.StepList.Children.Clear()
  for ($i = 0; $i -lt $Steps.Count; $i++) {
    $sp = New-Object Windows.Controls.StackPanel; $sp.Orientation = "Horizontal"; $sp.Margin = "0,0,0,12"
    $b = New-Object Windows.Controls.Border; $b.Width = 24; $b.Height = 24; $b.CornerRadius = 12
    $t = New-Object Windows.Controls.TextBlock; $t.HorizontalAlignment = "Center"; $t.VerticalAlignment = "Center"; $t.FontSize = 11
    if ($i -lt $script:step) { $b.Background = Brush "#DFF6DD"; $t.Text = [string][char]0x2713; $t.Foreground = Brush "#0F7B0F"; $t.FontWeight = "Bold" }
    elseif ($i -eq $script:step) { $b.Background = New-Object Windows.Media.LinearGradientBrush ([Windows.Media.Color]::FromRgb(0,0x67,0xC0)), ([Windows.Media.Color]::FromRgb(0x38,0xA5,0xF5)), 45; $t.Text = "$($i + 1)"; $t.Foreground = Brush "White"; $t.FontWeight = "Bold"
      $b.Effect = New-Object Windows.Media.Effects.DropShadowEffect -Property @{ Color = [Windows.Media.Color]::FromRgb(0, 103, 192); BlurRadius = 12; ShadowDepth = 0; Opacity = 0.6 } }
    else { $b.BorderBrush = Brush "#C4C4C4"; $b.BorderThickness = 1; $t.Text = "$($i + 1)"; $t.Foreground = Brush "#5B6F88" }
    $b.Child = $t
    $l = New-Object Windows.Controls.TextBlock; $l.Text = $Steps[$i]; $l.Margin = "10,0,0,0"; $l.VerticalAlignment = "Center"
    if ($i -eq $script:step) { $l.FontWeight = "SemiBold" } else { $l.Foreground = Brush "#5B6F88" }
    [void]$sp.Children.Add($b); [void]$sp.Children.Add($l); [void]$ui.StepList.Children.Add($sp)
  }
}

function Seite($name) {
  foreach ($p in "PgWelcome", "PgRows", "PgUsb", "PgKi", "PgStick", "PgDone") { $ui[$p].Visibility = if ($p -eq $name) { "Visible" } else { "Collapsed" } }
  $fade = New-Object Windows.Media.Animation.DoubleAnimation(0, 1, [TimeSpan]::FromMilliseconds(350))
  $ui[$name].BeginAnimation([Windows.UIElement]::OpacityProperty, $fade)
  ZeigeSchritte
}
function RowsSeite($title, $sub, $ki, $big) {
  $sync.Rows.Clear(); $sync.Percent = -1; $ui.Rows.Children.Clear()
  $ui.RowsTitle.Text = $title; $ui.RowsSub.Text = $sub; $ui.KiText.Text = $ki
  $ui.BigBox.Visibility = if ($big) { "Visible" } else { "Collapsed" }
  $ui.KiCard.Visibility = if ($sync.Autopilot) { "Visible" } else { "Collapsed" }
  Seite "PgRows"
}

# --- Zeilen zeichnen (mit drehendem Kreis, Häkchen, Einblenden) ---------------------
$script:rowCache = @{}
function ZeichneZeilen {
  foreach ($r in @($sync.Rows)) {
    $key = $r.Key
    if (-not $script:rowCache.ContainsKey($key)) {
      $card = New-Object Windows.Controls.Border; $card.Style = $w.Resources["Card"]; $card.Margin = "0,0,0,6"
      $dp = New-Object Windows.Controls.DockPanel
      $icon = New-Object Windows.Controls.Grid; $icon.Width = 20; $icon.Height = 20; $icon.Margin = "0,0,12,0"; [Windows.Controls.DockPanel]::SetDock($icon, "Left")
      $right = New-Object Windows.Controls.TextBlock; $right.Foreground = Brush "#5B6F88"; $right.VerticalAlignment = "Center"; $right.Margin = "10,0,0,0"; [Windows.Controls.DockPanel]::SetDock($right, "Right")
      $sp = New-Object Windows.Controls.StackPanel
      $t1 = New-Object Windows.Controls.TextBlock; $t2 = New-Object Windows.Controls.TextBlock; $t2.Foreground = Brush "#5B6F88"; $t2.FontSize = 12; $t2.TextTrimming = "CharacterEllipsis"
      [void]$sp.Children.Add($t1); [void]$sp.Children.Add($t2)
      $act = New-Object Windows.Controls.Button; $act.Style = $w.Resources["Btn"]; $act.MinWidth = 0; $act.Height = 28; $act.Margin = "10,0,0,0"; $act.Visibility = "Collapsed"
      [Windows.Controls.DockPanel]::SetDock($act, "Right")
      $act.Add_Click({ param($sender, $e) StarteAktion $sender.Tag })
      [void]$dp.Children.Add($icon); [void]$dp.Children.Add($act); [void]$dp.Children.Add($right); [void]$dp.Children.Add($sp)
      $card.Child = $dp
      $tt = New-Object Windows.Media.TranslateTransform 0, 10; $card.RenderTransform = $tt; $card.Opacity = 0
      [void]$ui.Rows.Children.Add($card)
      $card.BeginAnimation([Windows.UIElement]::OpacityProperty, (New-Object Windows.Media.Animation.DoubleAnimation(0, 1, [TimeSpan]::FromMilliseconds(400))))
      $tt.BeginAnimation([Windows.Media.TranslateTransform]::YProperty, (New-Object Windows.Media.Animation.DoubleAnimation(10, 0, [TimeSpan]::FromMilliseconds(400))))
      $script:rowCache[$key] = @{ Icon = $icon; T1 = $t1; T2 = $t2; Right = $right; State = ""; Act = $act }
    }
    $c = $script:rowCache[$key]
    if ($r.Action) { $c.Act.Tag = $r.Action; $c.Act.Content = "Aktualisieren"; $c.Act.Visibility = "Visible" } else { $c.Act.Visibility = "Collapsed" }
    $c.T1.Text = $r.Title; $c.T2.Text = $r.Sub; $c.T2.Visibility = if ($r.Sub) { "Visible" } else { "Collapsed" }; $c.Right.Text = $r.Right
    if ($c.State -ne $r.State) {
      $c.State = $r.State; $c.Icon.Children.Clear()
      switch ($r.State) {
        "spin" {
          $e = New-Object Windows.Shapes.Ellipse; $e.Width = 16; $e.Height = 16; $e.StrokeThickness = 2.5
          $e.Stroke = Brush "#DCE8F6"; [void]$c.Icon.Children.Add($e)
          $a = New-Object Windows.Shapes.Path; $a.Data = [Windows.Media.Geometry]::Parse("M 10,2 A 8,8 0 0 1 18,10"); $a.Stroke = Brush "#0067C0"; $a.StrokeThickness = 2.5; $a.Width = 20; $a.Height = 20
          $rt = New-Object Windows.Media.RotateTransform 0, 10, 10; $a.RenderTransform = $rt
          $rt.BeginAnimation([Windows.Media.RotateTransform]::AngleProperty, (New-Object Windows.Media.Animation.DoubleAnimation(0, 360, [TimeSpan]::FromMilliseconds(900)) -Property @{ RepeatBehavior = [Windows.Media.Animation.RepeatBehavior]::Forever }))
          [void]$c.Icon.Children.Add($a)
        }
        "ok" {
          $p = New-Object Windows.Shapes.Path; $p.Data = [Windows.Media.Geometry]::Parse("M 4,10.5 L 8.5,15 L 16,6"); $p.Stroke = Brush "#0F7B0F"; $p.StrokeThickness = 2.5; $p.StrokeStartLineCap = "Round"; $p.StrokeEndLineCap = "Round"
          $st = New-Object Windows.Media.ScaleTransform 0.3, 0.3, 10, 10; $p.RenderTransform = $st
          $an = New-Object Windows.Media.Animation.DoubleAnimation(0.3, 1, [TimeSpan]::FromMilliseconds(350)); $an.EasingFunction = New-Object Windows.Media.Animation.BackEase
          $st.BeginAnimation([Windows.Media.ScaleTransform]::ScaleXProperty, $an); $st.BeginAnimation([Windows.Media.ScaleTransform]::ScaleYProperty, $an)
          [void]$c.Icon.Children.Add($p)
        }
        "info" { $t = New-Object Windows.Controls.TextBlock; $t.Text = "!"; $t.FontWeight = "Bold"; $t.Foreground = Brush "#0067C0"; $t.HorizontalAlignment = "Center"; [void]$c.Icon.Children.Add($t) }
        "bad" { $t = New-Object Windows.Controls.TextBlock; $t.Text = [string][char]0x2715; $t.FontWeight = "Bold"; $t.Foreground = Brush "#C42B1C"; $t.HorizontalAlignment = "Center"; [void]$c.Icon.Children.Add($t) }
        default { $e = New-Object Windows.Shapes.Ellipse; $e.Width = 16; $e.Height = 16; $e.Stroke = Brush "#C4C4C4"; $e.StrokeThickness = 2; [void]$c.Icon.Children.Add($e) }
      }
    }
  }
}

# --- Aktionen aus Zeilen (z. B. AMD-Treiber aktualisieren) -------------------------
function StarteAktion($name) {
  if ($name -eq "amd") {
    $cands = @("$env:ProgramFiles\AMD\CNext\CNext\RadeonSoftware.exe", "$env:ProgramFiles\AMD\CNext\CNext\AMDRSServ.exe")
    $exe = $cands | Where-Object { Test-Path $_ } | Select-Object -First 1
    if ($exe) {
      Start-Process $exe -ArgumentList "-update" -ErrorAction SilentlyContinue
      [Windows.MessageBox]::Show("AMD Software: Adrenalin wurde geöffnet.`nDort oben rechts auf »Nach Updates suchen« klicken und das empfohlene Update installieren.`n`nDanach hier mit »Zurück« → »Weiter« neu prüfen.", "AMD-Treiber aktualisieren") | Out-Null
    } else {
      Start-Process "https://www.amd.com/de/support/download/drivers.html"
      [Windows.MessageBox]::Show("AMD Software ist nicht installiert.`nIch habe die AMD-Treiberseite geöffnet: dort »Automatisch erkennen und installieren« herunterladen und ausführen.", "AMD-Treiber aktualisieren") | Out-Null
    }
  }
}

# --- KI-Auswahl-Liste ---------------------------------------------------------------
$script:kiChecks = @(); $script:custom = New-Object Collections.ArrayList
function ZeigeKiListe {
  $ui.KiList.Children.Clear(); $script:kiChecks = @()
  $cat = $sync.Catalog
  if (-not $cat) { $ui.KiListInfo.Text = "Katalog nicht erreichbar – bitte Internet prüfen"; return }
  $live = @($cat.models | Where-Object { $_.ok -ne $null }).Count
  $ui.KiListInfo.Text = "Liste aktualisiert ($($cat.updated)) · Quelle: GitHub-Katalog" + $(if ($live) { " + Hugging Face (Größen live geprüft)" } else { " · Größen werden geprüft …" })
  $items = @(); foreach ($m in $cat.models) { $items += @{ Kind = "model"; Obj = $m } }; foreach ($e in $cat.extensions) { $items += @{ Kind = "ext"; Obj = $e } }
  foreach ($u in $script:custom) { $items += @{ Kind = "custom"; Obj = [pscustomobject]@{ id = "custom"; name = [IO.Path]::GetFileName($u); desc = "Eigenes Modell"; size_gb = 0; url = $u } } }
  foreach ($it in $items) {
    $o = $it.Obj
    $cb = New-Object Windows.Controls.CheckBox; $cb.Margin = "0,0,0,6"; $cb.Padding = "8,0,0,0"; $cb.Tag = $it
    $grid = New-Object Windows.Controls.DockPanel; $grid.Width = 560
    $size = if ($o.live_gb) { $o.live_gb } else { $o.size_gb }
    $right = New-Object Windows.Controls.TextBlock; $right.Text = $(if ($size) { "{0:N1} GB" -f $size } else { "" }); $right.Foreground = Brush "#5B6F88"; [Windows.Controls.DockPanel]::SetDock($right, "Right")
    $sp = New-Object Windows.Controls.StackPanel
    $t1 = New-Object Windows.Controls.TextBlock; $t1.FontWeight = "SemiBold"; $t1.Text = $o.name + $(if ($it.Kind -eq "ext") { "  · Erweiterung" } else { "" }) + $(if ($o.default) { "  · Empfehlung" } else { "" }) + $(if ($o.ok -eq $false) { "  · zurzeit nicht verfügbar" } else { "" })
    $t2 = New-Object Windows.Controls.TextBlock; $t2.Text = $o.desc; $t2.Foreground = Brush "#5B6F88"; $t2.FontSize = 12
    [void]$sp.Children.Add($t1); [void]$sp.Children.Add($t2); [void]$grid.Children.Add($right); [void]$grid.Children.Add($sp)
    $cb.Content = $grid
    if ($sync.Choice.ContainsKey("Picked")) { $cb.IsChecked = $sync.Choice.Picked -contains ("$($it.Kind):$($o.id):$($o.url)") }
    elseif ($sync.Autopilot) { $cb.IsChecked = [bool]$o.default -or $it.Kind -eq "custom" }
    if ($o.ok -eq $false) { $cb.IsEnabled = $false; $cb.IsChecked = $false }
    $cb.Add_Click({ SummeKi })
    [void]$ui.KiList.Children.Add($cb); $script:kiChecks += $cb
  }
  SummeKi
}
function SummeKi {
  $sum = 0.0; foreach ($cb in $script:kiChecks) { if ($cb.IsChecked) { $o = $cb.Tag.Obj; $sum += [double]$(if ($o.live_gb) { $o.live_gb } else { $o.size_gb }) } }
  $ui.KiSum.Text = ("Ausgewählt: {0:N1} GB" -f $sum) + $(if ($sync.Autopilot) { " · Vorschlag vom KI-Autopiloten – entscheiden tust du" } else { "" })
}
$ui.BtnCustom.Add_Click({
  $u = $ui.CustomUrl.Text.Trim()
  if ($u -match '^https://huggingface\.co/[\w.\-]+/[\w.\-]+/(resolve|blob)/[\w.\-]+/.+\.gguf$') { [void]$script:custom.Add(($u -replace '/blob/', '/resolve/')); $ui.CustomUrl.Text = ""; ZeigeKiListe }
  else { [Windows.MessageBox]::Show("Bitte einen Hugging-Face-Link zu einer .gguf-Datei einfügen, z. B.`nhttps://huggingface.co/<name>/<repo>/resolve/main/<datei>.gguf", "Eigenes Modell") | Out-Null }
})

# --- USB-Liste ----------------------------------------------------------------------
function ZeigeDisks {
  $keep = if ($ui.DiskList.SelectedItem) { $ui.DiskList.SelectedItem.Tag.Number } else { $null }
  $ui.DiskList.Items.Clear()
  foreach ($d in $sync.Disks) {
    $txt = "{0}  –  {1:N1} GB  {2}" -f $d.Name, ($d.Size / 1GB), $(if ($d.Butchies) { "· Butchies-Stick, Version $($d.Version) ($($d.Letter))" } elseif ($d.Letter) { "($($d.Letter))" } else { "" })
    $it = New-Object Windows.Controls.ListBoxItem; $it.Content = $txt; $it.Tag = $d; $it.Padding = "8,6"
    [void]$ui.DiskList.Items.Add($it)
    if ($keep -ne $null -and $d.Number -eq $keep) { $it.IsSelected = $true }
  }
  $bk = @($sync.Disks | Where-Object { $_.Butchies })
  if ($sync.Disks.Count -eq 0) { $ui.UsbInfo.Text = "Kein USB-Stick gefunden – bitte einstecken (wird alle 3 s gesucht)." }
  else { $ui.UsbInfo.Text = "$($sync.Disks.Count) Stick(s) gefunden" + $(if ($bk.Count) { " · davon $($bk.Count) Butchies-Stick" } else { "" }) }
  if ($sync.Autopilot -and $ui.DiskList.SelectedIndex -lt 0 -and $ui.DiskList.Items.Count -gt 0) {
    $pick = 0; for ($i = 0; $i -lt $ui.DiskList.Items.Count; $i++) { if ($ui.DiskList.Items[$i].Tag.Butchies) { $pick = $i } }
    $ui.DiskList.SelectedIndex = $pick
    if ($bk.Count) { $ui.RbHave.IsChecked = $true } else { $ui.RbNew.IsChecked = $true }
  }
}
$ui.BtnRescan.Add_Click({ if (-not $sync.Busy) { Starte "scan" } })

# --- Ablauf -------------------------------------------------------------------------
function Fehler($t) { $ui.ErrText.Text = $t }
function GeheZu($n) {
  $script:step = $n; Fehler ""; $script:rowCache = @{}; $sync.Done = ""
  $ui.BtnBack.IsEnabled = $n -gt 0 -and $n -ne 2 -and $n -lt 7
  switch ($n) {
    0 { Seite "PgWelcome"; $ui.BtnNext.Content = "Los geht's" }
    1 { RowsSeite "Systemprüfung" "Ich schaue nach, ob Windows alles hat, was gebraucht wird." "Fehlt etwas Wichtiges, sage ich dir genau, was zu tun ist. Ist alles da, geht es von selbst weiter." $false; $ui.BtnNext.Content = "Weiter"; Starte "system" }
    2 { RowsSeite "Windows-Teil wird installiert" "Taskleisten-Programm, Verknüpfungen, Autostart und Deinstallations-Eintrag." "Ich hole vorher die neueste Version von GitHub und richte alles für deinen PC ein." $true; $script:winStage = "payload"; Starte "payload" }
    3 { Seite "PgUsb"; $ui.BtnNext.Content = "Weiter"; Starte "scan" }
    4 { Seite "PgKi"; ZeigeKiListe; if (-not $script:sizesStarted) { $script:sizesStarted = $true; Starte "catalogsizes" } }
    5 {
      Seite "PgStick"; $d = $sync.Choice.DiskInfo
      if ($sync.Choice.Mode -eq "neu") {
        $ui.StickTitle.Text = "Neuen Stick erstellen"; $ui.StickSub.Text = "Lege die Zugangsdaten für den Mini-PC fest."
        $ui.WarnBox.Visibility = "Visible"; $ui.WarnTitle.Text = ("Alles auf »{0}« ({1:N1} GB) wird gelöscht" -f $d.Name, ($d.Size / 1GB)); $ui.CbConfirm.IsChecked = $false
      } else {
        $ui.StickTitle.Text = "Stick abgleichen – $($d.Name) ($($d.Letter))"
        $ui.StickSub.Text = "Auf dem Stick: $($d.Version) · neueste: $($sync.Latest). Das Passwort wird nach jeder Installation vom Stick gelöscht – bitte neu eingeben."
        $ui.WarnBox.Visibility = "Collapsed"
      }
    }
    6 { RowsSeite "Alles auf dem neuesten Stand?" "Bevor der Stick gebaut wird, prüfe ich jede Quelle und lade nur, was fehlt." "Ich suche die neuesten Versionen, prüfe Prüfsummen und wiederhole abgebrochene Downloads selbst. Einmal geladene Dateien merke ich mir (Offline-Modus)." $true; Starte "online" }
    7 { RowsSeite "Stick wird erstellt" "Bitte den Stick nicht abziehen." "Geht etwas schief, versuche ich es automatisch erneut und zeige dir genau, woran es lag." $true; Starte "create" }
    8 { Seite "PgDone"; $ui.BtnNext.Content = "Fertig"; $ui.BtnBack.IsEnabled = $false; $sync.StopFollow = $false; Starte "follow" }
  }
  $ui.BtnNext.IsEnabled = $n -in 0, 3, 4, 5, 8
}

$ui.BtnNext.Add_Click({
  switch ($script:step) {
    0 {
      $sync.Choice.WindowsOnly = [bool]$ui.ExistingServer.IsChecked
      if ($sync.Choice.WindowsOnly) {
        $server = $ui.ExistingHost.Text.Trim().ToLowerInvariant()
        if ($server -notmatch '^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$') {
          Fehler "Bitte den Servernamen oder die IPv4-Adresse eingeben."; return
        }
        $sync.Choice.Host = $server
        GeheZu 2
      } else {
        $sync.Choice.Host = ""
        GeheZu 1
      }
    }
    1 { GeheZu 2 }
    2 { if ($sync.Choice.WindowsOnly) { $w.Close() } else { GeheZu 3 } }
    3 {
      $sel = $ui.DiskList.SelectedItem
      if (-not $sel) { Fehler "Bitte einen USB-Stick auswählen."; return }
      $d = $sel.Tag
      if ($ui.RbHave.IsChecked -and -not $d.Butchies) { Fehler "Auf diesem Stick ist kein Butchies-Stick – wähle »Nein – neuen Stick erstellen«."; return }
      $sync.Choice.Mode = if ($ui.RbHave.IsChecked) { "abgleich" } else { "neu" }
      $sync.Choice.Disk = $d.Number; $sync.Choice.DiskInfo = $d; $sync.Choice.Letter = $d.Letter
      GeheZu 4
    }
    4 {
      $models = @(); $exts = @(); $custom = @(); $picked = @()
      foreach ($cb in $script:kiChecks) {
        if (-not $cb.IsChecked) { continue }
        $it = $cb.Tag; $picked += "$($it.Kind):$($it.Obj.id):$($it.Obj.url)"
        switch ($it.Kind) { "model" { $models += $it.Obj } "ext" { $exts += $it.Obj.id } "custom" { $custom += $it.Obj.url } }
      }
      if ($models.Count -eq 0 -and $custom.Count -eq 0) { Fehler "Bitte mindestens ein KI-Modell auswählen."; return }
      $stick = [bool]$ui.RbStick.IsChecked
      if ($stick) {
        $need = 8 + ($models | ForEach-Object { if ($_.live_gb) { $_.live_gb } else { $_.size_gb } } | Measure-Object -Sum).Sum
        $d = $sync.Choice.DiskInfo
        if ($sync.Choice.Mode -eq "neu" -and $d.Size / 1e9 -lt $need) { Fehler ("Für Modelle auf dem Stick braucht er ca. {0:N0} GB – dieser hat {1:N0} GB." -f $need, ($d.Size / 1e9)); return }
        if ($sync.Choice.Mode -eq "abgleich" -and -not $d.Models) { Fehler "Dieser Stick hat keinen Bereich für Modelle – dafür bitte einen neuen Stick erstellen."; return }
        if ($custom.Count) { Fehler "Eigene Modelle lädt der Mini-PC selbst – sie kommen nicht auf den Stick."; }
      }
      $sync.Choice.Models = $models; $sync.Choice.Extensions = $exts; $sync.Choice.Custom = $custom; $sync.Choice.ModelsOnStick = $stick; $sync.Choice.Picked = $picked
      GeheZu 5
    }
    5 {
      $h = $ui.TbHost.Text.Trim().ToLower(); $u = $ui.TbUser.Text.Trim().ToLower()
      if ($h -notmatch '^[a-z0-9]([a-z0-9-]{0,28}[a-z0-9])?$') { $ui.StickErr.Text = "Name: nur Kleinbuchstaben, Ziffern und Bindestrich (max. 30)."; return }
      if ($u -notmatch '^[a-z_][a-z0-9_-]{0,31}$' -or $u -in @("root", "admin", "ubuntu")) { $ui.StickErr.Text = "Benutzer: nur Kleinbuchstaben/Ziffern/_/-, nicht root/admin/ubuntu."; return }
      if ($ui.Pw1.Password.Length -lt 8 -or $ui.Pw1.Password -cne $ui.Pw2.Password -or $ui.Pw1.Password -match "[\r\n]") { $ui.StickErr.Text = "Passwörter zu kurz oder nicht gleich."; return }
      if ($sync.Choice.Mode -eq "neu" -and -not $ui.CbConfirm.IsChecked) { $ui.StickErr.Text = "Bitte bestätigen, dass der Stick gelöscht werden darf."; return }
      $ui.StickErr.Text = ""
      $sync.Choice.Host = $h; $sync.Choice.User = $u; $sync.Choice.Password = $ui.Pw1.Password
      $ui.Pw1.Clear(); $ui.Pw2.Clear()
      $tc = Join-Path $Home2 "taskleiste.json"
      if ($h -ne "butchies-ki") {
        $legacyPassword = Join-Path $Home2 "passwort.dat"
        if (Test-Path $legacyPassword) { Remove-Item $legacyPassword -Force }
      }
      @{ host = $h; mac = ""; ip = "" } | ConvertTo-Json | Set-Content $tc -Encoding UTF8
      # Taskleisten-Programm auf den gewählten Namen umstellen
      Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'Butchies-KI\.ps1' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
      $tp = Join-Path $Home2 "Butchies-KI.ps1"
      if (Test-Path $tp) { Start-Process powershell.exe -WindowStyle Hidden -ArgumentList "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$tp`" -MiniPC $h" }
      GeheZu 6
    }
    6 { GeheZu 7 }
    7 { GeheZu 8 }
    8 {
      $sync.StopFollow = $true
      $lnk = Join-Path ([Environment]::GetFolderPath("Desktop")) "Butchies KI.lnk"
      if ($sync.AppExe -and (Test-Path $sync.AppExe)) { Start-Process explorer.exe -ArgumentList "`"$($sync.AppExe)`"" }
      elseif (Test-Path $lnk) { Start-Process $lnk } else { Start-Process "http://localhost:8765/" }
      $w.Close()
    }
  }
})
$ui.BtnBack.Add_Click({ if ($script:step -gt 0 -and -not $sync.Busy) { GeheZu $(if ($script:step -eq 2 -and $sync.Choice.WindowsOnly) { 0 } else { $script:step - 1 }) } })
$ui.BtnLog.Add_Click({
  $f = Join-Path $Home2 "setup-protokoll.txt"
  ($sync.Log -join "`r`n") | Set-Content $f -Encoding UTF8
  Start-Process notepad.exe $f
})
$ui.AutoToggle.Add_Click({
  $sync.Autopilot = [bool]$ui.AutoToggle.IsChecked
  $ui.AutoPill.Background = Brush $(if ($sync.Autopilot) { "#E5F1FB" } else { "#E5E5E5" })
  $ui.AutoDot.Fill = Brush $(if ($sync.Autopilot) { "#0067C0" } else { "#8A8A8A" })
  $ui.KiCard.Visibility = if ($sync.Autopilot -and $ui.PgRows.Visibility -eq "Visible") { "Visible" } else { "Collapsed" }
})
$ui.KiSelf.Add_Click({ $script:selfMode[$script:step] = $true; $ui.KiCard.Visibility = "Collapsed" })
function AutoWeiter { $sync.Autopilot -and -not $script:selfMode[$script:step] }

# --- Zeitgeber: Fortschritt anzeigen und Abläufe weiterschalten ---------------------
$script:lastVer = -1; $script:lastScan = Get-Date
$timer = New-Object Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromMilliseconds(120)
$timer.Add_Tick({
  if ($script:step -eq 3 -and -not $sync.Busy -and ((Get-Date) - $script:lastScan).TotalSeconds -gt 3) { $script:lastScan = Get-Date; Starte "scan" }
  if ($sync.Ver -eq $script:lastVer) { return }
  $script:lastVer = $sync.Ver
  if ($ui.PgRows.Visibility -eq "Visible") {
    ZeichneZeilen
    if ($sync.Percent -ge 0) { $ui.BigPct.Text = "$($sync.Percent) %"; $ui.BigText.Text = $sync.PercentText; SetBlocks $ui.Blocks $sync.Percent }
  }
  if ($sync.Error) { Fehler ("Fehler: " + $sync.Error + "  – »Zurück« und erneut versuchen, oder »Protokoll« ansehen."); $ui.BtnBack.IsEnabled = $true }
  switch ($sync.Done) {
    "start" {
      $sync.Done = ""
      $ui.VerText.Text = "Setup $SetupVersion"
      if ($sync.Latest) {
        $app = if ($sync.LatestApp) { " · Windows-Programm $($sync.LatestApp)" } else { "" }
        $old = if ($SetupVersion -ne $sync.Latest) { " (dieses Setup ist $SetupVersion – es holt trotzdem alles in der neuesten Version)" } else { "" }
        $ui.WelcomeInfo.Text = "Neueste Versionen auf GitHub: Mini-PC $($sync.Latest)$app$old – werden automatisch verwendet"
      }
      else { $ui.WelcomeInfo.Text = "GitHub gerade nicht erreichbar – Offline-Modus mit gespeicherten Dateien" }
    }
    "system-ok" { $sync.Done = ""; $ui.BtnNext.IsEnabled = $true; if (AutoWeiter) { GeheZu 2 } }
    "system-fail" { $sync.Done = ""; Fehler "Bitte die rot markierten Punkte beheben und mit »Zurück« erneut prüfen." }
    "payload" { $sync.Done = ""; if ($sync.ExtractDir) { Starte "windows" } }
    "windows" {
      $sync.Done = ""; $ui.BtnNext.IsEnabled = $true
      if ($sync.Choice.WindowsOnly) {
        StudioStart
      } elseif (AutoWeiter) { GeheZu 3 }
    }
    "studio-auth" {
      $sync.Done = ""
      $result = $sync.AuthResult
      $ui.StudioSubmit.IsEnabled = $true
      $ui.StudioSwitch.IsEnabled = $true
      if ($result.Error) { $ui.StudioError.Text = $result.Error }
      elseif ($result.Success) { StudioMode "success" }
      else { StudioMode $result.Mode }
    }
    "scan" { $sync.Done = ""; ZeigeDisks }
    "catalogsizes" { $sync.Done = ""; if ($script:step -eq 4) { ZeigeKiListe } }
    "online" { $sync.Done = ""; $ui.BtnNext.IsEnabled = $true; if (AutoWeiter) { GeheZu 7 } }
    "create" { $sync.Done = ""; $ui.BtnNext.IsEnabled = $true; $ui.BtnNext.Content = "Weiter"; if (AutoWeiter) { GeheZu 8 } }
  }
  if ($script:step -eq 8 -and $sync.Follow) {
    $f = $sync.Follow
    $ui.FPhase.Text = "Mini-PC: $($f.Phase)"; $ui.FPct.Text = "$($f.Percent) %"; $ui.FText.Text = $f.Text; SetBlocks $ui.FBlocks $f.Percent
  }
})
$timer.Start()

$w.Add_Closing({
  $sync.StopFollow = $true
  if ($sync.StartTrayOnClose) {
    $trayPath = Join-Path $sync.Home "Butchies-KI.ps1"
    Start-Process powershell.exe -WindowStyle Hidden -ArgumentList "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$trayPath`""
  }
})
GeheZu 0
Starte "start"
if ($SelfTest) {
  # CI: Oberfläche aufbauen, jeden Schritt einmal zeichnen, als Bild speichern, beenden
  $out = Join-Path $env:TEMP "setup-selftest"; New-Item -ItemType Directory -Force -Path $out | Out-Null
  $w.Show()
  for ($i = 0; $i -lt $Steps.Count; $i++) {
    $script:step = $i; ZeigeSchritte
    $w.Dispatcher.Invoke([Action]{}, "Render"); Start-Sleep -Milliseconds 200
    $bmp = New-Object Windows.Media.Imaging.RenderTargetBitmap ([int]$w.ActualWidth), ([int]$w.ActualHeight), 96, 96, ([Windows.Media.PixelFormats]::Pbgra32)
    $bmp.Render($w); $enc = New-Object Windows.Media.Imaging.PngBitmapEncoder; $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
    $fs = [IO.File]::Create((Join-Path $out "schritt-$i.png")); $enc.Save($fs); $fs.Close()
  }
  $w.Close(); Write-Output "selftest ok"; exit 0
}
[void]$w.ShowDialog()
