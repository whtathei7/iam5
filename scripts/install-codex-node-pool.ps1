[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)]
  [ValidateNotNullOrEmpty()]
  [string[]]$SourceUrl,

  [string]$InstallDirectory = (Join-Path $env:LOCALAPPDATA 'iam5-codex-node-pool'),

  [string]$TrustedLanAddress,

  [switch]$CheckOnly,

  [switch]$SkipAutostart
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Get-ListenAddress {
  if (-not $TrustedLanAddress) { return '127.0.0.1' }
  $ip = $null
  if (-not [System.Net.IPAddress]::TryParse($TrustedLanAddress, [ref]$ip) -or
      $ip.ToString() -ne $TrustedLanAddress -or
      $TrustedLanAddress -notmatch '^(?:10\.|172\.(?:1[6-9]|2[0-9]|3[01])\.|192\.168\.)') {
    throw '仅允许明确指定本机的 RFC 1918 私有 IPv4 地址。'
  }
  $local = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
    Where-Object { $_.IPAddress -eq $TrustedLanAddress -and $_.AddressState -eq 'Preferred' }
  if (-not $local) { throw '指定地址未绑定本机可用网卡。' }
  Write-Warning '订阅将通过局域网 HTTP 下发。请仅在可信网络中启用，并用主机防火墙只允许路由器访问 TCP 8199。'
  return $TrustedLanAddress
}

function ConvertTo-YamlSingleQuoted([string]$Value) {
  return "'" + $Value.Replace("'", "''") + "'"
}

