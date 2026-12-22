param(
    [ValidateRange(1024, 65535)]
    [int]$Port = 8080
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path

function Test-ProjectProcess {
    param($Process)
    $commandLine = $Process.CommandLine
    if (-not $commandLine) { return $false }
    if ($commandLine.IndexOf($projectRoot + '\', [StringComparison]::OrdinalIgnoreCase) -ge 0) { return $true }
    foreach ($match in [regex]::Matches($commandLine, '@(?:"([^"]+)"|(\S+))')) {
        $file = $match.Groups[1].Value
        if (-not $file) { $file = $match.Groups[2].Value }
        if (Test-Path -LiteralPath $file -PathType Leaf) {
            $arguments = (Get-Content -LiteralPath $file -Raw -ErrorAction SilentlyContinue)
            if ($arguments) { $arguments = $arguments.Replace('\\', '\').Replace('/', '\') }
            if ($arguments -and $arguments.IndexOf($projectRoot + '\', [StringComparison]::OrdinalIgnoreCase) -ge 0) { return $true }
        }
    }
    return $false
}

function Stop-PreviousInstance {
    foreach ($process in (Get-CimInstance Win32_Process -Filter "Name = 'java.exe'")) {
        $isServer = $process.CommandLine -match 'UsageApplication|service-usage-dashboard-1\.0\.0\.jar'
        if ($isServer -and (Test-ProjectProcess -Process $process)) {
            Write-Host "Stopping previous instance of this project (PID $($process.ProcessId))."
            $running = Get-Process -Id $process.ProcessId -ErrorAction SilentlyContinue
            if ($running) {
                $running | Stop-Process -Force
                $running.WaitForExit(10000) | Out-Null
            }
        }
    }
}

function Find-AvailablePort {
    $lastPort = [Math]::Min($Port + 20, 65535)
    for ($candidate = $Port; $candidate -le $lastPort; $candidate++) {
        $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::IPv6Any, $candidate)
        try {
            $listener.Server.DualMode = $true
            $listener.Start()
            return $candidate
        } catch [System.Net.Sockets.SocketException] {
            # Keep unrelated applications running and try the next port.
        } finally {
            $listener.Stop()
        }
    }
    throw "No available port between $Port and $lastPort. Try .\run.ps1 -Port 9090."
}

foreach ($command in @('java', 'node', 'npm.cmd')) {
    if (-not (Get-Command $command -ErrorAction SilentlyContinue)) { throw "Missing $command. Install JDK 21+ and Node.js 22.12+." }
}
$javaExecutable = (Get-Command java).Source
if ($env:JAVA_HOME) {
    $javaExecutable = Join-Path $env:JAVA_HOME 'bin\java.exe'
    if (-not (Test-Path -LiteralPath $javaExecutable)) { throw 'JAVA_HOME must point to a valid JDK.' }
}
$javaVersionOutput = @(& $javaExecutable --version)
$javaExitCode = $LASTEXITCODE
$javaMajor = [regex]::Match(($javaVersionOutput -join ' '), '(?:java|openjdk)\s+(\d+)')
if ($javaExitCode -ne 0 -or -not $javaMajor.Success -or [int]$javaMajor.Groups[1].Value -lt 21) { throw 'JDK 21 or later is required. Check JAVA_HOME and PATH.' }
$modules = & $javaExecutable --list-modules
if ($LASTEXITCODE -ne 0 -or -not ($modules -match '^jdk.compiler@')) { throw 'A full JDK is required, not a JRE.' }
$nodeVersion = [version]((& node --version).Trim().TrimStart('v'))
if ($LASTEXITCODE -ne 0 -or $nodeVersion -lt [version]'22.12.0') { throw 'Node.js 22.12 or later is required.' }
foreach ($file in @('pom.xml', 'frontend\package-lock.json', 'src\main\resources\service-usage.json')) {
    if (-not (Test-Path -LiteralPath (Join-Path $projectRoot $file))) { throw "Required project file is missing: $file" }
}

$mavenCommand = Get-Command mvn.cmd -ErrorAction SilentlyContinue
if ($mavenCommand) {
    $mavenExecutable = $mavenCommand.Source
} else {
    $mavenCache = Join-Path $env:LOCALAPPDATA 'service-usage-dashboard'
    $mavenExecutable = Join-Path $mavenCache 'apache-maven-3.9.11\bin\mvn.cmd'
    if (-not (Test-Path -LiteralPath $mavenExecutable)) {
        New-Item -ItemType Directory -Force -Path $mavenCache | Out-Null
        $archive = Join-Path $mavenCache 'maven.zip'
        try {
            Invoke-WebRequest 'https://archive.apache.org/dist/maven/maven-3/3.9.11/binaries/apache-maven-3.9.11-bin.zip' -OutFile $archive -TimeoutSec 120
            Expand-Archive -LiteralPath $archive -DestinationPath $mavenCache -Force
        } catch {
            throw "Maven setup failed. Check internet access or install Maven manually. $($_.Exception.Message)"
        } finally {
            if (Test-Path -LiteralPath $archive) { Remove-Item -LiteralPath $archive }
        }
    }
}

$buildLock = [System.Threading.Mutex]::new($false, ("Local\ID8Usage_" + ($projectRoot -replace "[^a-zA-Z0-9]", "_")))
$lockHeld = $false
$serverProcess = $null
Push-Location $projectRoot
try {
    try { $lockHeld = $buildLock.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $lockHeld = $true }
    if (-not $lockHeld) { throw 'This checkout is already building in another terminal. Wait for it to finish.' }
    & npm.cmd --prefix frontend ci
    if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed. Check network access and the npm output above.' }
    & npm.cmd --prefix frontend run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed. See the output above.' }
    Stop-PreviousInstance
    & $mavenExecutable -B -ntp clean package
    if ($LASTEXITCODE -ne 0) { throw 'Backend build or tests failed. See the output above.' }
    $selectedPort = Find-AvailablePort
    if ($selectedPort -ne $Port) { Write-Host "Port $Port belongs to another application. Using $selectedPort." }
    $jarPath = Join-Path $projectRoot 'target\service-usage-dashboard-1.0.0.jar'
    $url = "http://localhost:$selectedPort"
    Write-Host "Starting Spring Boot. The dashboard will open when ready. Press Ctrl+C to stop."
    $startInfo = [System.Diagnostics.ProcessStartInfo]::new()
    $startInfo.FileName = $javaExecutable
    $startInfo.Arguments = '-jar "' + $jarPath + '" --server.port=' + $selectedPort
    $startInfo.UseShellExecute = $false
    $startInfo.CreateNoWindow = $true
    $serverProcess = [System.Diagnostics.Process]::Start($startInfo)
    $buildLock.ReleaseMutex()
    $lockHeld = $false
    $deadline = (Get-Date).AddSeconds(90)
    $browserAttempted = $false
    while (-not $serverProcess.HasExited) {
        if (-not $browserAttempted) {
            $ready = $false
            try {
                $response = Invoke-RestMethod "$url/api/usage" -TimeoutSec 1 -ErrorAction Stop
                $ready = $null -ne $response.summary -and $null -ne $response.services
            } catch {
                # Wait for Spring without hiding its console output.
            }
            if ($ready) {
                $browserAttempted = $true
                Write-Host "Spring is ready. Opening $url in your default browser."
                try { Start-Process $url -ErrorAction Stop } catch {
                    Write-Warning "Could not open the default browser. Open $url manually."
                }
            } elseif ((Get-Date) -ge $deadline) {
                $browserAttempted = $true
                Write-Warning "Browser launch timed out. Check the startup logs, then open $url manually."
            }
        }
        $serverProcess.WaitForExit(300) | Out-Null
    }
    if ($serverProcess.ExitCode -ne 0) { throw "Server exited on port $selectedPort. See the Spring Boot error above." }
} finally {
    if ($serverProcess) {
        if (-not $serverProcess.HasExited) {
            $serverProcess.Kill()
            $serverProcess.WaitForExit()
        }
        $serverProcess.Dispose()
    }
    if ($lockHeld) { $buildLock.ReleaseMutex() }
    $buildLock.Dispose()
    Pop-Location
}
