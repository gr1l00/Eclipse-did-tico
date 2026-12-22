// Atualização do app desktop pelas GitHub Releases.
//
// Instalação automática funciona no instalador do Windows (NSIS), no macOS (.app
// instalado fora de /Volumes e sem App Translocation) e no Linux (AppImage e .deb)
// quando a chave pública de assinatura está configurada. No .zip portátil do Windows,
// em apps macOS abertos direto do .dmg/App Translocation e em builds sem chave pública,
// o app consulta o manifesto estático latest.json (com fallback para a API de releases
// do GitHub), mostra as novidades e abre a página de download no navegador.
//
// Estados: idle -> checking -> up-to-date | available | error | unsupported
//          available -> downloading -> downloaded -> installing -> (reinicia)
// Falhas de download voltam para "available" com `error` preenchido (permite tentar
// de novo); falha ao instalar vai para "install-error", cuja saída é a página de releases.

use std::error::Error as StdError;
use std::path::{Path, PathBuf};
use std::sync::{
    atomic::{AtomicBool, AtomicU64, Ordering},
    Mutex, OnceLock,
};
use std::time::Duration;

use semver::Version;
use serde::{Deserialize, Serialize};
use tauri::{
    utils::{config::BundleType, platform::bundle_type},
    AppHandle, Emitter, Manager,
};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_updater::{Update, UpdaterExt};
use tokio::sync::Notify;

const RELEASES_URL: &str = "https://github.com/gr1l00/Eclipse-did-tico/releases/latest";
const LATEST_MANIFEST_URL: &str =
    "https://github.com/gr1l00/Eclipse-did-tico/releases/latest/download/latest.json";
const GITHUB_LATEST_RELEASE_API: &str =
    "https://api.github.com/repos/gr1l00/Eclipse-did-tico/releases/latest";
const BACKGROUND_CHECK_DELAY_SECS: u64 = 10;
const BACKGROUND_CHECK_INTERVAL_SECS: u64 = 6 * 60 * 60;
const CONNECT_TIMEOUT_SECS: u64 = 10;
const CHECK_TIMEOUT_SECS: u64 = 15;
const DOWNLOAD_READ_TIMEOUT_SECS: u64 = 30;
const PORTABLE_MARKER_FILE: &str = "prisma-portable.txt";

static REMOTE_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
static NEXT_TEMP_FILE_ID: AtomicU64 = AtomicU64::new(1);

const DOWNLOAD_ERROR: &str = "Falha ao baixar a atualização.";
const INSTALL_ERROR: &str =
    "Não foi possível instalar a atualização. Baixe a versão nova pela página de download.";
const BROWSER_ERROR: &str = "Não foi possível abrir o navegador.";
const OFFLINE_ERROR: &str = "Sem conexão com a internet.";
const CHECK_ERROR: &str = "Não foi possível verificar atualizações.";

const MAX_NOTE_ITEMS: usize = 12;
const MAX_NOTE_CHARS: usize = 400;

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ReleaseNoteSection {
    pub section: String,
    pub items: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdaterState {
    pub status: String,
    pub current_version: String,
    pub version: String,
    pub percent: u8,
    pub error: String,
    pub can_auto_install: bool,
    pub notes: Vec<ReleaseNoteSection>,
}

impl UpdaterState {
    fn initial() -> Self {
        Self {
            status: if cfg!(debug_assertions) {
                "unsupported".into()
            } else {
                "idle".into()
            },
            current_version: String::new(),
            version: String::new(),
            percent: 0,
            error: String::new(),
            can_auto_install: false,
            notes: Vec::new(),
        }
    }
}

struct TempUpdateFile(PathBuf);

impl TempUpdateFile {
    fn write_new(dir: &Path, bytes: Vec<u8>) -> std::io::Result<Self> {
        std::fs::create_dir_all(dir)?;
        let id = NEXT_TEMP_FILE_ID.fetch_add(1, Ordering::Relaxed);
        let pid = std::process::id();
        let path = dir.join(format!("prisma-update-{pid}-{id}.bin"));
        if let Err(err) = std::fs::write(&path, &bytes) {
            let _ = std::fs::remove_file(&path);
            return Err(err);
        }
        drop(bytes);
        Ok(Self(path))
    }

    fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for TempUpdateFile {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.0);
    }
}

fn update_cache_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .app_cache_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("prisma"))
        .join("updater")
}

fn cleanup_cached_updates(app: &AppHandle) {
    let dir = update_cache_dir(app);
    if dir.exists() {
        let _ = std::fs::remove_dir_all(&dir);
    }
}

struct PendingUpdate {
    update: Update,
    downloaded_file: Option<TempUpdateFile>,
}

pub struct UpdaterManager {
    state: Mutex<UpdaterState>,
    pending: tauri::async_runtime::Mutex<Option<PendingUpdate>>,
    check_done: Notify,
    installing: AtomicBool,
    menu_initiated: AtomicBool,
}

impl UpdaterManager {
    pub fn new() -> Self {
        Self {
            state: Mutex::new(UpdaterState::initial()),
            pending: tauri::async_runtime::Mutex::new(None),
            check_done: Notify::new(),
            installing: AtomicBool::new(false),
            menu_initiated: AtomicBool::new(false),
        }
    }

    fn snapshot(&self) -> UpdaterState {
        self.state.lock().unwrap_or_else(|e| e.into_inner()).clone()
    }

    fn update_state(
        &self,
        app: &AppHandle,
        mutate: impl FnOnce(&mut UpdaterState),
    ) -> UpdaterState {
        let next = {
            let mut guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
            mutate(&mut guard);
            guard.clone()
        };
        let _ = app.emit("updater:state", &next);
        next
    }

