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

$windows = Get-Process -Name "qemu-system-x86_64" -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowHandle -ne 0 }

if (-not $windows) {
    Write-Host "No running Android Emulator window found." -ForegroundColor Yellow
    exit 1
}

foreach ($proc in $windows) {
    [EmulatorWindowHelper]::ShowWindow($proc.MainWindowHandle, 9) | Out-Null
    [EmulatorWindowHelper]::SetWindowPos($proc.MainWindowHandle, [IntPtr]::Zero, 100, 100, 420, 860, 0x0040) | Out-Null
    [EmulatorWindowHelper]::SetForegroundWindow($proc.MainWindowHandle) | Out-Null
}

Write-Host "Android Emulator window moved to screen (100, 100)." -ForegroundColor Green
