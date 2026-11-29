; Butchies KI Studio – Windows-Programm (Inno Setup 6)
; Fenster + Symbol unten rechts in der Taskleiste. Spricht mit dem Mini-PC im Heimnetz.
; Installation nur für den aktuellen Benutzer – keine Administratorrechte nötig.
#ifndef AppVersion
  #define AppVersion "0.5.0"
#endif

[Setup]
AppId={{5B7E2C14-9A63-4D2F-8E1B-3C6A7D9F0E21}
AppName=Butchies KI Studio
AppVersion={#AppVersion}
AppVerName=Butchies KI Studio {#AppVersion}
AppPublisher=Butchies
DefaultDirName={localappdata}\Programs\Butchies KI Studio
DefaultGroupName=Butchies KI Studio
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
OutputDir=dist
OutputBaseFilename=Butchies-KI-Studio-Setup
SetupIconFile=app.ico
UninstallDisplayIcon={app}\Butchies-KI-Studio.exe
UninstallDisplayName=Butchies KI Studio
WizardStyle=modern
Compression=lzma2/ultra64
SolidCompression=yes
CloseApplications=force
CloseApplicationsFilter=*.exe,*.dll,*.pyd
SetupLogging=yes
UsePreviousTasks=yes
RestartApplications=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0

[Languages]
Name: "de"; MessagesFile: "compiler:Languages\German.isl"

[Messages]
WelcomeLabel2=Willkommen beim Setup von Butchies KI Studio [ver].%n%nDeine eigene KI – offline auf deinem Mini-PC:%n%n   •  Chat mit Denken, Bildern und Vorschau%n   •  Symbol unten rechts mit Live-Werten%n   •  Mini-PC aufwecken, schlafen legen, neu starten%n%nKlicke auf „Weiter“.
FinishedLabel=Butchies KI Studio ist bereit. Das Symbol findest du unten rechts neben der Uhr.

[Tasks]
Name: "desktopicon"; Description: "Verknüpfung auf dem Desktop anlegen"; GroupDescription: "Zusätzlich:"
Name: "autostart"; Description: "Mit Windows starten (Symbol unten rechts)"; GroupDescription: "Zusätzlich:"

[InstallDelete]
; altes PowerShell-Taskleisten-Programm (bis 0.4.x) ablösen
Type: files; Name: "{userstartup}\Butchies KI.lnk"
Type: files; Name: "{autodesktop}\Butchies KI.lnk"
Type: filesandordirs; Name: "{userappdata}\ButchiesKI\desktop-app"

[Files]
Source: "dist\Butchies-KI-Studio\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "MicrosoftEdgeWebview2Setup.exe"; DestDir: "{tmp}"; Flags: deleteafterinstall; Check: NeedsWebView2

[Icons]
Name: "{autoprograms}\Butchies KI Studio"; Filename: "{app}\Butchies-KI-Studio.exe"; Comment: "Deine Offline-KI auf dem Mini-PC"
Name: "{autodesktop}\Butchies KI Studio"; Filename: "{app}\Butchies-KI-Studio.exe"; Comment: "Deine Offline-KI auf dem Mini-PC"; Tasks: desktopicon

[Registry]
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "Butchies KI Studio"; ValueData: """{app}\Butchies-KI-Studio.exe"" --tray"; Flags: uninsdeletevalue; Tasks: autostart

[Run]
Filename: "{tmp}\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; StatusMsg: "Microsoft WebView2 wird eingerichtet …"; Flags: waituntilterminated; Check: NeedsWebView2
Filename: "{app}\Butchies-KI-Studio.exe"; Description: "Butchies KI Studio starten (Symbol unten rechts)"; Flags: nowait postinstall skipifsilent
Filename: "{app}\Butchies-KI-Studio.exe"; Parameters: "--tray"; Flags: nowait; Check: WizardSilent and not NoStart

[UninstallRun]
Filename: "{app}\Butchies-KI-Studio.exe"; Parameters: "--quit"; Flags: runhidden waituntilterminated; RunOnceId: "QuitStudio"
Filename: "{cmd}"; Parameters: "/c taskkill /f /im Butchies-KI-Studio.exe"; Flags: runhidden; RunOnceId: "StopStudio"

[Code]
const
  WV2 = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

function HasWV2(Root: Integer; Key: String): Boolean;
var
  V: String;
begin
  Result := RegQueryStringValue(Root, Key, 'pv', V) and (V <> '') and (V <> '0.0.0.0');
end;

function NeedsWebView2: Boolean;
begin
  Result := not (HasWV2(HKLM, 'SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\' + WV2) or
                 HasWV2(HKLM, 'SOFTWARE\Microsoft\EdgeUpdate\Clients\' + WV2) or
                 HasWV2(HKCU, 'Software\Microsoft\EdgeUpdate\Clients\' + WV2));
end;

function NoStart: Boolean;
begin
  Result := ExpandConstant('{param:nostart|0}') = '1';
end;

procedure Log2(S: String);
begin
  Log('[Butchies] ' + S);
end;

{ Laufendes Programm + altes PowerShell-Symbol beenden, bevor Dateien ersetzt werden }
procedure StopRunning;
var
  Exe: String;
  Code, I: Integer;
begin
  Exe := ExpandConstant('{localappdata}\Programs\Butchies KI Studio\Butchies-KI-Studio.exe');
  if FileExists(Exe) then begin
    Log2('Beende laufendes Programm sanft (--quit)');
    Exec(Exe, '--quit', '', SW_HIDE, ewWaitUntilTerminated, Code);
  end;
  for I := 1 to 3 do begin
    Exec(ExpandConstant('{cmd}'), '/c taskkill /f /t /im Butchies-KI-Studio.exe', '', SW_HIDE, ewWaitUntilTerminated, Code);
    if Code <> 0 then Break;   { 128 = nichts mehr gefunden }
    Sleep(700);
  end;
  Log2('Altes PowerShell-Symbol (Butchies-KI.ps1) beenden');
  Exec('powershell.exe', '-NoProfile -ExecutionPolicy Bypass -Command "Get-CimInstance Win32_Process -Filter \"Name=''powershell.exe''\" | Where-Object { $_.CommandLine -match ''Butchies-KI\.ps1'' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"',
       '', SW_HIDE, ewWaitUntilTerminated, Code);
  RegDeleteValue(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Run', 'Butchies KI');
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  StopRunning;
  Result := '';
end;

function InitializeUninstall: Boolean;
begin
  StopRunning;
  Result := True;
end;