    /// Grava o resultado de um check apenas se o estado ainda for "checking".
    fn finish_check(
        &self,
        app: &AppHandle,
        mutate: impl FnOnce(&mut UpdaterState),
    ) -> UpdaterState {
        let (next, changed) = {
            let mut guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
            if guard.status == "checking" {
                mutate(&mut guard);
                (guard.clone(), true)
            } else {
                (guard.clone(), false)
            }
        };
        if changed {
            let _ = app.emit("updater:state", &next);
        }
        self.check_done.notify_waiters();
        next
    }
}

#[derive(Deserialize)]
struct StaticLatestManifest {
    version: String,
    #[serde(default)]
    notes: Option<String>,
}

#[derive(Deserialize)]
struct GithubRelease {
    tag_name: String,
    #[serde(default)]
    body: Option<String>,
    #[serde(default)]
    draft: bool,
    #[serde(default)]
    prerelease: bool,
}

#[derive(Debug)]
enum RemoteCheckError {
    Network(String),
    Other(String),
}

impl RemoteCheckError {
    fn user_message(&self) -> &'static str {
        match self {
            Self::Network(_) => OFFLINE_ERROR,
            Self::Other(_) => CHECK_ERROR,
        }
    }

    fn detail(&self) -> &str {
        match self {
            Self::Network(s) | Self::Other(s) => s,
        }
    }
}

fn has_updater_pubkey(app: &AppHandle) -> bool {
    app.config()
        .plugins
        .0
        .get("updater")
        .and_then(|v| v.get("pubkey"))
        .and_then(|v| v.as_str())
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false)
}

#[cfg(target_os = "windows")]
fn is_windows_portable() -> bool {
    if std::env::var_os("PRISMA_PORTABLE").is_some() {
        return true;
    }
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(dir) = exe_path.parent() {
            return dir.join(PORTABLE_MARKER_FILE).exists();
        }
    }
    false
}

#[cfg(not(target_os = "windows"))]
fn is_windows_portable() -> bool {
    let _ = PORTABLE_MARKER_FILE;
    false
}

fn is_macos_updatable_bundle_path(exe_path: &Path) -> bool {
    let Some(macos_dir) = exe_path.parent() else {
        return false;
    };
    if macos_dir.file_name().and_then(|n| n.to_str()) != Some("MacOS") {
        return false;
    }
    let Some(contents_dir) = macos_dir.parent() else {
        return false;
    };
    if contents_dir.file_name().and_then(|n| n.to_str()) != Some("Contents") {
        return false;
    }
    let Some(bundle_dir) = contents_dir.parent() else {
        return false;
    };
    if !bundle_dir
        .extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case("app"))
    {
        return false;
    }
    if bundle_dir
        .components()
        .any(|c| c.as_os_str() == "AppTranslocation")
    {
        return false;
    }
    // Imagens .dmg montadas ficam em /Volumes/<nome> (somente leitura).
    if bundle_dir.starts_with("/Volumes") {
        return false;
    }
    true
}

fn detect_can_auto_install(app: &AppHandle) -> bool {
    if cfg!(debug_assertions) || !has_updater_pubkey(app) {
        return false;
    }
    let kind = bundle_type();
    if cfg!(target_os = "windows") {
        return matches!(kind, Some(BundleType::Nsis)) && !is_windows_portable();
    }
    if cfg!(target_os = "linux") {
        return match kind {
            Some(BundleType::AppImage) => std::env::var_os("APPIMAGE").is_some(),
            Some(BundleType::Deb) => true,
            _ => false,
        };
    }
    if cfg!(target_os = "macos") {
        return matches!(kind, Some(BundleType::App))
            && tauri::utils::platform::current_exe()
                .map(|exe| is_macos_updatable_bundle_path(&exe))
                .unwrap_or(false);
    }
    false
}

fn is_offline_mode() -> bool {
    std::env::var("PRISMA_OFFLINE")
        .ok()
        .map(|v| matches!(v.trim().to_ascii_lowercase().as_str(), "1" | "true" | "yes"))
        .unwrap_or(false)
}

pub fn init(app: &AppHandle) {
    cleanup_cached_updates(app);

    let version = app.package_info().version.to_string();
    let can_auto = detect_can_auto_install(app);
    let manager = app.state::<UpdaterManager>();
    manager.update_state(app, |s| {
        s.current_version = version;
        s.can_auto_install = can_auto;
        s.status = if cfg!(debug_assertions) {
            "unsupported".into()
        } else {
            "idle".into()
        };
    });

    if cfg!(debug_assertions) || is_offline_mode() {
        return;
    }

    let bg_app = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(BACKGROUND_CHECK_DELAY_SECS)).await;
        let _ = perform_check(&bg_app).await;

        let mut interval =
            tokio::time::interval(Duration::from_secs(BACKGROUND_CHECK_INTERVAL_SECS));
        interval.tick().await;
        loop {
            interval.tick().await;
            let _ = perform_check(&bg_app).await;
        }
    });
}

fn text_indicates_network_error(text: &str) -> bool {
    let lower = text.to_ascii_lowercase();
    lower.contains("dns")
        || lower.contains("failed to lookup")
        || lower.contains("timed out")
        || lower.contains("timeout")
        || lower.contains("connection refused")
        || lower.contains("connection reset")
        || lower.contains("network is unreachable")
        || lower.contains("no route to host")
        || lower.contains("tcp connect")
        || lower.contains("error sending request")
        || lower.contains("offline")
        || lower.contains("enotfound")
}

