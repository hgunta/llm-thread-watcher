// Compiled on Windows during packaging; no PowerShell or runtime compiler.
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

internal static class ForegroundHelper {
    private delegate bool EnumProc(IntPtr hwnd, IntPtr param);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumProc callback, IntPtr param);
    [DllImport("user32.dll")] private static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetClassName(IntPtr hwnd, StringBuilder name, int length);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] private static extern int GetWindowTextLength(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool AllowSetForegroundWindow(uint pid);
    [DllImport("user32.dll")] private static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] private static extern bool ShowWindowAsync(IntPtr hwnd, int command);

    private static uint Owner(IntPtr hwnd) {
        uint pid;
        GetWindowThreadProcessId(hwnd, out pid);
        return pid;
    }
    private static bool IsBrowser(uint pid, string browser) {
        if (pid == 0) return false;
        try {
            using (var p = Process.GetProcessById((int)pid)) {
                return String.Equals(p.ProcessName, browser, StringComparison.OrdinalIgnoreCase);
            }
        } catch { return false; }
    }
    private static int Main(string[] args) {
        try {
            if (args.Length == 1 && args[0] == "--self-test") {
                // Confirm the executable loads User32; no focus stealing during CI.
                GetForegroundWindow();
                return 0;
            }
            uint widgetPid;
            if (args.Length != 2 || (args[0] != "chrome" && args[0] != "msedge") ||
                !UInt32.TryParse(args[1], out widgetPid) || widgetPid == 0) return 20;
            string browser = args[0];
            uint foreground = Owner(GetForegroundWindow());
            if (IsBrowser(foreground, browser)) return 0;
            if (foreground != widgetPid) return 10;
            IntPtr target = IntPtr.Zero;
            uint targetPid = 0;
            // EnumWindows traverses top-level windows in z order. Only consider
            // visible browser-class windows, including minimized ones.
            EnumProc callback = delegate(IntPtr hwnd, IntPtr unused) {
                if (!IsWindowVisible(hwnd) || GetWindowTextLength(hwnd) == 0) return true;
                var name = new StringBuilder(128);
                GetClassName(hwnd, name, name.Capacity);
                if (name.ToString() != "Chrome_WidgetWin_1") return true;
                uint pid = Owner(hwnd);
                if (!IsBrowser(pid, browser)) return true;
                target = hwnd;
                targetPid = pid;
                return false;
            };
            EnumWindows(callback, IntPtr.Zero);
            if (target == IntPtr.Zero) return 11;
            // If the user switched elsewhere during enumeration, don't activate.
            foreground = Owner(GetForegroundWindow());
            if (IsBrowser(foreground, browser)) return 0;
            if (foreground != widgetPid) return 10;
            bool granted = AllowSetForegroundWindow(targetPid);
            if (IsIconic(target)) ShowWindowAsync(target, 9);
            bool requested = SetForegroundWindow(target);
            for (int i = 0; i < 15; ++i) {
                uint owner = Owner(GetForegroundWindow());
                if (IsBrowser(owner, browser)) return 0;
                if (owner != widgetPid && owner != 0) return 10;
                Thread.Sleep(20);
            }
            // Distinguish permission denied from an unconfirmed activation.
            return granted || requested ? 13 : 12;
        } catch { return 21; }
    }
}
