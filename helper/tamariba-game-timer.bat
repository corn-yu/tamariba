<# :
@echo off
title Tamariba Game Timer
set "TB=%~f0"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "& ([ScriptBlock]::Create((Get-Content -LiteralPath $env:TB -Raw -Encoding UTF8)))"
exit /b
#>
# ============================================================
#  たまり場 ゲーム計測  (tamariba-game-timer)
#
#  すること
#   ・いちばん前に出ている画面がゲームなら、名前と時間を記録する
#   ・記録はこのパソコンの中だけに置く
#       %LOCALAPPDATA%\Tamariba\play.json
#   ・このパソコンで開いた「たまり場」のページにだけ、記録を渡す
#
#  しないこと
#   ・インターネットへの送信はしない（通信は 127.0.0.1 = 自分のパソコンの中だけ）
#   ・画面、文字入力、ゲームの中身は見ない
#   ・管理者の許可はいらない
#
#  消しかた: 黒い窓を閉じて、このファイルと %LOCALAPPDATA%\Tamariba を消す
# ============================================================
$ErrorActionPreference = 'Stop'
$Port = 47821
$Site = 'https://corn-yu.github.io'
$Step = 5        # 何秒ごとに見るか
$Test = $env:TB_TEST   # 開発用
if ($Test) { $Dir = $Test; $Site = $env:TB_SITE } else { $Dir = Join-Path $env:LOCALAPPDATA 'Tamariba' }
$File = Join-Path $Dir 'play.json'
[void](New-Item -ItemType Directory -Force -Path $Dir)

function Say($t) { Write-Host $t }

# ---------- パソコンと一緒に自動ではじめる設定 ----------
function LinkPath { Join-Path ([Environment]::GetFolderPath('Startup')) 'Tamariba Game Timer.lnk' }
function SetAuto($on) {
  $l = LinkPath
  if (-not $on) { if (Test-Path -LiteralPath $l) { Remove-Item -LiteralPath $l }; return }
  $copy = Join-Path $Dir 'tamariba-game-timer.bat'
  if ($env:TB -and ($env:TB -ne $copy)) { Copy-Item -LiteralPath $env:TB -Destination $copy -Force }
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($l)
  $s.TargetPath = $copy
  $s.WorkingDirectory = $Dir
  $s.WindowStyle = 7
  $s.Save()
}
function Ask($q) {
  Say $q
  $a = Read-Host '  はい = y / いいえ = n'
  return ($a -match '^\s*[yYｙＹ]')
}

# ---------- 同時に2つは動かさない ----------
$mine = $false
$mutex = New-Object System.Threading.Mutex($true, 'TamaribaGameTimer', [ref]$mine)
if (-not $mine) {
  Say ''
  Say 'ゲーム計測は、もう動いています。'
  $on = Test-Path -LiteralPath (LinkPath)
  if ($on) {
    if (Ask 'パソコンと一緒に自動ではじまる設定を、やめますか？') { SetAuto $false; Say 'やめました。' }
  } else {
    if (Ask 'パソコンをつけたら、自動ではじまるようにしますか？') { SetAuto $true; Say '設定しました。' }
  }
  Start-Sleep -Seconds 2
  return
}