fn error_chain_is_network(err: &(dyn StdError + 'static)) -> bool {
    let mut current: Option<&(dyn StdError + 'static)> = Some(err);
    while let Some(e) = current {
        if text_indicates_network_error(&e.to_string()) {
            return true;
        }
        current = e.source();
    }
    false
}

fn reqwest_error_to_check_error(err: reqwest::Error) -> RemoteCheckError {
    let detail = err.to_string();
    if err.is_connect() || err.is_timeout() || error_chain_is_network(&err) {
        RemoteCheckError::Network(detail)
    } else {
        RemoteCheckError::Other(detail)
    }
}

fn parse_semver(raw: &str) -> Option<Version> {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    Version::parse(trimmed).ok()
}

fn is_newer_version(current: &str, candidate: &str) -> bool {
    match (parse_semver(current), parse_semver(candidate)) {
        (Some(cur), Some(cand)) => cand > cur,
        _ => false,
    }
}

fn translate_section(title: &str) -> String {
    match title.trim().to_ascii_lowercase().as_str() {
        "added" => "Novidades".into(),
        "changed" => "Mudanças".into(),
        "fixed" => "Correções".into(),
        "removed" => "Removidos".into(),
        "deprecated" => "Em desuso".into(),
        "security" => "Segurança".into(),
        _ => title.trim().to_string(),
    }
}

fn is_html_tag_start(bytes: &[u8], lt_pos: usize) -> bool {
    matches!(
        bytes.get(lt_pos + 1).copied(),
        Some(b) if b.is_ascii_alphabetic() || b == b'/' || b == b'!'
    )
}

fn strip_html_tags(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'<' && is_html_tag_start(bytes, i) {
            if let Some(rel_end) = input[i + 1..].find('>') {
                i = i + 1 + rel_end + 1;
                continue;
            }
        }
        let ch = input[i..].chars().next().unwrap();
        out.push(ch);
        i += ch.len_utf8();
    }
    out
}

fn decode_html_entities(input: &str) -> String {
    let mut result = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(amp) = rest.find('&') {
        result.push_str(&rest[..amp]);
        let after = &rest[amp + 1..];
        if let Some(semi) = after.find(';') {
            let entity = &after[..semi];
            let decoded = match entity {
                "quot" => Some("\"".to_string()),
                "apos" | "#39" => Some("'".to_string()),
                "lt" => Some("<".to_string()),
                "gt" => Some(">".to_string()),
                "nbsp" => Some(" ".to_string()),
                "amp" => Some("&".to_string()),
                _ if entity.starts_with("#x") || entity.starts_with("#X") => {
                    u32::from_str_radix(&entity[2..], 16)
                        .ok()
                        .map(|code| char::from_u32(code).unwrap_or('\u{fffd}').to_string())
                }
                _ if entity.starts_with('#') => entity[1..]
                    .parse::<u32>()
                    .ok()
                    .map(|code| char::from_u32(code).unwrap_or('\u{fffd}').to_string()),
                _ => None,
            };
            if let Some(ch) = decoded {
                result.push_str(&ch);
                rest = &after[semi + 1..];
                continue;
            }
        }
        result.push('&');
        rest = after;
    }
    result.push_str(rest);
    result
}

fn strip_markdown_inline(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let bytes = input.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'[' {
            if let Some(close_bracket) = input[i + 1..].find(']') {
                let after_bracket = i + 1 + close_bracket + 1;
                if after_bracket < bytes.len() && bytes[after_bracket] == b'(' {
                    if let Some(close_paren) = input[after_bracket + 1..].find(')') {
                        out.push_str(&input[i + 1..i + 1 + close_bracket]);
                        i = after_bracket + 1 + close_paren + 1;
                        continue;
                    }
                }
            }
        }
        let ch = input[i..].chars().next().unwrap();
        if ch != '`' {
            out.push(ch);
        }
        i += ch.len_utf8();
    }
    out.replace("**", "").replace("__", "")
}

fn clean_note_text(raw: &str) -> String {
    let stripped = strip_html_tags(raw);
    let decoded = decode_html_entities(&stripped);
    let unformatted = strip_markdown_inline(&decoded);
    let collapsed = unformatted.split_whitespace().collect::<Vec<_>>().join(" ");
    if collapsed.chars().count() > MAX_NOTE_CHARS {
        let prefix: String = collapsed.chars().take(MAX_NOTE_CHARS - 1).collect();
        format!("{prefix}…")
    } else {
        collapsed
    }
}

fn find_next_li(lower: &str, from: usize) -> Option<usize> {
    let mut search = from;
    while let Some(off) = lower[search..].find("<li") {
        let pos = search + off;
        let next_byte = lower.as_bytes().get(pos + 3).copied();
        if matches!(
            next_byte,
            Some(b'>') | Some(b' ') | Some(b'\t') | Some(b'\n') | Some(b'\r')
        ) {
            return Some(pos);
        }
        search = pos + 3;
    }
    None
}

fn find_next_heading(lower: &str, from: usize) -> Option<(usize, char)> {
    let mut best: Option<(usize, char)> = None;
    for level in '1'..='6' {
        let needle = format!("<h{level}");
        let mut search = from;
        while let Some(off) = lower[search..].find(&needle) {
            let pos = search + off;
            let next_byte = lower.as_bytes().get(pos + 3).copied();
            if matches!(
                next_byte,
                Some(b'>') | Some(b' ') | Some(b'\t') | Some(b'\n') | Some(b'\r')
            ) {
                if best.map_or(true, |(b_pos, _)| pos < b_pos) {
                    best = Some((pos, level));
                }
                break;
            }
            search = pos + 3;
        }
    }
    best
}

