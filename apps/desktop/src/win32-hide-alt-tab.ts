import type { BrowserWindow } from 'electron'

const GWL_EXSTYLE = -20
const WS_EX_TOOLWINDOW = 0x00000080
const WS_EX_APPWINDOW = 0x00040000

type Win32Api = {
  readHwnd: (win: BrowserWindow) => bigint
  getExStyle: (hwnd: bigint) => bigint
  setExStyle: (hwnd: bigint, style: bigint) => void
}

let win32Api: Win32Api | null | undefined

function loadWin32Api(): Win32Api | null {
  if (process.platform !== 'win32') return null
  if (win32Api !== undefined) return win32Api

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const koffi = require('koffi') as typeof import('koffi')
    const user32 = koffi.load('user32.dll')
    const getWindowLongPtrW = user32.func(
      'intptr_t __stdcall GetWindowLongPtrW(intptr_t hWnd, int nIndex)',
    )
    const setWindowLongPtrW = user32.func(
      'intptr_t __stdcall SetWindowLongPtrW(intptr_t hWnd, int nIndex, intptr_t dwNewLong)',
    )

    win32Api = {
      readHwnd(win) {
        const handle = win.getNativeWindowHandle()
        return handle.length >= 8
          ? handle.readBigInt64LE(0)
          : BigInt(handle.readUInt32LE(0))
      },
      getExStyle(hwnd) {
        return BigInt(getWindowLongPtrW(hwnd, GWL_EXSTYLE))
      },
      setExStyle(hwnd, style) {
        setWindowLongPtrW(hwnd, GWL_EXSTYLE, style)
      },
    }
  } catch {
    win32Api = null
  }

  return win32Api
}

export function hideWindowFromAltTab(win: BrowserWindow): void {
  const api = loadWin32Api()
  if (!api || win.isDestroyed()) return

  const hwnd = api.readHwnd(win)
  const current = api.getExStyle(hwnd)
  const next = (current & ~BigInt(WS_EX_APPWINDOW)) | BigInt(WS_EX_TOOLWINDOW)
  api.setExStyle(hwnd, next)
}

export function restoreWindowInAltTab(win: BrowserWindow): void {
  const api = loadWin32Api()
  if (!api || win.isDestroyed()) return

  const hwnd = api.readHwnd(win)
  const current = api.getExStyle(hwnd)
  const next = (current & ~BigInt(WS_EX_TOOLWINDOW)) | BigInt(WS_EX_APPWINDOW)
  api.setExStyle(hwnd, next)
}