# ---------- 前に出ている画面を調べる ----------
if (-not $Test) {
  Add-Type -Namespace Tb -Name Win -MemberDefinition @'
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);
[DllImport("kernel32.dll")] public static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
[DllImport("kernel32.dll")] public static extern bool CloseHandle(IntPtr h);
[DllImport("kernel32.dll", CharSet = CharSet.Unicode)] public static extern bool QueryFullProcessImageName(IntPtr h, uint f, System.Text.StringBuilder s, ref uint n);
[DllImport("kernel32.dll")] public static extern IntPtr GetStdHandle(int n);
[DllImport("kernel32.dll")] public static extern bool GetConsoleMode(IntPtr h, out uint m);
[DllImport("kernel32.dll")] public static extern bool SetConsoleMode(IntPtr h, uint m);
'@
  # 窓をクリックしただけで止まってしまうのを防ぐ
  try {
    $h = [Tb.Win]::GetStdHandle(-10); $m = [uint32]0
    if ([Tb.Win]::GetConsoleMode($h, [ref]$m)) { [void][Tb.Win]::SetConsoleMode($h, (($m -band (-bnot 0x40)) -bor 0x80)) }
  } catch {}
}
function Front {
  if ($Test) {
    $p = Join-Path $Dir 'front.json'
    if (-not (Test-Path -LiteralPath $p)) { return $null }
    $o = Get-Content -LiteralPath $p -Raw -Encoding UTF8 | ConvertFrom-Json
    if (-not $o.path) { return $null }
    return @{ path = $o.path; title = $o.title; desc = $o.desc }
  }
  $w = [Tb.Win]::GetForegroundWindow()
  if ($w -eq [IntPtr]::Zero) { return $null }
  $id = [uint32]0
  [void][Tb.Win]::GetWindowThreadProcessId($w, [ref]$id)
  if (-not $id) { return $null }
  $path = ''
  $h = [Tb.Win]::OpenProcess(0x1000, $false, $id)   # 名前を聞くだけの、いちばん弱い許可
  if ($h -ne [IntPtr]::Zero) {
    $b = New-Object System.Text.StringBuilder 1024
    $n = [uint32]1024
    if ([Tb.Win]::QueryFullProcessImageName($h, 0, $b, [ref]$n)) { $path = $b.ToString() }
    [void][Tb.Win]::CloseHandle($h)
  }
  if (-not $path) { return $null }
  $t = New-Object System.Text.StringBuilder 300
  [void][Tb.Win]::GetWindowText($w, $t, 300)
  $d = ''
  try { $d = [string](Get-Item -LiteralPath $path).VersionInfo.FileDescription } catch {}
  return @{ path = $path; title = $t.ToString(); desc = $d }
}

# ---------- ゲームかどうか ----------
# Steam などのゲーム用の場所にあれば、ここに無くてもゲームとして数える
$Known = 'valorant-win64-shipping fortniteclient-win64-shipping r5apex r5apex_dx12 minecraft.windows robloxplayerbeta genshinimpact starrail zenlesszonezero overwatch rocketleague cs2 dota2 terraria pubg tslgame osu! ffxiv_dx11 umamusume nikke league` of` legends efootball gta5 tekken8 palworld-win64-shipping escapefromtarkov bf2042 cod helldivers2 geometrydash eurotrucks2 fc25 fc26 fc27 blackdesert64 toram maplestory dragonnest pso2 dqx ddda diablo` iv hearthstone wow sc2 heroesofthestorm lostark'
$Known = @($Known -split '(?<!`) ' | ForEach-Object { $_ -replace '` ', ' ' })
$NotGame = 'steam steamwebhelper steamservice epicgameslauncher battle.net riotclientservices riotclientux riotclient leagueclient leagueclientux eadesktop ealauncher origin upc ubisoftconnect galaxyclient playnite.desktopapp wallpaper32 wallpaper64 wallpaperservice32 ui32 blender aseprite krita obs64 obs32 vtube` studio vrserver vrmonitor vrdashboard soundpad lossless` scaling unitycrashhandler64 unitycrashhandler32 crashreportclient robloxstudiobeta curseforge lunar` client'
$NotGame = @($NotGame -split '(?<!`) ' | ForEach-Object { $_ -replace '` ', ' ' })
$Places = '\\steamapps\\common\\([^\\]+)\\', '\\Epic Games\\([^\\]+)\\', '\\Riot Games\\([^\\]+)\\', '\\XboxGames\\([^\\]+)\\', '\\GOG Galaxy\\Games\\([^\\]+)\\', '\\GOG Games\\([^\\]+)\\', '\\EA Games\\([^\\]+)\\', '\\Ubisoft Game Launcher\\games\\([^\\]+)\\', '\\HoYoPlay\\games\\([^\\]+)\\'

function WhatGame($f) {
  if (-not $f) { return $null }
  $exe = ($f.path -split '[\\/]')[-1] -replace '\.exe$', ''
  $low = $exe.ToLowerInvariant()
  if ($Data.off -contains $low) { return $null }
  # Java版マイクラは、どの起動ソフトからでも java の画面として出る
  if ($low -eq 'javaw' -or $low -eq 'java') {
    if ($f.title -match 'Minecraft|Lunar Client|Badlion|Feather|Forge|Fabric|NeoForge' -or $f.path -match '\\\.minecraft\\|\\\.lunarclient\\|\\curseforge\\minecraft\\|\\PrismLauncher\\|\\ModrinthApp\\') {
      return @{ id = 'minecraft'; n = 'Minecraft' }
    }
    if (-not ($Data.more -contains $low)) { return $null }
  }
  if ($NotGame -contains $low) { return $null }
  $name = ''
  foreach ($p in $Places) { if ($f.path -match $p) { $name = $Matches[1]; break } }
  if (-not $name -and -not ($Known -contains $low) -and -not ($Data.more -contains $low)) { return $null }
  if (-not $name) { if ($f.desc) { $name = $f.desc } else { $name = $exe } }
  return @{ id = $low; n = $name.Substring(0, [Math]::Min(60, $name.Length)) }
}