/// Converte notas de release (Markdown do CHANGELOG/GitHub ou HTML) em seções de texto puro.
pub fn parse_release_notes(raw: &str) -> Vec<ReleaseNoteSection> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Vec::new();
    }

    let mut sections: Vec<ReleaseNoteSection> = Vec::new();
    let mut total_items = 0usize;

    // `to_ascii_lowercase` preserva exatamente os offsets em bytes de `trimmed`.
    let lower = trimmed.to_ascii_lowercase();
    let is_html = find_next_li(&lower, 0).is_some() || find_next_heading(&lower, 0).is_some();

    if is_html {
        let mut cursor = 0usize;
        while cursor < lower.len() {
            let next_h = find_next_heading(&lower, cursor);
            let next_li = find_next_li(&lower, cursor);

            let choose_heading = match (next_h, next_li) {
                (Some((h_start, _)), Some(li_start)) => h_start < li_start,
                (Some(_), None) => true,
                _ => false,
            };

            if choose_heading {
                let Some((h_start, h_level)) = next_h else {
                    break;
                };
                let Some(open_end) = lower[h_start..].find('>') else {
                    break;
                };
                let content_start = h_start + open_end + 1;
                let close_tag = format!("</h{h_level}>");
                let Some(close_off) = lower[content_start..].find(&close_tag) else {
                    break;
                };
                let title = clean_note_text(&trimmed[content_start..content_start + close_off]);
                if !title.is_empty() {
                    sections.push(ReleaseNoteSection {
                        section: translate_section(&title),
                        items: Vec::new(),
                    });
                }
                cursor = content_start + close_off + close_tag.len();
            } else if let Some(li_start) = next_li {
                let Some(open_end) = lower[li_start..].find('>') else {
                    break;
                };
                let content_start = li_start + open_end + 1;
                let Some(close_off) = lower[content_start..].find("</li>") else {
                    break;
                };
                if total_items < MAX_NOTE_ITEMS {
                    let item = clean_note_text(&trimmed[content_start..content_start + close_off]);
                    if !item.is_empty() {
                        if sections.is_empty() {
                            sections.push(ReleaseNoteSection {
                                section: String::new(),
                                items: Vec::new(),
                            });
                        }
                        if let Some(last) = sections.last_mut() {
                            last.items.push(item);
                            total_items += 1;
                        }
                    }
                }
                cursor = content_start + close_off + 5;
            } else {
                break;
            }
        }
    } else {
        for line in trimmed.lines() {
            let line = line.trim();
            if line.is_empty() {
                continue;
            }
            if let Some(heading) = line.strip_prefix('#') {
                let heading_text = heading.trim_start_matches('#').trim();
                let title = clean_note_text(heading_text);
                if !title.is_empty() {
                    sections.push(ReleaseNoteSection {
                        section: translate_section(&title),
                        items: Vec::new(),
                    });
                }
            } else if let Some(bullet) = line
                .strip_prefix("- ")
                .or_else(|| line.strip_prefix("* "))
                .or_else(|| line.strip_prefix("• "))
            {
                if total_items >= MAX_NOTE_ITEMS {
                    continue;
                }
                let item = clean_note_text(bullet);
                if item.is_empty() {
                    continue;
                }
                if sections.is_empty() {
                    sections.push(ReleaseNoteSection {
                        section: String::new(),
                        items: Vec::new(),
                    });
                }
                if let Some(last) = sections.last_mut() {
                    last.items.push(item);
                    total_items += 1;
                }
            }
        }
    }

    sections
        .into_iter()
        .filter(|s| !s.items.is_empty())
        .collect()
}

fn ensure_rustls_provider() {
    if rustls::crypto::CryptoProvider::get_default().is_none() {
        let _ = rustls::crypto::ring::default_provider().install_default();
    }
}

fn build_remote_client(current_version: &str) -> Result<reqwest::Client, RemoteCheckError> {
    ensure_rustls_provider();
    reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(CONNECT_TIMEOUT_SECS))
        .read_timeout(Duration::from_secs(DOWNLOAD_READ_TIMEOUT_SECS))
        .timeout(Duration::from_secs(CHECK_TIMEOUT_SECS))
        .user_agent(format!("Prisma/{current_version}"))
        .build()
        .map_err(|e| RemoteCheckError::Other(e.to_string()))
}

fn get_remote_client(current_version: &str) -> Result<&'static reqwest::Client, RemoteCheckError> {
    if let Some(client) = REMOTE_CLIENT.get() {
        return Ok(client);
    }
    let client = build_remote_client(current_version)?;
    Ok(REMOTE_CLIENT.get_or_init(|| client))
}

fn content_type_is_html(content_type: Option<&str>) -> bool {
    content_type
        .map(|ct| {
            let lower = ct.to_ascii_lowercase();
            lower.contains("text/html") || lower.contains("application/xhtml")
        })
        .unwrap_or(false)
}

fn looks_like_captive_portal(content_type: Option<&str>, body: &str) -> bool {
    if content_type_is_html(content_type) {
        return true;
    }
    let prefix: String = body
        .trim_start()
        .chars()
        .take(32)
        .collect::<String>()
        .to_ascii_lowercase();
    prefix.starts_with("<!doctype html")
        || prefix.starts_with("<html")
        || prefix.starts_with("<head")
        || prefix.starts_with("<body")
        || prefix.starts_with("<script")
}

