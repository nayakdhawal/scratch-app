// Prevents an extra console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::ffi::{CStr, CString};

#[cfg(target_os = "macos")]
extern "C" {
    fn ocr_image_path(path: *const std::os::raw::c_char) -> *mut std::os::raw::c_char;
    fn free_ocr_string(ptr: *mut std::os::raw::c_char);
}

#[tauri::command]
fn ocr_image_base64(data: String) -> Result<String, String> {
    #[cfg(target_os = "macos")]
    {
        use std::io::Write;

        // Decode base64 image data
        let bytes = base64_decode(&data).map_err(|e| e.to_string())?;

        // Write to a temp file
        let tmp_path = std::env::temp_dir().join(format!("scratch_ocr_{}.png", std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .subsec_nanos()));
        {
            let mut f = std::fs::File::create(&tmp_path).map_err(|e| e.to_string())?;
            f.write_all(&bytes).map_err(|e| e.to_string())?;
        }

        let path_str = tmp_path.to_str().ok_or("bad path")?;
        let c_path = CString::new(path_str).map_err(|e| e.to_string())?;

        let result = unsafe {
            let ptr = ocr_image_path(c_path.as_ptr());
            if ptr.is_null() {
                let _ = std::fs::remove_file(&tmp_path);
                return Err("OCR returned no text".to_string());
            }
            let text = CStr::from_ptr(ptr).to_string_lossy().into_owned();
            free_ocr_string(ptr);
            text
        };

        let _ = std::fs::remove_file(&tmp_path);
        Ok(result)
    }
    #[cfg(not(target_os = "macos"))]
    Err("OCR is only supported on macOS".to_string())
}

// Minimal base64 decoder (avoids adding a crate)
fn base64_decode(input: &str) -> Result<Vec<u8>, &'static str> {
    const TABLE: &[u8; 128] = b"\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\
                                  \xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\
                                  \xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\xff\x3e\xff\xff\xff\x3f\
                                  \x34\x35\x36\x37\x38\x39\x3a\x3b\x3c\x3d\xff\xff\xff\xff\xff\xff\
                                  \xff\x00\x01\x02\x03\x04\x05\x06\x07\x08\x09\x0a\x0b\x0c\x0d\x0e\
                                  \x0f\x10\x11\x12\x13\x14\x15\x16\x17\x18\x19\xff\xff\xff\xff\xff\
                                  \xff\x1a\x1b\x1c\x1d\x1e\x1f\x20\x21\x22\x23\x24\x25\x26\x27\x28\
                                  \x29\x2a\x2b\x2c\x2d\x2e\x2f\x30\x31\x32\x33\xff\xff\xff\xff\xff";
    let input = input.trim().trim_end_matches('=');
    let mut out = Vec::with_capacity(input.len() * 3 / 4 + 1);
    let chars: Vec<u8> = input.bytes().filter(|b| !b" \t\r\n".contains(b)).collect();
    for chunk in chars.chunks(4) {
        let get = |i: usize| -> Result<u8, &'static str> {
            let b = *chunk.get(i).unwrap_or(&b'A');
            if b as usize >= 128 { return Err("invalid base64"); }
            let v = TABLE[b as usize];
            if v == 0xff { return Err("invalid base64 char"); }
            Ok(v)
        };
        let a = get(0)?; let b = get(1)?;
        out.push((a << 2) | (b >> 4));
        if chunk.len() > 2 { let c = get(2)?; out.push((b << 4) | (c >> 2)); }
        if chunk.len() > 3 { let c = get(2)?; let d = get(3)?; out.push((c << 6) | d); }
    }
    Ok(out)
}

#[tauri::command]
async fn check_for_updates(app: tauri::AppHandle) -> Result<String, String> {
    match app.updater().check().await {
        Ok(update) => {
            if update.is_update_available() {
                Ok(format!("available:{}", update.latest_version()))
            } else {
                Ok("up_to_date".to_string())
            }
        }
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
async fn install_update(app: tauri::AppHandle) -> Result<(), String> {
    match app.updater().check().await {
        Ok(update) => {
            if update.is_update_available() {
                update.download_and_install().await.map_err(|e| e.to_string())?;
            }
            Ok(())
        }
        Err(e) => Err(e.to_string()),
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .invoke_handler(tauri::generate_handler![ocr_image_base64, check_for_updates, install_update])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
