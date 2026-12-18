export const rust = `use mac_permission_guide::{Error, Permission, Status};

// 仅在用户点击「去授权」时调用
pub fn on_click() -> Result<Status, Error> {
    Permission::ScreenRecording.open_settings()
}

// 应用重新获得焦点时调用，不弹出设置
pub fn can_record() -> Result<bool, Error> {
    Ok(Permission::ScreenRecording.status()? == Status::Granted)
}`;

export const tauri = `use mac_permission_guide::Permission;

#[tauri::command]
async fn screen_recording(
    window: tauri::Window,
    open: bool,
) -> Result<&'static str, String> {
    // 只允许受信任的本地窗口调用
    if window.label() != "main" {
        return Err("不允许此窗口访问".into());
    }
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    window.run_on_main_thread(move || {
        let screen = Permission::ScreenRecording;
        let result = if open {
            screen.open_settings()
        } else {
            screen.status()
        };
        let _ = tx.try_send(result);
    }).map_err(|e| e.to_string())?;

    rx.recv().await.ok_or("窗口已关闭")?
        .map(|status| status.as_str())
        .map_err(|e| format!("{e:?}"))
}`;

export const react = `import { invoke } from '@tauri-apps/api/core'
import {
  PermissionRow, usePermissionGuide,
  type PermissionAdapter, type PermissionStatus,
} from 'mac-permission-guide-react'

const screen = (open: boolean) =>
  invoke<PermissionStatus>('screen_recording', { open })

const adapter: PermissionAdapter = {
  status: () => screen(false),
  openSettings: () => screen(true),
}

export function RecordingAccess() {
  const guide = usePermissionGuide(adapter)
  return (
    <>
      <PermissionRow guide={guide} label="屏幕录制权限" locale="zh" />
      {guide.failed && <button onClick={guide.refresh}>重新检测</button>}
    </>
  )
}`;

export const appkit = `#import "PermissionGuide.h"

// 在主线程的按钮回调里调用
MPGState openRecordingSettings(void) {
    return MPGOpenSettings(MPGScreenRecording);
}

// 回到应用后检查结果
int canRecord(void) {
    return MPGReadStatus(MPGScreenRecording) == MPGGranted;
}`;