async fn check_remote_release_fallback(
    current_version: &str,
) -> Result<Option<(String, String)>, RemoteCheckError> {
    let client = get_remote_client(current_version)?;

    // Tenta primeiro o manifesto estático latest.json (sem limite de 60 req/h por IP NAT escolar).
    match client.get(LATEST_MANIFEST_URL).send().await {
        Ok(resp) if resp.status().is_success() => {
            let content_type = resp
                .headers()
                .get(reqwest::header::CONTENT_TYPE)
                .and_then(|v| v.to_str().ok())
                .map(str::to_owned);
            if content_type_is_html(content_type.as_deref()) {
                return Err(RemoteCheckError::Network(
                    "Portal cativo detectado (HTML em latest.json)".into(),
                ));
            }
            let body = resp.text().await.map_err(reqwest_error_to_check_error)?;
            if looks_like_captive_portal(content_type.as_deref(), &body) {
                return Err(RemoteCheckError::Network(
                    "Portal cativo detectado (HTML em latest.json)".into(),
                ));
            }
            if let Ok(manifest) = serde_json::from_str::<StaticLatestManifest>(&body) {
                let candidate = manifest
                    .version
                    .trim()
                    .trim_start_matches(['v', 'V'])
                    .to_string();
                return if is_newer_version(current_version, &candidate) {
                    Ok(Some((candidate, manifest.notes.unwrap_or_default())))
                } else {
                    Ok(None)
                };
            }
        }
        Ok(_) => {}
        Err(err) => {
            if err.is_connect() || err.is_timeout() || error_chain_is_network(&err) {
                return Err(reqwest_error_to_check_error(err));
            }
        }
    }

    // Fallback para a API pública de releases do GitHub (ex.: release sem latest.json).
    let response = client
        .get(GITHUB_LATEST_RELEASE_API)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(reqwest_error_to_check_error)?;

    if !response.status().is_success() {
        return Err(RemoteCheckError::Other(format!(
            "GitHub API status {}",
            response.status()
        )));
    }

    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .map(str::to_owned);
    if content_type_is_html(content_type.as_deref()) {
        return Err(RemoteCheckError::Network(
            "Portal cativo detectado (HTML na API do GitHub)".into(),
        ));
    }

    let body = response
        .text()
        .await
        .map_err(reqwest_error_to_check_error)?;
    if looks_like_captive_portal(content_type.as_deref(), &body) {
        return Err(RemoteCheckError::Network(
            "Portal cativo detectado (HTML na API do GitHub)".into(),
        ));
    }

    let release: GithubRelease =
        serde_json::from_str(&body).map_err(|e| RemoteCheckError::Other(e.to_string()))?;
    if release.draft || release.prerelease {
        return Ok(None);
    }

    let candidate = release
        .tag_name
        .trim()
        .trim_start_matches(['v', 'V'])
        .to_string();
    if is_newer_version(current_version, &candidate) {
        Ok(Some((candidate, release.body.unwrap_or_default())))
    } else {
        Ok(None)
    }
}

async fn perform_check(app: &AppHandle) -> UpdaterState {
    let manager = app.state::<UpdaterManager>();
    if cfg!(debug_assertions) {
        return manager.snapshot();
    }

    // Verifica e inicia a transição para "checking" atomicamente sob o mesmo lock.
    let (current_version, can_auto_install, should_wait) = {
        let mut guard = manager.state.lock().unwrap_or_else(|e| e.into_inner());
        match guard.status.as_str() {
            "downloading" | "downloaded" | "installing" | "install-error" => return guard.clone(),
            "checking" => (guard.current_version.clone(), guard.can_auto_install, true),
            _ => {
                guard.status = "checking".into();
                guard.error.clear();
                let snap = guard.clone();
                drop(guard);
                let _ = app.emit("updater:state", &snap);
                (snap.current_version, snap.can_auto_install, false)
            }
        }
    };

    if should_wait {
        // Aguarda o check em andamento terminar para devolver o estado atualizado (ex.: menu).
        loop {
            let notified = manager.check_done.notified();
            let snap = manager.snapshot();
            if snap.status != "checking" {
                return snap;
            }
            notified.await;
        }
    }

    if can_auto_install {
        let updater_builder = app
            .updater_builder()
            .timeout(Duration::from_secs(CHECK_TIMEOUT_SECS))
            .configure_client(|client| {
                client
                    .connect_timeout(Duration::from_secs(CONNECT_TIMEOUT_SECS))
                    .read_timeout(Duration::from_secs(DOWNLOAD_READ_TIMEOUT_SECS))
            });

        #[cfg(target_os = "windows")]
        let updater_builder = {
            let exit_app = app.clone();
            updater_builder.on_before_exit(move || {
                tauri_plugin_single_instance::destroy(&exit_app);
            })
        };

        let updater_res = updater_builder.build();

        match updater_res {
            Ok(updater) => match updater.check().await {
                Ok(Some(mut update)) => {
                    // Mantém o timeout total de 15 s só no check do manifesto JSON;
                    // no download do instalador valem connect_timeout(10 s) e read_timeout(30 s).
                    update.timeout = None;
                    let version = update.version.clone();
                    let notes = parse_release_notes(update.body.as_deref().unwrap_or(""));
                    *manager.pending.lock().await = Some(PendingUpdate {
                        update,
                        downloaded_file: None,
                    });
                    manager.finish_check(app, |s| {
                        s.status = "available".into();
                        s.version = version;
                        s.notes = notes;
                        s.error.clear();
                    })
                }
                Ok(None) => {
                    *manager.pending.lock().await = None;
                    manager.finish_check(app, |s| {
                        s.status = "up-to-date".into();
                        s.version.clear();
                        s.notes.clear();
                        s.error.clear();
                    })
                }
                Err(err) => {
                    eprintln!("[updater] check: {err}");
                    let msg = if error_chain_is_network(&err) {
                        OFFLINE_ERROR
                    } else {
                        CHECK_ERROR
                    };
                    manager.finish_check(app, |s| {
                        s.status = "error".into();
                        s.error = msg.into();
                    })
                }
            },
            Err(err) => {
                eprintln!("[updater] init updater: {err}");
                let msg = if error_chain_is_network(&err) {
                    OFFLINE_ERROR
                } else {
                    CHECK_ERROR
                };
                manager.finish_check(app, |s| {
                    s.status = "error".into();
                    s.error = msg.into();
                })
            }
        }
    } else {
        match check_remote_release_fallback(&current_version).await {
            Ok(Some((version, body))) => {
                let notes = parse_release_notes(&body);
                manager.finish_check(app, |s| {
                    s.status = "available".into();
                    s.version = version;
                    s.notes = notes;
                    s.error.clear();
                })
            }
            Ok(None) => manager.finish_check(app, |s| {
                s.status = "up-to-date".into();
                s.version.clear();
                s.notes.clear();
                s.error.clear();
            }),
            Err(err) => {
                eprintln!("[updater] remote check: {}", err.detail());
                let msg = err.user_message();
                manager.finish_check(app, |s| {
                    s.status = "error".into();
                    s.error = msg.into();
                })
            }
        }
    }
}

fn open_releases_page(app: &AppHandle) -> bool {
    match app.opener().open_url(RELEASES_URL, None::<&str>) {
        Ok(()) => true,
        Err(err) => {
            eprintln!("[updater] open_url: {err}");
            false
        }
    }
}

