#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

use serde::Serialize;
use std::{
    fs::{self, File},
    io::{Read, Seek, SeekFrom},
    path::{Path, PathBuf},
    sync::RwLock,
    time::UNIX_EPOCH,
};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;
use serde::{Deserialize};
use tauri::{PhysicalPosition, PhysicalSize, WebviewWindow};

type Result<T> = std::result::Result<T, String>;

#[derive(Default)]
struct Library {
    root: PathBuf,
    files: Vec<PathBuf>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Video {
    id: usize,
    name: String,
    relative: String,
    path: String,
    size: u64,
    last_modified: u64,
}

#[derive(Serialize)]
struct Collection {
    videos: Vec<Video>,
    cache: bool,
}

fn scan(
    root: &Path,
    folder: &Path,
    paths: &mut Vec<PathBuf>,
    videos: &mut Vec<Video>,
) -> Result<()> {
    for entry in fs::read_dir(folder).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let kind = entry.file_type().map_err(|e| e.to_string())?;
        let path = entry.path();
        if kind.is_dir() {
            if entry.file_name() != ".galeria-cache" && entry.file_name() != ".quadrevo-cache" {
                scan(root, &path, paths, videos)?;
            }
            continue;
        }
        if !kind.is_file() {
            continue;
        }
        let ext = path
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or_default()
            .to_ascii_lowercase();
        if !matches!(
            ext.as_str(),
            "mp4"
                | "mkv"
                | "mov"
                | "avi"
                | "webm"
                | "m4v"
                | "flv"
                | "wmv"
                | "mpg"
                | "mpeg"
                | "ts"
                | "3gp"
                | "ogv"
                | "vob"
        ) {
            continue;
        }
        let metadata = entry.metadata().map_err(|e| e.to_string())?;
        let modified = metadata
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok());
        videos.push(Video {
            id: paths.len(),
            name: entry.file_name().to_string_lossy().into_owned(),
            relative: path
                .strip_prefix(root)
                .unwrap()
                .to_string_lossy()
                .replace('\\', "/"),
            path: path.to_string_lossy().into_owned(),
            size: metadata.len(),
            last_modified: modified.map_or(0, |t| t.as_millis() as u64),
        });
        paths.push(path);
    }
    Ok(())
}

#[tauri::command]
async fn library(
    app: AppHandle,
    choose: bool,
    folder_path: Option<String>,
) -> Result<Option<Collection>> {
    let config = app.path().app_config_dir().map_err(|e| e.to_string())?;
    // Preserve settings from the previous application identifier on first launch.
    if let Some(parent) = config.parent() {
        let legacy = parent.join("local.galeria.videos");
        if legacy.is_dir() {
            fs::create_dir_all(&config).map_err(|e| e.to_string())?;
            for name in ["library.txt", "window.json", "display.json"] {
                let source = legacy.join(name);
                let target = config.join(name);
                if source.is_file() && !target.exists() {
                    fs::copy(source, target).map_err(|e| e.to_string())?;
                }
            }
        }
    }
    let settings = config.join("library.txt");
    let root = if let Some(value) = folder_path {
        let path = PathBuf::from(value);
        if !path.is_absolute() || !path.is_dir() {
            return Err("Invalid folder".into());
        }
        path
    } else if choose {
        let owner = app
            .get_webview_window("main")
            .ok_or("Window unavailable")?;
        let Some(folder) = app
            .dialog()
            .file()
            .set_parent(&owner)
            .set_title("Choose video folder")
            .blocking_pick_folder()
        else {
            return Ok(None);
        };
        folder.into_path().map_err(|e| e.to_string())?
    } else if let Some(path) = std::env::args_os()
        .skip_while(|arg| arg != "--library")
        .nth(1)
    {
        PathBuf::from(path)
    } else {
        let Ok(value) = fs::read_to_string(&settings) else {
            return Ok(None);
        };
        if value.trim().is_empty() {
            return Ok(None);
        }
        PathBuf::from(value)
    };
    let mut paths = Vec::new();
    let mut videos = Vec::new();
    scan(&root, &root, &mut paths, &mut videos)?;
    let cache = fs::create_dir_all(video_cache_dir(&root)).is_ok();
    let scope = app.asset_protocol_scope();
    let state = app.state::<RwLock<Library>>();
    let mut current = state.write().map_err(|e| e.to_string())?;
    for path in &paths {
        scope.allow_file(path).map_err(|e| e.to_string())?;
    }
    if choose && !std::env::args_os().any(|arg| arg == "--library") {
        fs::create_dir_all(config).map_err(|e| e.to_string())?;
        fs::write(settings, root.to_string_lossy().as_bytes()).map_err(|e| e.to_string())?;
    }
    *current = Library { root, files: paths };
    Ok(Some(Collection { videos, cache }))
}

