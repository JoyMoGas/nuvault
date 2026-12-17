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
    # 0x0045 = SWP_NOSIZE (0x0001) | SWP_NOZORDER (0x0004) | SWP_SHOWWINDOW (0x0040)
    [EmulatorWindowHelper]::SetWindowPos($proc.MainWindowHandle, [IntPtr]::Zero, 100, 100, 0, 0, 0x0045) | Out-Null
    [EmulatorWindowHelper]::SetForegroundWindow($proc.MainWindowHandle) | Out-Null
}

Write-Host "Android Emulator window moved to screen (100, 100)." -ForegroundColor Green