async fn perform_download(app: &AppHandle) -> UpdaterState {
    let manager = app.state::<UpdaterManager>();

    // Valida e transiciona "available" -> "downloading" atomicamente sob o mesmo lock.
    let (can_auto_install, downloading_state) = {
        let mut guard = manager.state.lock().unwrap_or_else(|e| e.into_inner());
        if guard.status != "available" {
            return guard.clone();
        }
        if !guard.can_auto_install {
            (false, guard.clone())
        } else {
            guard.status = "downloading".into();
            guard.percent = 0;
            guard.error.clear();
            (true, guard.clone())
        }
    };

    if !can_auto_install {
        let opened = open_releases_page(app);
        return manager.update_state(app, |s| {
            s.error = if opened {
                String::new()
            } else {
                BROWSER_ERROR.into()
            };
        });
    }

    let _ = app.emit("updater:state", &downloading_state);

    let pending_update = {
        let mut guard = manager.pending.lock().await;
        guard.take()
    };

    let Some(mut pending) = pending_update else {
        return manager.update_state(app, |s| {
            s.status = "available".into();
            s.percent = 0;
            s.error = DOWNLOAD_ERROR.into();
        });
    };

    let dl_app = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut downloaded_so_far: u64 = 0;
        let mut last_percent: u8 = 0;
        let progress_app = dl_app.clone();

        let result = pending
            .update
            .download(
                move |chunk_len, content_len| {
                    downloaded_so_far += chunk_len as u64;
                    if let Some(total) = content_len.filter(|&t| t > 0) {
                        let pct = ((downloaded_so_far.saturating_mul(100)) / total).min(100) as u8;
                        if pct != last_percent {
                            last_percent = pct;
                            let mgr = progress_app.state::<UpdaterManager>();
                            mgr.update_state(&progress_app, |s| {
                                if s.status == "downloading" {
                                    s.percent = pct;
                                }
                            });
                        }
                    }
                },
                || {},
            )
            .await;

        let mgr = dl_app.state::<UpdaterManager>();
        match result {
            Ok(bytes) => {
                let cache_dir = update_cache_dir(&dl_app);
                let write_res = tauri::async_runtime::spawn_blocking(move || {
                    TempUpdateFile::write_new(&cache_dir, bytes)
                })
                .await;

                match write_res {
                    Ok(Ok(temp_file)) => {
                        let version = pending.update.version.clone();
                        pending.downloaded_file = Some(temp_file);
                        *mgr.pending.lock().await = Some(pending);

                        mgr.update_state(&dl_app, |s| {
                            s.status = "downloaded".into();
                            s.version = version.clone();
                            s.percent = 100;
                            s.error.clear();
                        });

                        if mgr.menu_initiated.swap(false, Ordering::SeqCst) {
                            prompt_restart(dl_app.clone(), version);
                        }
                    }
                    Ok(Err(err)) => {
                        eprintln!("[updater] cache write: {err}");
                        *mgr.pending.lock().await = Some(pending);
                        mgr.update_state(&dl_app, |s| {
                            s.status = "available".into();
                            s.percent = 0;
                            s.error = DOWNLOAD_ERROR.into();
                        });

                        if mgr.menu_initiated.swap(false, Ordering::SeqCst) {
                            show_warning_dialog(dl_app.clone(), "Atualizações", DOWNLOAD_ERROR);
                        }
                    }
                    Err(err) => {
                        eprintln!("[updater] cache task: {err}");
                        *mgr.pending.lock().await = Some(pending);
                        mgr.update_state(&dl_app, |s| {
                            s.status = "available".into();
                            s.percent = 0;
                            s.error = DOWNLOAD_ERROR.into();
                        });

                        if mgr.menu_initiated.swap(false, Ordering::SeqCst) {
                            show_warning_dialog(dl_app.clone(), "Atualizações", DOWNLOAD_ERROR);
                        }
                    }
                }
            }
            Err(err) => {
                eprintln!("[updater] download: {err}");
                *mgr.pending.lock().await = Some(pending);
                mgr.update_state(&dl_app, |s| {
                    s.status = "available".into();
                    s.percent = 0;
                    s.error = DOWNLOAD_ERROR.into();
                });

                if mgr.menu_initiated.swap(false, Ordering::SeqCst) {
                    show_warning_dialog(dl_app.clone(), "Atualizações", DOWNLOAD_ERROR);
                }
            }
        }
    });

    downloading_state
}

async fn perform_install(app: &AppHandle) {
    let manager = app.state::<UpdaterManager>();
    let current = manager.snapshot();
    if current.status != "downloaded" {
        return;
    }
    if manager
        .installing
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return;
    }

    let pending = {
        let mut guard = manager.pending.lock().await;
        guard.take()
    };

    let Some(PendingUpdate {
        update,
        downloaded_file: Some(temp_file),
    }) = pending
    else {
        manager.installing.store(false, Ordering::SeqCst);
        fail_install(app, "Pacote de atualização ausente.");
        return;
    };

    manager.update_state(app, |s| {
        s.status = "installing".into();
        s.error.clear();
    });

    let install_result = tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let bytes = std::fs::read(temp_file.path()).map_err(|e| e.to_string())?;
        // Remove o arquivo temporário antes de chamar install (no Windows o processo encerra).
        drop(temp_file);
        update.install(&bytes).map_err(|e| e.to_string())
    })
    .await;

    match install_result {
        Ok(Ok(())) => {
            #[cfg(not(target_os = "windows"))]
            app.restart();
        }
        Ok(Err(err)) => {
            manager.installing.store(false, Ordering::SeqCst);
            fail_install(app, &err);
        }
        Err(err) => {
            manager.installing.store(false, Ordering::SeqCst);
            fail_install(app, &err.to_string());
        }
    }
}