#[tauri::command]
fn forget_library(app: AppHandle, state: State<'_, RwLock<Library>>) -> Result<()> {
    let config = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&config).map_err(|e| e.to_string())?;
    // An empty setting also prevents reimporting the legacy library.
    fs::write(config.join("library.txt"), "").map_err(|e| e.to_string())?;
    *state.write().map_err(|e| e.to_string())? = Library::default();
    Ok(())
}

#[tauri::command]
async fn read_video(
    state: State<'_, RwLock<Library>>,
    id: usize,
    start: u64,
    length: usize,
) -> Result<tauri::ipc::Response> {
    if length > 64 * 1024 * 1024 {
        return Err("Block too large".into());
    }
    let path = state
        .read()
        .map_err(|e| e.to_string())?
        .files
        .get(id)
        .cloned()
        .ok_or("Video unavailable")?;
    let mut file = File::open(path).map_err(|e| e.to_string())?;
    file.seek(SeekFrom::Start(start))
        .map_err(|e| e.to_string())?;
    let mut data = Vec::with_capacity(length);
    file.take(length as u64)
        .read_to_end(&mut data)
        .map_err(|e| e.to_string())?;
    Ok(tauri::ipc::Response::new(data))
}

// Reuse an existing legacy cache so previews and metadata remain available.
fn video_cache_dir(root: &Path) -> PathBuf {
    let current = root.join(".quadrevo-cache");
    let legacy = root.join(".galeria-cache");
    if !current.exists() && legacy.is_dir() { legacy } else { current }
}

fn cache_dir(state: &RwLock<Library>) -> Result<PathBuf> {
    let current = state.read().map_err(|e| e.to_string())?;
    let root = &current.root;
    if root.as_os_str().is_empty() {
        return Err("Folder unavailable".into());
    }
    Ok(video_cache_dir(root))
}

fn cache_file(state: &RwLock<Library>, name: &str) -> Result<PathBuf> {
    let Some((hash, ext)) = name.split_once('.') else {
        return Err("Invalid name".into());
    };
    if hash.len() != 64
        || !hash.bytes().all(|v| v.is_ascii_hexdigit())
        || !matches!(ext, "jpg" | "gif" | "json")
    {
        return Err("Invalid name".into());
    }
    Ok(cache_dir(state)?.join(name))
}

#[tauri::command]
async fn read_metadata_cache(
    state: State<'_, RwLock<Library>>,
    names: Vec<String>,
) -> Result<std::collections::HashMap<String, serde_json::Value>> {
    let mut result = std::collections::HashMap::new();
    for name in names {
        if !name.ends_with(".json") {
            continue;
        }
        let path = cache_file(&state, &name)?;
        if let Ok(bytes) = fs::read(path) {
            if let Ok(value) = serde_json::from_slice(&bytes) {
                result.insert(name, value);
            }
        }
    }
    Ok(result)
}

#[tauri::command]
async fn cache_names(state: State<'_, RwLock<Library>>) -> Result<Vec<String>> {
    let entries = fs::read_dir(cache_dir(&state)?).map_err(|e| e.to_string())?;
    Ok(entries
        .flatten()
        .filter_map(|entry| entry.file_name().into_string().ok())
        .collect())
}

