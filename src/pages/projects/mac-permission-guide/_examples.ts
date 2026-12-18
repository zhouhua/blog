import type { Scenario } from './_scenarios';

export function examplesFor({ feature, id }: Scenario) {
  const cargo = `cargo add mac-permission-guide${feature ? ` --features ${feature}` : ''}`;
  const macro = feature && `MPG_${feature.toUpperCase().replaceAll('-', '_')}=1`;
  const kind = id.charAt(0).toLowerCase() + id.slice(1);

  const rust = `use mac_permission_guide::{Error, Permission, Status};

// 仅在用户点击「去授权」时调用
pub fn on_click() -> Result<Status, Error> {
    Permission::${id}.open_settings()
}

// 应用重新获得焦点时查询状态
pub fn refresh() -> Result<Status, Error> {
    Permission::${id}.status()
}`;

  const tauri = `use mac_permission_guide::Permission;

#[tauri::command]
async fn permission_guide(
    window: tauri::Window,
    open: bool,
) -> Result<&'static str, String> {
    // 只允许受信任的本地窗口调用
    if window.label() != "main" {
        return Err("不允许此窗口访问".into());
    }
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    window.run_on_main_thread(move || {
        let permission = Permission::${id};
        let result = if open {
            permission.open_settings()
        } else {
            permission.status()
        };
        let _ = tx.try_send(result);
    }).map_err(|e| e.to_string())?;

    rx.recv().await.ok_or("窗口已关闭")?
        .map(|status| status.as_str())
        .map_err(|e| format!("{e:?}"))
}`;

  const react = `import { invoke } from '@tauri-apps/api/core'
import {
  PermissionRow, usePermissionGuide,
  type PermissionAdapter, type PermissionStatus,
} from 'mac-permission-guide-react'

const permission = (open: boolean) =>
  invoke<PermissionStatus>('permission_guide', { open })

const adapter: PermissionAdapter = {
  status: () => permission(false),
  openSettings: () => permission(true),
}

export function AccessSettings() {
  const guide = usePermissionGuide(adapter)
  return (
    <>
      <PermissionRow guide={guide} permission="${kind}" />
      {guide.failed && <button onClick={guide.refresh}>重新检测</button>}
    </>
  )
}`;

  const appkit = `#import "PermissionGuide.h"

// 在主线程的按钮回调里调用
MPGState openGuide(void) {
    return MPGOpenSettings(MPG${id});
}

// 回到应用后检查结果
MPGState refreshGuide(void) {
    return MPGReadStatus(MPG${id});
}`;

  return { appkit, cargo, macro, react, rust, tauri };
}