fn fail_install(app: &AppHandle, detail: &str) {
    eprintln!("[updater] install: {detail}");
    let manager = app.state::<UpdaterManager>();
    let from_menu = manager.menu_initiated.swap(false, Ordering::SeqCst);
    manager.update_state(app, |s| {
        s.status = "install-error".into();
        s.error = INSTALL_ERROR.into();
    });
    if from_menu {
        offer_releases_dialog(app.clone(), INSTALL_ERROR);
    }
}

fn show_info_dialog(app: AppHandle, title: &'static str, message: String) {
    app.dialog()
        .message(message)
        .title(title)
        .kind(MessageDialogKind::Info)
        .buttons(MessageDialogButtons::Ok)
        .show(|_| {});
}

fn show_warning_dialog(app: AppHandle, title: &'static str, message: &str) {
    app.dialog()
        .message(message)
        .title(title)
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::Ok)
        .show(|_| {});
}

fn offer_releases_dialog(app: AppHandle, message: &str) {
    let action_app = app.clone();
    app.dialog()
        .message(message)
        .title("Atualizações")
        .kind(MessageDialogKind::Warning)
        .buttons(MessageDialogButtons::OkCancelCustom(
            "Abrir página de download".into(),
            "Fechar".into(),
        ))
        .show(move |confirmed| {
            if confirmed {
                let opened = open_releases_page(&action_app);
                if !opened {
                    let mgr = action_app.state::<UpdaterManager>();
                    mgr.update_state(&action_app, |s| {
                        s.error = BROWSER_ERROR.into();
                    });
                }
            }
        });
}

fn prompt_restart(app: AppHandle, version: String) {
    let action_app = app.clone();
    app.dialog()
        .message(format!(
            "O Prisma {version} foi baixado.\n\nReinicie o app para concluir a atualização."
        ))
        .title("Atualização pronta")
        .kind(MessageDialogKind::Info)
        .buttons(MessageDialogButtons::OkCancelCustom(
            "Reiniciar agora".into(),
            "Depois".into(),
        ))
        .show(move |confirmed| {
            if confirmed {
                let install_app = action_app.clone();
                let mgr = install_app.state::<UpdaterManager>();
                mgr.menu_initiated.store(true, Ordering::SeqCst);
                tauri::async_runtime::spawn(async move {
                    perform_install(&install_app).await;
                });
            }
        });
}

/// Verificação manual pelo menu nativo do app, com diálogos nativos.
pub fn check_from_menu(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        if cfg!(debug_assertions) {
            show_info_dialog(
                app,
                "Atualizações",
                "A verificação de atualizações só funciona no app instalado.".into(),
            );
            return;
        }

        let manager = app.state::<UpdaterManager>();
        let current = manager.snapshot();
        match current.status.as_str() {
            "downloading" => {
                manager.menu_initiated.store(true, Ordering::SeqCst);
                let version_label = if current.version.is_empty() {
                    "A atualização".to_string()
                } else {
                    format!("O Prisma {}", current.version)
                };
                show_info_dialog(
                    app,
                    "Atualizações",
                    format!(
                        "{version_label} já está sendo baixado em segundo plano ({}%).\n\nVocê será avisado quando o download terminar.",
                        current.percent
                    ),
                );
                return;
            }
            "downloaded" => {
                prompt_restart(app, current.version);
                return;
            }
            "installing" => {
                return;
            }
            "install-error" => {
                offer_releases_dialog(app, INSTALL_ERROR);
                return;
            }
            _ => {}
        }

        let next = perform_check(&app).await;
        match next.status.as_str() {
            "unsupported" => {
                offer_releases_dialog(
                    app,
                    "Esta instalação do Prisma não pode ser atualizada pelo app.",
                );
            }
            "up-to-date" => {
                show_info_dialog(
                    app,
                    "Atualizações",
                    format!(
                        "Você já tem a versão mais recente.\n\nPrisma {}",
                        next.current_version
                    ),
                );
            }
            "error" => {
                show_warning_dialog(app, "Atualizações", &next.error);
            }
            "available" => {
                let detail = if next.can_auto_install {
                    format!(
                        "O Prisma {} está disponível.\n\nVocê usa a versão {}. O download acontece em segundo plano, e você escolhe quando reiniciar.",
                        next.version, next.current_version
                    )
                } else {
                    format!(
                        "O Prisma {} está disponível.\n\nVocê usa a versão {}. A página de download será aberta no navegador.",
                        next.version, next.current_version
                    )
                };
                let primary_label = if next.can_auto_install {
                    "Baixar atualização"
                } else {
                    "Abrir página de download"
                };
                let can_auto = next.can_auto_install;
                let action_app = app.clone();
                app.dialog()
                    .message(detail)
                    .title("Nova versão disponível")
                    .kind(MessageDialogKind::Info)
                    .buttons(MessageDialogButtons::OkCancelCustom(
                        primary_label.into(),
                        "Depois".into(),
                    ))
                    .show(move |confirmed| {
                        if confirmed {
                            if can_auto {
                                action_app
                                    .state::<UpdaterManager>()
                                    .menu_initiated
                                    .store(true, Ordering::SeqCst);
                            }
                            let dl_app = action_app.clone();
                            tauri::async_runtime::spawn(async move {
                                let _ = perform_download(&dl_app).await;
                            });
                        }
                    });
            }
            _ => {}
        }
    });
}

#[tauri::command]
pub fn updater_get_state(app: AppHandle) -> UpdaterState {
    app.state::<UpdaterManager>().snapshot()
}

#[tauri::command]
pub async fn updater_check(app: AppHandle) -> UpdaterState {
    perform_check(&app).await
}

#[tauri::command]
pub async fn updater_download(app: AppHandle) -> UpdaterState {
    perform_download(&app).await
}

#[tauri::command]
pub async fn updater_install(app: AppHandle) -> Result<(), String> {
    perform_install(&app).await;
    Ok(())
}