#[tauri::command]
async fn read_cache(
    state: State<'_, RwLock<Library>>,
    name: String,
) -> Result<tauri::ipc::Response> {
    let data = fs::read(cache_file(&state, &name)?).map_err(|e| e.to_string())?;
    Ok(tauri::ipc::Response::new(data))
}

#[tauri::command]
fn write_cache(state: State<'_, RwLock<Library>>, request: tauri::ipc::Request<'_>) -> Result<()> {
    let name = request
        .headers()
        .get("x-cache-name")
        .and_then(|v| v.to_str().ok())
        .ok_or("Nome ausente")?;
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("Invalid data".into());
    };
    let path = cache_file(&state, name)?;
    let temp = path.with_extension(format!("{}.tmp", std::process::id()));
    fs::write(&temp, bytes).map_err(|e| e.to_string())?;
    fs::rename(temp, path).map_err(|e| e.to_string())
}

#[tauri::command]
fn delete_video(state: State<'_, RwLock<Library>>, id: usize, cache_names: Vec<String>) -> Result<Vec<String>> {
    let library = state.read().map_err(|e| e.to_string())?;
    let path = library.files.get(id).ok_or("Video unavailable")?;
    let cache_paths = cache_names.iter()
        .map(|name| {
            let (hash, ext) = name.split_once('.').ok_or("Invalid name")?;
            if hash.len() != 64 || !hash.bytes().all(|v| v.is_ascii_hexdigit())
                || !matches!(ext, "jpg" | "gif" | "json") {
                return Err("Invalid name".to_string());
            }
            Ok(video_cache_dir(&library.root).join(name))
        })
        .collect::<Result<Vec<_>>>()?;
    fs::remove_file(path).map_err(|e| e.to_string())?;
    let mut warnings = Vec::new();
    for cache_path in cache_paths {
        if let Err(error) = fs::remove_file(&cache_path) {
            if error.kind() != std::io::ErrorKind::NotFound {
                warnings.push(format!("{}: {}", cache_path.display(), error));
            }
        }
    }
    Ok(warnings)
}

#[derive(Serialize, Deserialize)]
struct WindowLayout {
    monitor: String,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    maximized: bool,
}

fn layout_path(app: &AppHandle, name: &str) -> Result<PathBuf> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join(name))
}

fn save_window_layout(window: &WebviewWindow) -> Result<()> {
    let Some(monitor) = window.current_monitor().map_err(|e| e.to_string())? else {
        return Ok(());
    };
    let position = window.outer_position().map_err(|e| e.to_string())?;
    let size = window.inner_size().map_err(|e| e.to_string())?;
    let layout = WindowLayout {
        monitor: monitor.name().cloned().unwrap_or_default(),
        x: position.x,
        y: position.y,
        width: size.width,
        height: size.height,
        maximized: window.is_maximized().map_err(|e| e.to_string())?,
    };
    let path = layout_path(window.app_handle(), "window.json")?;
    fs::create_dir_all(path.parent().ok_or("Invalid configuration")?).map_err(|e| e.to_string())?;
    fs::write(path, serde_json::to_vec(&layout).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())
}