# ---------- 記録 ----------
$Data = @{ h = ''; g = @{}; more = @(); off = @() }
function LoadData {
  if (-not (Test-Path -LiteralPath $File)) { return }
  try {
    $o = Get-Content -LiteralPath $File -Raw -Encoding UTF8 | ConvertFrom-Json
    $Data.h = [string]$o.h
    $Data.more = @($o.more | Where-Object { $_ })
    $Data.off = @($o.off | Where-Object { $_ })
    foreach ($p in $o.g.PSObject.Properties) {
      $d = @{}
      foreach ($q in $p.Value.d.PSObject.Properties) { $d[$q.Name] = [double]$q.Value }
      $Data.g[$p.Name] = @{ n = [string]$p.Value.n; t = [double]$p.Value.t; d = $d }
    }
  } catch {
    # こわれた記録は別の名前で残して、新しくはじめる
    Copy-Item -LiteralPath $File -Destination ($File + '.broken') -Force
  }
}
function SaveData {
  $j = ConvertTo-Json -InputObject $Data -Depth 6 -Compress
  $tmp = $File + '.new'
  [IO.File]::WriteAllText($tmp, $j, (New-Object Text.UTF8Encoding $false))
  Move-Item -LiteralPath $tmp -Destination $File -Force
}
function AddTime($w, $sec) {
  $g = $Data.g[$w.id]
  if (-not $g) { $g = @{ n = $w.n; t = 0.0; d = @{} }; $Data.g[$w.id] = $g }
  $g.n = $w.n
  $g.t += $sec
  $day = (Get-Date).ToString('yyyy-MM-dd')
  $g.d[$day] = [double]$g.d[$day] + $sec
  if ($g.d.Count -gt 60) { foreach ($k in @($g.d.Keys | Sort-Object | Select-Object -First ($g.d.Count - 60))) { $g.d.Remove($k) } }
}

# ---------- たまり場のページに渡す ----------
$Recent = New-Object System.Collections.ArrayList   # 最近前に出した、ゲームでないソフト（名前だけ。保存しない）
function Reply($c, $code, $body) {
  $b = [Text.Encoding]::UTF8.GetBytes($body)
  $h = "HTTP/1.1 $code`r`nAccess-Control-Allow-Origin: $Site`r`nAccess-Control-Allow-Private-Network: true`r`nAccess-Control-Allow-Methods: GET`r`nVary: Origin`r`nCache-Control: no-store`r`nContent-Type: application/json; charset=utf-8`r`nContent-Length: $($b.Length)`r`nConnection: close`r`n`r`n"
  $hb = [Text.Encoding]::ASCII.GetBytes($h)
  $c.Write($hb, 0, $hb.Length)
  if ($b.Length) { $c.Write($b, 0, $b.Length) }
}
function Answer($client) {
  try {
    $client.ReceiveTimeout = 1500; $client.SendTimeout = 1500
    $c = $client.GetStream()
    $buf = New-Object byte[] 8192
    $got = 0
    $txt = ''
    while ($got -lt $buf.Length) {
      $n = $c.Read($buf, $got, $buf.Length - $got)
      if ($n -le 0) { break }
      $got += $n
      $txt = [Text.Encoding]::ASCII.GetString($buf, 0, $got)
      if ($txt.Contains("`r`n`r`n")) { break }
    }
    $line = ($txt -split "`r`n")[0] -split ' '
    $org = ''; $hst = ''
    if ($txt -match '(?im)^Origin:\s*(\S+)\s*$') { $org = $Matches[1] }
    if ($txt -match '(?im)^Host:\s*(\S+)\s*$') { $hst = $Matches[1] }
    # たまり場のページ以外には、何も教えない
    if ($org -cne $Site -or $hst -notmatch "^(127\.0\.0\.1|localhost):$Port$") { Reply $c '403 Forbidden' ''; return }
    if ($line[0] -eq 'OPTIONS') { Reply $c '204 No Content' ''; return }
    if ($line[0] -ne 'GET') { Reply $c '405 Method Not Allowed' ''; return }
    $u = $line[1] -split '\?', 2
    $arg = ''
    if ($u.Count -gt 1 -and $u[1] -match '^x=([^&]{1,200})$') { $arg = [Uri]::UnescapeDataString($Matches[1]).ToLowerInvariant() }
    if ($u[0] -eq '/add' -and $arg) {
      $Data.off = @($Data.off | Where-Object { $_ -ne $arg })
      if ($Data.more -notcontains $arg -and $Data.more.Count -lt 100) { $Data.more = @($Data.more) + $arg }
      SaveData
    } elseif ($u[0] -eq '/off' -and $arg) {
      $Data.more = @($Data.more | Where-Object { $_ -ne $arg })
      if ($Data.off -notcontains $arg -and $Data.off.Count -lt 100) { $Data.off = @($Data.off) + $arg }
      SaveData
    } elseif ($u[0] -ne '/play') { Reply $c '404 Not Found' ''; return }
    $since = (Get-Date).AddDays(-14).ToString('yyyy-MM-dd')
    $list = @(foreach ($k in $Data.g.Keys) {
      $g = $Data.g[$k]; $d = @{}
      foreach ($q in $g.d.Keys) { if ($q -ge $since) { $d[$q] = [Math]::Floor($g.d[$q]) } }
      @{ id = $k; n = $g.n; t = [Math]::Floor($g.t); d = $d }
    })
    $o = @{ app = 'tamariba-timer'; v = 1; h = $Data.h; now = $script:Now; g = $list; recent = @($Recent); off = @($Data.off) }
    Reply $c '200 OK' (ConvertTo-Json -InputObject $o -Depth 6 -Compress)
  } catch {
  } finally { $client.Close() }
}