#[tauri::command]
pub fn updater_open_releases(app: AppHandle) -> bool {
    let opened = open_releases_page(&app);
    if !opened {
        let manager = app.state::<UpdaterManager>();
        manager.update_state(&app, |s| {
            s.error = BROWSER_ERROR.into();
        });
    }
    opened
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_semver_versions() {
        assert!(is_newer_version("0.1.3", "0.2.0"));
        assert!(is_newer_version("0.1.3", "v0.1.4"));
        assert!(is_newer_version("0.2.0-rc.1", "0.2.0"));
        assert!(is_newer_version("0.2.0-rc.9", "0.2.0-rc.10"));
        assert!(!is_newer_version("0.2.0", "0.2.0"));
        assert!(!is_newer_version("0.2.0", "0.1.9"));
        assert!(!is_newer_version("0.2.0", "0.2.0-rc.1"));
        assert!(!is_newer_version("0.2.0-rc.10", "0.2.0-rc.9"));
    }

    #[test]
    fn parses_markdown_release_notes_and_translates_sections() {
        let md = "### Added\n- Novo app **Tauri** com [link](https://example.com).\n\n### Fixed\n- Correção de `WebGL`.\n";
        let notes = parse_release_notes(md);
        assert_eq!(notes.len(), 2);
        assert_eq!(notes[0].section, "Novidades");
        assert_eq!(notes[0].items, vec!["Novo app Tauri com link."]);
        assert_eq!(notes[1].section, "Correções");
        assert_eq!(notes[1].items, vec!["Correção de WebGL."]);
    }

    #[test]
    fn parses_html_release_notes_as_plain_text() {
        let html = "<h3>Changed</h3><ul><li>Menor &amp; mais rápido <b>agora</b></li></ul>";
        let notes = parse_release_notes(html);
        assert_eq!(notes.len(), 1);
        assert_eq!(notes[0].section, "Mudanças");
        assert_eq!(notes[0].items, vec!["Menor & mais rápido agora"]);
    }

    #[test]
    fn handles_multibyte_unicode_case_without_panicking() {
        let html = "<h3>İİİ</h3><ul><li>çção e <b>İstanbul</b></li></ul>";
        let notes = parse_release_notes(html);
        assert_eq!(notes.len(), 1);
        assert_eq!(notes[0].section, "İİİ");
        assert_eq!(notes[0].items, vec!["çção e İstanbul"]);
    }

    #[test]
    fn preserves_math_inequalities_in_notes() {
        let md = "### Fixed\n- Vale para x < 10 sempre e 0 < y < 5.\n";
        let notes = parse_release_notes(md);
        assert_eq!(notes.len(), 1);
        assert_eq!(notes[0].items, vec!["Vale para x < 10 sempre e 0 < y < 5."]);
    }

    #[test]
    fn does_not_misclassify_markdown_with_header_tag_as_html() {
        let md = "### Changed\n- Ajusta espaçamento no `<header>` principal.\n";
        let notes = parse_release_notes(md);
        assert_eq!(notes.len(), 1);
        assert_eq!(notes[0].section, "Mudanças");
        assert_eq!(notes[0].items, vec!["Ajusta espaçamento no principal."]);
    }

    #[test]
    fn builds_remote_client_with_rustls_provider() {
        assert!(build_remote_client("0.2.1").is_ok());
        assert!(rustls::crypto::CryptoProvider::get_default().is_some());
        let first = get_remote_client("0.2.1").expect("first client");
        let second = get_remote_client("0.2.1").expect("reused client");
        assert!(std::ptr::eq(first, second));
    }

    #[test]
    fn detects_captive_portal_html_responses() {
        assert!(looks_like_captive_portal(
            Some("text/html; charset=utf-8"),
            "{}"
        ));
        assert!(looks_like_captive_portal(Some("application/xhtml+xml"), ""));
        assert!(looks_like_captive_portal(
            None,
            "  <!DOCTYPE html><html><body>Login Wi-Fi</body></html>"
        ));
        assert!(looks_like_captive_portal(
            Some("text/plain"),
            "<html><head><title>Portal</title></head></html>"
        ));
        assert!(!looks_like_captive_portal(
            Some("application/json"),
            "{\"version\":\"0.2.3\",\"notes\":\"### Added\\n- Item\"}"
        ));
        assert!(!looks_like_captive_portal(
            Some("application/octet-stream"),
            r#"{"version":"0.2.3"}"#
        ));
    }

    #[test]
    fn temp_update_file_writes_and_cleans_up_on_drop() {
        let dir = std::env::temp_dir().join(format!("prisma-updater-test-{}", std::process::id()));
        let path = {
            let file = TempUpdateFile::write_new(&dir, vec![1, 2, 3, 4]).expect("write temp file");
            let p = file.path().to_path_buf();
            assert_eq!(std::fs::read(&p).expect("read temp file"), vec![1, 2, 3, 4]);
            p
        };
        assert!(!path.exists());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn validates_macos_updatable_bundle_paths() {
        assert!(is_macos_updatable_bundle_path(Path::new(
            "/Applications/Prisma.app/Contents/MacOS/prisma"
        )));
        assert!(is_macos_updatable_bundle_path(Path::new(
            "/Users/bruno/Applications/Prisma.app/Contents/MacOS/prisma"
        )));
        assert!(!is_macos_updatable_bundle_path(Path::new(
            "/Volumes/Prisma/Prisma.app/Contents/MacOS/prisma"
        )));
        assert!(!is_macos_updatable_bundle_path(Path::new(
            "/private/var/folders/aa/bb/T/AppTranslocation/1234/d/Prisma.app/Contents/MacOS/prisma"
        )));
        assert!(!is_macos_updatable_bundle_path(Path::new(
            "/Users/bruno/dev/prisma/src-tauri/target/release/prisma"
        )));
        assert!(!is_macos_updatable_bundle_path(Path::new(
            "/Applications/Prisma/Contents/MacOS/prisma"
        )));
    }
}
