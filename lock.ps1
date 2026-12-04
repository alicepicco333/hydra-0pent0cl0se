# Hydra 0pent0cl0se: holds back the keys that would leave or disturb the browser while it is locked (F9 in the kit).
# Started by server.mjs with the page, and idle until F9. It only blocks keys: it never records or sends any.
# It blocks only while the locked window is in front, and ends on Esc, when the page unlocks or when the server closes.
#   -Test  prints what would be blocked, without touching the keyboard
param([switch]$Test, [switch]$Dry)
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
public static class FungalLock {
  delegate IntPtr Hook(int code, IntPtr w, IntPtr l);
  [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SetWindowsHookEx(int id, Hook f, IntPtr mod, uint thread);
  [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int code, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string n);
  static Hook keep; static IntPtr hook, window;
  static bool Down(int vk) { return (GetAsyncKeyState(vk) & 0x8000) != 0; }
  static bool In(int vk, params int[] list) { return Array.IndexOf(list, vk) >= 0; }

  // the rule: true = the key is held back. altGr types @ # [ ] on an Italian keyboard, so it is always let through
  public static bool Block(int vk, bool ctrl, bool alt, bool shift, bool altGr) {
    if (In(vk, 0x5B, 0x5C, 0x5D, 0x2C, 0x5F)) return true;                 // Windows, menu, print screen, sleep
    if (vk >= 0xA6 && vk <= 0xAC) return true;                             // browser back, refresh, home ...
    if (vk >= 0xB4 && vk <= 0xB7) return true;                             // launch mail, media, apps
    if (vk >= 0x74 && vk <= 0x87 && vk != 0x75 && vk != 0x76 && vk != 0x77) return true; // F5 to F24, but F6, F7, F8 are the kit's (model, suggestions, font)
    if (In(vk, 0x10, 0x11, 0x12, 0xA0, 0xA1, 0xA2, 0xA3, 0xA4, 0xA5)) return false;   // Shift, Ctrl, Alt themselves
    if (vk == 0x1B) return ctrl || alt || shift;                           // plain Esc passes
    if (altGr) return vk == 0x09 || vk == 0x73;
    if ((vk >= 0x70 && vk <= 0x73) || vk == 0x75 || vk == 0x76 || vk == 0x77) return ctrl || alt || shift;             // F1 to F4 alone: the kit's
    if (alt) return ctrl || !In(vk, 0x0D, 0x30, 0x24, 0x25, 0x26, 0x27, 0x28);   // Alt+Enter, Alt+0, Alt+arrows, Alt+Home: the kit's
    if (ctrl) {
      if (shift) return !In(vk, 0x0D, 0x48, 0x5A, 0x25, 0x26, 0x27, 0x28, 0x24, 0x23);   // Enter, H, Z, moving
      return !In(vk, 0x0D, 0x53, 0x41, 0x43, 0x56, 0x58, 0x59, 0x5A,       // Enter, S A C V X Y Z
                     0x25, 0x26, 0x27, 0x28, 0x24, 0x23, 0x08, 0x2E);      // moving, deleting
    }
    return false;
  }

  static IntPtr OnKey(int code, IntPtr w, IntPtr l) {
    int m = (int)w;
    if (code >= 0 && (m == 0x100 || m == 0x104) && GetForegroundWindow() == window) {
      int vk = Marshal.ReadInt32(l);
      bool altGr = Down(0xA5), ctrl = Down(0x11), alt = Down(0x12), shift = Down(0x10);
      if (Block(vk, ctrl, alt, shift, altGr)) return (IntPtr)1;
      if (vk == 0x1B) { IntPtr r = CallNextHookEx(hook, code, w, l); System.Windows.Forms.Application.ExitThread(); return r; }
    }
    return CallNextHookEx(hook, code, w, l);
  }

  static uint thread;
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] static extern bool PostThreadMessage(uint id, uint msg, IntPtr w, IntPtr l);
  static void Say(string s) { Console.WriteLine(s); Console.Out.Flush(); }

