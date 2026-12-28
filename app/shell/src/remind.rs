//! Small messages in the corner of the screen. Windows shows them, so its own rules for quiet times count.

use tauri::{AppHandle, WebviewWindow};
use tauri_plugin_notification::NotificationExt;

#[tauri::command]
pub fn remind(app: AppHandle, window: WebviewWindow, title: String, text: String) -> Result<(), String> {
    crate::from_main(&window)?;
    app.notification().builder().title(title).body(text).show().map_err(|e| e.to_string())
}