$cleanSources = @($SourceUrl | ForEach-Object {
  $url = $null
  if ($_ -match '[\s\p{Cc}\\]' -or -not [uri]::TryCreate($_, [UriKind]::Absolute, [ref]$url) -or
      $url.Scheme -ne 'https' -or -not $url.Host -or $url.UserInfo -or $url.Fragment -or
      -not $url.IsWellFormedOriginalString()) {
    throw '仅接受格式正确的可信 HTTPS 订阅地址，不允许明文凭据、空白或片段。'
  }
  $_
} | Select-Object -Unique)
if ($cleanSources.Count -eq 0) { throw '至少需要一个可信 HTTPS 订阅地址。' }
if ($cleanSources.Count -lt 2) {
  Write-Warning '当前只有一个订阅来源；本地筛选可以提高质量，但不能消除单后端共同故障。'
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$templatePath = Join-Path $repoRoot 'deploy\subs-check\config.example.yaml'
if (-not (Test-Path -LiteralPath $templatePath)) { throw "缺少模板：$templatePath" }

$lanAddress = Get-ListenAddress
$InstallDirectory = [IO.Path]::GetFullPath($InstallDirectory).TrimEnd('\')
if ($InstallDirectory -notmatch '^[a-z]:\\.+' -or $InstallDirectory -match '[\p{Cc}*?\[\]]' -or
    ($InstallDirectory + '\').StartsWith(($repoRoot + '\'), [StringComparison]::OrdinalIgnoreCase)) {
  throw '请在仓库之外选择本机专用安装目录。'
}
foreach ($child in @('', 'runtime', 'downloads', 'config', 'output')) {
  $path = if ($child) { Join-Path $InstallDirectory $child } else { $InstallDirectory }
  if ((Test-Path -LiteralPath $path) -and ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw '拒绝向链接目录安装或写入私有配置。'
  }
}
if ($CheckOnly) {
  Write-Host '本机参数检查通过，未下载或安装。'
  return
}
$releaseResponse = Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/beck-8/subs-check/releases/latest'
$releaseUri = if ($releaseResponse.BaseResponse.PSObject.Properties.Name -contains 'ResponseUri') {
  $releaseResponse.BaseResponse.ResponseUri.AbsoluteUri
} else {
  $releaseResponse.BaseResponse.RequestMessage.RequestUri.AbsoluteUri
}
$tag = [Uri]::UnescapeDataString(($releaseUri.TrimEnd('/') -split '/')[-1])
if ($tag -notmatch '^v(?<version>\d+\.\d+\.\d+)$') { throw "无法识别 subs-check 最新版本：$tag" }
$version = $Matches.version
$assetName = 'subs-check_Windows_x86_64.zip'
$assetUri = "https://github.com/beck-8/subs-check/releases/download/$tag/$assetName"
$checksumsName = "subs-check_${version}_checksums.txt"
$checksumsUri = "https://github.com/beck-8/subs-check/releases/download/$tag/$checksumsName"

New-Item -ItemType Directory -Force -Path $InstallDirectory | Out-Null
$downloadDirectory = Join-Path $InstallDirectory 'downloads'
New-Item -ItemType Directory -Force -Path $downloadDirectory | Out-Null
$archivePath = Join-Path $downloadDirectory $assetName
$checksumsPath = Join-Path $downloadDirectory $checksumsName

Write-Host "下载并校验 subs-check $tag ..."
Invoke-WebRequest -UseBasicParsing -Uri $assetUri -OutFile $archivePath
Invoke-WebRequest -UseBasicParsing -Uri $checksumsUri -OutFile $checksumsPath
$assetPattern = '^([0-9a-fA-F]{64})\s+\*?' + [regex]::Escape($assetName) + '$'
$checksumLine = Get-Content -LiteralPath $checksumsPath | Where-Object { $_ -match $assetPattern } | Select-Object -First 1
if (-not $checksumLine -or $checksumLine -notmatch '^([0-9a-fA-F]{64})\s+') { throw '校验文件中找不到 Windows x86_64 资产。' }
$expectedHash = $Matches[1].ToLowerInvariant()
$actualHash = (Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actualHash -ne $expectedHash) { throw "subs-check SHA256 不匹配：expected=$expectedHash actual=$actualHash" }

$runtimeDirectory = Join-Path $InstallDirectory 'runtime'
# 只在本次已校验的解压目录中寻找程序，不执行旧目录中残留的同名二进制。
$newRuntime = Join-Path $runtimeDirectory ([Guid]::NewGuid().ToString('N'))
Expand-Archive -LiteralPath $archivePath -DestinationPath $newRuntime
$executable = Get-ChildItem -LiteralPath $newRuntime -Filter 'subs-check.exe' -File -Recurse | Select-Object -First 1 -ExpandProperty FullName
if (-not $executable) { throw '压缩包中没有找到 subs-check.exe。' }
Get-CimInstance Win32_Process -Filter "Name='subs-check.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith(($runtimeDirectory + '\'), [StringComparison]::OrdinalIgnoreCase) } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction Stop }

$configDirectory = Join-Path $InstallDirectory 'config'
$outputDirectory = Join-Path $InstallDirectory 'output'
New-Item -ItemType Directory -Force -Path $configDirectory, $outputDirectory | Out-Null
# 私有目录只授权当前用户和系统，新生成的配置及订阅继承目录 ACL。
foreach ($directory in @($configDirectory, $outputDirectory)) {
  $acl = [System.Security.AccessControl.DirectorySecurity]::new()
  $acl.SetAccessRuleProtection($true, $false)
  foreach ($identity in @([Security.Principal.WindowsIdentity]::GetCurrent().User, [Security.Principal.SecurityIdentifier]::new('S-1-5-18'))) {
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($identity, 'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow'))
  }
  Set-Acl -LiteralPath $directory -AclObject $acl
}
$configPath = Join-Path $configDirectory 'config.yaml'
$apiKey = ([Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')).Substring(0, 48)
if (Test-Path -LiteralPath $configPath) {
  if ((Get-Item -LiteralPath $configPath).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw '拒绝覆盖配置链接。' }
  $oldKey = Select-String -LiteralPath $configPath -Pattern '^api-key:\s*["'']?([a-zA-Z0-9_-]{32,128})["'']?\s*$' | Select-Object -First 1
  if ($oldKey -and $oldKey.Matches[0].Groups[1].Value) { $apiKey = $oldKey.Matches[0].Groups[1].Value.Trim() }
}
$sourceLines = ($cleanSources | ForEach-Object { '  - ' + (ConvertTo-YamlSingleQuoted $_) }) -join "`n"
$config = Get-Content -LiteralPath $templatePath -Raw -Encoding UTF8
$config = $config.Replace('127.0.0.1:8199', "${lanAddress}:8199")
$config = $config.Replace('output-dir: "./output"', 'output-dir: ' + (ConvertTo-YamlSingleQuoted $outputDirectory.Replace('\', '/')))
$config = $config.Replace('__API_KEY__', $apiKey).Replace('__SOURCE_URLS__', $sourceLines)
[IO.File]::WriteAllText($configPath, $config, [Text.UTF8Encoding]::new($false))

$taskName = 'iam5 Codex Node Pool'

if (-not $SkipAutostart) {
  try {
    $action = New-ScheduledTaskAction -Execute $executable -Argument ('-f "' + $configPath + '"') -WorkingDirectory $InstallDirectory
    $trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
    $principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Limited
    Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Description '本地验证并输出适合 Codex/OpenAI 的可信节点池' -Force | Out-Null
  } catch {
    Write-Warning "无法注册登录启动任务，当前进程仍会启动：$($_.Exception.Message)"
  }
}

$process = Start-Process -FilePath $executable -ArgumentList ('-f "' + $configPath + '"') -WorkingDirectory $InstallDirectory -WindowStyle Hidden -PassThru
Start-Sleep -Seconds 3
if ($process.HasExited) { throw "subs-check 启动后立即退出，退出码：$($process.ExitCode)" }

$providerUri = "http://${lanAddress}:8199/sub/all.yaml"
Write-Host ''
Write-Host "已安装：$executable"
Write-Host "配置文件：$configPath"
Write-Host "OpenClash provider：$providerUri"
Write-Host '首次本地检测完成后才会出现 output/all.yaml。请勿分享配置或订阅文件。'