  static void Hold(bool dry) {
    thread = GetCurrentThreadId();
    window = IntPtr.Zero;
    for (int i = 0; i < 20 && !dry; i++) {                                 // the browser window in front
      IntPtr f = GetForegroundWindow(); uint pid; GetWindowThreadProcessId(f, out pid);
      try { string n = Process.GetProcessById((int)pid).ProcessName.ToLower(); if (n == "firefox" || n == "chrome" || n == "msedge") { window = f; break; } } catch { }
      Thread.Sleep(50);
    }
    if (window == IntPtr.Zero && !dry) { Say("no browser window in front"); return; }
    if (dry) window = (IntPtr)(-1);                                        // matches no window: blocks nothing
    keep = OnKey;
    hook = SetWindowsHookEx(13, keep, GetModuleHandle(null), 0);
    if (hook == IntPtr.Zero) { Say("Windows refused the keyboard hook"); return; }
    Say("locked");
    System.Windows.Forms.Application.Run();
    UnhookWindowsHookEx(hook);
    Say("unlocked");
  }

  // waits without touching the keyboard; "lock" and "unlock" come from server.mjs, the end of input ends it
  public static void Run(bool dry) {
    Thread t = null; string line;
    while ((line = Console.In.ReadLine()) != null) {
      if (t != null && t.IsAlive) { while (t.IsAlive) { PostThreadMessage(thread, 0x12, IntPtr.Zero, IntPtr.Zero); t.Join(50); } }
      if (line == "lock") { t = new Thread(delegate () { Hold(dry); }); t.IsBackground = true; t.Start(); }
    }
    Environment.Exit(0);
  }
}
'@
if ($Test) {
  $cases = @(
    'F11 7A 0 0 0 0 1', 'F5 74 0 0 0 0 1', 'F12 7B 0 0 0 0 1', 'Win 5B 0 0 0 0 1', 'Alt+Tab 09 0 1 0 0 1', 'Alt+F4 73 0 1 0 0 1',
    'Ctrl+W 57 1 0 0 0 1', 'Ctrl+T 54 1 0 0 0 1', 'Ctrl+N 4E 1 0 0 0 1', 'Ctrl+Q 51 1 0 0 0 1', 'Ctrl+R 52 1 0 0 0 1', 'Ctrl+Tab 09 1 0 0 0 1',
    'Ctrl+L 4C 1 0 0 0 1', 'Ctrl+F4 73 1 0 0 0 1', 'Ctrl+plus BB 1 0 0 0 1', 'Ctrl+Shift+Q 51 1 0 1 0 1', 'Ctrl+Shift+Esc 1B 1 0 1 0 1',
    'Ctrl+Esc 1B 1 0 0 0 1', 'Alt+Space 20 0 1 0 0 1', 'Alt+Left 25 0 1 0 0 0', 'PrintScreen 2C 0 0 0 0 1', 'Back A6 0 0 0 0 1',
    'Esc 1B 0 0 0 0 0', 'A 41 0 0 0 0 0', 'Enter 0D 0 0 0 0 0', 'Tab 09 0 0 0 0 0', 'F1 70 0 0 0 0 0', 'F4 73 0 0 0 0 0', 'F6 75 0 0 0 0 0', 'F7 76 0 0 0 0 0', 'F8 77 0 0 0 0 0',
    'Ctrl+Enter 0D 1 0 0 0 0', 'Ctrl+Shift+Enter 0D 1 0 1 0 0', 'Alt+Enter 0D 0 1 0 0 0', 'Alt+0 30 0 1 0 0 0', 'Ctrl+S 53 1 0 0 0 0',
    'Ctrl+Z 5A 1 0 0 0 0', 'Ctrl+C 43 1 0 0 0 0', 'Ctrl+V 56 1 0 0 0 0', 'Ctrl+Shift+H 48 1 0 1 0 0', 'AltGr+e-grave BA 1 1 0 1 0', 'Shift+7 37 0 0 1 0 0')
  $bad = 0
  foreach ($c in $cases) {
    $p = $c.Split(' ')
    $got = [FungalLock]::Block([Convert]::ToInt32($p[1], 16), $p[2] -eq '1', $p[3] -eq '1', $p[4] -eq '1', $p[5] -eq '1')
    if ($got -ne ($p[6] -eq '1')) { $bad++; "FAIL $($p[0]) blocked=$got" }
  }
  "$($cases.Count - $bad)/$($cases.Count) passed"
  exit $bad
}
[FungalLock]::Run($Dry.IsPresent)