# ---------- はじめる ----------
LoadData
if (-not $Data.h) { $Data.h = [Guid]::NewGuid().ToString('N').Substring(0, 12); SaveData }
$srv = New-Object System.Net.Sockets.TcpListener ([System.Net.IPAddress]::Loopback), $Port
try { $srv.Start() } catch { Say 'はじめられませんでした（ほかのソフトが同じ入り口を使っています）。'; Start-Sleep -Seconds 6; return }

Say ''
Say '  たまり場 ゲーム計測'
Say '  ------------------------------------------'
Say '  動いています。この窓は小さくして、そのままにしてね。'
Say '  （この窓を閉じると、計測も止まります）'
Say ''
if (-not $Test -and -not (Test-Path -LiteralPath (LinkPath)) -and -not (Test-Path -LiteralPath (Join-Path $Dir 'asked'))) {
  [void](New-Item -ItemType File -Force -Path (Join-Path $Dir 'asked'))
  if (Ask '  パソコンをつけたら、自動ではじまるようにしますか？') { SetAuto $true; Say '  設定しました。次からは自動ではじまります。' }
  else { Say '  わかりました。使うときに、このファイルを開いてね。' }
  Say ''
}
$script:Now = $null
$last = Get-Date
$saved = Get-Date
$dirty = $false
$shown = ''
try {
  while ($true) {
    while ($srv.Pending()) { Answer ($srv.AcceptTcpClient()) }
    $t = Get-Date
    $sec = ($t - $last).TotalSeconds
    if ($sec -ge $Step -or $sec -lt 0) {
      $last = $t
      $w = $null
      try {
        $f = Front
        $w = WhatGame $f
        if ($f -and -not $w) {
          $e = (($f.path -split '[\\/]')[-1] -replace '\.exe$', '')
          $n = $e; if ($f.desc) { $n = $f.desc }
          for ($i = $Recent.Count - 1; $i -ge 0; $i--) { if ($Recent[$i].id -eq $e.ToLowerInvariant()) { $Recent.RemoveAt($i) } }
          [void]$Recent.Insert(0, @{ id = $e.ToLowerInvariant(); n = $n })
          while ($Recent.Count -gt 8) { $Recent.RemoveAt(8) }
        }
      } catch {}
      if ($w) {
        # スリープから戻ったときなど、長くあいた時間は数えない
        if ($script:Now -and $script:Now.id -eq $w.id -and $sec -gt 0 -and $sec -lt 30) { AddTime $w $sec; $dirty = $true }
        if ($shown -ne $w.id) { Say ("  " + $t.ToString('HH:mm') + "  " + $w.n); $shown = $w.id }
      }
      $script:Now = $w
    }
    if ($dirty -and ($t - $saved).TotalSeconds -ge 30) { SaveData; $saved = $t; $dirty = $false }
    Start-Sleep -Milliseconds 150
  }
} finally {
  if ($dirty) { SaveData }
  $srv.Stop()
}
