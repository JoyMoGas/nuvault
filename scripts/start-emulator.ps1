param(
    [string]$AvdName = "Pixel_9_Pro_XL"
)

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public class EmulatorWindowHelper {
    [DllImport("user32.dll")]
    public static extern bool SetWindowPos(
        IntPtr hWnd,
        IntPtr hWndInsertAfter,
        int X,
        int Y,
        int cx,
        int cy,
        uint uFlags
    );

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);
}
"@

function Move-EmulatorToScreen {
    $windows = Get-Process -Name "qemu-system-x86_64" -ErrorAction SilentlyContinue |
        Where-Object { $_.MainWindowHandle -ne 0 }

    if (-not $windows) {
        return $false
    }

    foreach ($proc in $windows) {
        [EmulatorWindowHelper]::ShowWindow($proc.MainWindowHandle, 9) | Out-Null
        # 0x0045 = SWP_NOSIZE (0x0001) | SWP_NOZORDER (0x0004) | SWP_SHOWWINDOW (0x0040)
        # Keep the emulator's native window size so touch/click coordinates stay accurate
        [EmulatorWindowHelper]::SetWindowPos($proc.MainWindowHandle, [IntPtr]::Zero, 100, 100, 0, 0, 0x0045) | Out-Null
        [EmulatorWindowHelper]::SetForegroundWindow($proc.MainWindowHandle) | Out-Null
    }

    return $true
}

$sdkRoot = if ($env:ANDROID_HOME) {
    $env:ANDROID_HOME
} elseif ($env:ANDROID_SDK_ROOT) {
    $env:ANDROID_SDK_ROOT
} else {
    Join-Path $env:LOCALAPPDATA "Android\Sdk"
}

$emulatorExe = Join-Path $sdkRoot "emulator\emulator.exe"
$adbExe = Join-Path $sdkRoot "platform-tools\adb.exe"
if (-not (Test-Path $adbExe)) {
    $adbExe = "adb"
}

if (-not (Test-Path $emulatorExe)) {
    Write-Host "Android Emulator not found at: $emulatorExe" -ForegroundColor Red
    exit 1
}

$existing = Get-Process -Name "qemu-system-x86_64" -ErrorAction SilentlyContinue

if (-not $existing) {
    $avds = & $emulatorExe -list-avds 2>$null | Where-Object { $_.Trim() -ne "" }
    if (-not ($avds -contains $AvdName)) {
        if ($avds.Count -gt 0) {
            $AvdName = $avds[0].Trim()
        } else {
            Write-Host "No Android Virtual Devices (AVDs) found." -ForegroundColor Red
            exit 1
        }
    }

    $avdDir = Join-Path $env:USERPROFILE ".android\avd\$AvdName.avd"
    if (Test-Path $avdDir) {
        $iniPath = Join-Path $avdDir "emulator-user.ini"
        Set-Content -Path $iniPath -Value "window.x = 100`r`nwindow.y = 100" -ErrorAction SilentlyContinue
    }

    Write-Host "Starting Android Emulator ($AvdName)..." -ForegroundColor Cyan
    Start-Process -FilePath $emulatorExe -ArgumentList "-avd", $AvdName, "-no-snapshot-load"

    $windowShown = $false
    for ($i = 0; $i -lt 45; $i++) {
        Start-Sleep -Seconds 1
        if (Move-EmulatorToScreen) {
            $windowShown = $true
            break
        }
    }

    if ($windowShown) {
        Start-Sleep -Seconds 2
        Move-EmulatorToScreen | Out-Null
        Write-Host "Emulator window positioned on screen." -ForegroundColor Green
    } else {
        Write-Host "Emulator started, waiting for Android OS to boot..." -ForegroundColor Yellow
    }
} else {
    Write-Host "Android Emulator is already running. Bringing window to screen..." -ForegroundColor Cyan
    Move-EmulatorToScreen | Out-Null
}

Write-Host "Waiting for emulator to finish booting..." -ForegroundColor Cyan
& $adbExe start-server 2>$null | Out-Null

$booted = $false
for ($i = 0; $i -lt 60; $i++) {
    $bootStatus = & $adbExe shell getprop sys.boot_completed 2>$null
    if ($bootStatus -and $bootStatus.Trim() -eq "1") {
        $booted = $true
        break
    }
    Move-EmulatorToScreen | Out-Null
    Start-Sleep -Seconds 2
}

Move-EmulatorToScreen | Out-Null

if ($booted) {
    Write-Host "Android Emulator is ready!" -ForegroundColor Green
    exit 0
} else {
    Write-Host "Timed out waiting for emulator boot, continuing anyway..." -ForegroundColor Yellow
    exit 0
}