fn restore_window_layout(window: &WebviewWindow) -> Result<()> {
    let path = layout_path(window.app_handle(), "window.json")?;
    let Ok(bytes) = fs::read(path) else { return Ok(()) };
    let Ok(layout) = serde_json::from_slice::<WindowLayout>(&bytes) else { return Ok(()) };
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    let Some(monitor) = monitors.iter().find(|m| m.name().cloned().unwrap_or_default() == layout.monitor) else {
        return Ok(());
    };
    let origin = monitor.position();
    let bounds = monitor.size();
    let width = layout.width.min(bounds.width).max(480.min(bounds.width));
    let height = layout.height.min(bounds.height).max(360.min(bounds.height));
    let x = layout.x.clamp(origin.x, origin.x.saturating_add((bounds.width - width) as i32));
    let y = layout.y.clamp(origin.y, origin.y.saturating_add((bounds.height - height) as i32));
    window.set_size(PhysicalSize::new(width, height)).map_err(|e| e.to_string())?;
    window.set_position(PhysicalPosition::new(x, y)).map_err(|e| e.to_string())?;
    if layout.maximized {
        window.maximize().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[derive(Serialize, Deserialize)]
struct DisplayPreferences {
    card_width: u32,
    html_zoom: u32,
}

#[tauri::command]
fn display_preferences(app: AppHandle) -> Result<Option<DisplayPreferences>> {
    let path = layout_path(&app, "display.json")?;
    Ok(fs::read(path).ok().and_then(|bytes| serde_json::from_slice(&bytes).ok()))
}

#[tauri::command]
fn save_display_preferences(app: AppHandle, preferences: DisplayPreferences) -> Result<()> {
    let path = layout_path(&app, "display.json")?;
    fs::create_dir_all(path.parent().ok_or("Invalid configuration")?).map_err(|e| e.to_string())?;
    fs::write(path, serde_json::to_vec(&preferences).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn language_preference(app: AppHandle) -> Result<Option<String>> {
    let path = layout_path(&app, "language.txt")?;
    Ok(fs::read_to_string(path).ok().filter(|value| matches!(value.as_str(), "auto" | "en-US" | "pt-BR")))
}

#[tauri::command]
fn save_language_preference(app: AppHandle, language: String) -> Result<()> {
    if !matches!(language.as_str(), "auto" | "en-US" | "pt-BR") {
        return Err("Invalid language".into());
    }
    let path = layout_path(&app, "language.txt")?;
    fs::create_dir_all(path.parent().ok_or("Invalid configuration")?).map_err(|e| e.to_string())?;
    fs::write(path, language).map_err(|e| e.to_string())
}

#[tauri::command]
fn window_action(window: WebviewWindow, action: String) -> Result<()> {
    let result = match action.as_str() {
        "drag" => window.start_dragging(),
        "minimize" => window.minimize(),
        "maximize" => {
            if window.is_maximized().map_err(|e| e.to_string())? {
                window.unmaximize()
            } else {
                window.maximize()
            }
        }
        "close" => window.close(),
        _ => return Err("Invalid window action".into()),
    };
    result.map_err(|e| e.to_string())
}

#[tauri::command]
fn window_is_maximized(window: WebviewWindow) -> Result<bool> {
    window.is_maximized().map_err(|e| e.to_string())
}

#[tauri::command]
fn resize_window(window: tauri::Window, edge: String) -> Result<()> {
    if window.is_maximized().map_err(|e| e.to_string())? {
        return Ok(());
    }
    let direction = match edge.as_str() {
        "n" => tauri_runtime::ResizeDirection::North,
        "s" => tauri_runtime::ResizeDirection::South,
        "e" => tauri_runtime::ResizeDirection::East,
        "w" => tauri_runtime::ResizeDirection::West,
        "ne" => tauri_runtime::ResizeDirection::NorthEast,
        "nw" => tauri_runtime::ResizeDirection::NorthWest,
        "se" => tauri_runtime::ResizeDirection::SouthEast,
        "sw" => tauri_runtime::ResizeDirection::SouthWest,
        _ => return Err("Invalid edge".into()),
    };
    window.start_resize_dragging(direction).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .manage(RwLock::new(Library::default()))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = restore_window_layout(&window);
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                if let Some(webview) = window.app_handle().get_webview_window(window.label()) {
                    let _ = save_window_layout(&webview);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            display_preferences,
            save_display_preferences,
            language_preference,
            save_language_preference,
            window_action,
            window_is_maximized,
            resize_window,
            library,
            forget_library,
            read_video,
            cache_names,
            read_metadata_cache,
            read_cache,
            write_cache,
            delete_video
        ])
        .run(tauri::generate_context!())
        .expect("Falha ao iniciar Quadrevo");
}
