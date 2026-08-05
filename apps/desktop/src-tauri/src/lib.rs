use serde::Serialize;
use serde_json::Value;

mod errors;
mod export;
mod paths;
mod asset_packs;
mod dsl;
mod persistence;
mod security;

use errors::HaniraError;

#[cfg(test)]
pub(crate) fn test_env_lock() -> std::sync::MutexGuard<'static, ()> {
    static LOCK: std::sync::OnceLock<std::sync::Mutex<()>> = std::sync::OnceLock::new();
    LOCK.get_or_init(|| std::sync::Mutex::new(())).lock().unwrap()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct BootstrapInfo {
    label: &'static str,
}

#[tauri::command]
fn get_bootstrap_info() -> BootstrapInfo {
    BootstrapInfo { label: "Tauri 2 shell ready" }
}

#[tauri::command]
fn save_primary_hanira_document(
    document: Value,
) -> Result<persistence::SaveDocumentResponse, HaniraError> {
    persistence::save_primary_document(&document)
}

#[tauri::command]
fn load_primary_hanira_document() -> Result<persistence::LoadDocumentResponse, HaniraError> {
    persistence::load_primary_document()
}

#[tauri::command]
fn list_recent_hanira_files() -> Result<Vec<persistence::RecentFile>, HaniraError> {
    persistence::list_recent_files()
}

#[tauri::command]
fn get_hanira_recovery_info() -> Result<persistence::RecoveryInfo, HaniraError> {
    persistence::recovery_info()
}

#[tauri::command]
fn install_example_asset_pack() -> Result<asset_packs::InstallPackResponse, HaniraError> {
    asset_packs::install_example_pack()
}

#[tauri::command]
fn link_asset_pack_for_development(
    source_root: String,
) -> Result<asset_packs::InstallPackResponse, HaniraError> {
    asset_packs::link_pack_for_development(std::path::Path::new(&source_root))
}

#[tauri::command]
fn list_asset_packs() -> Result<Vec<asset_packs::AssetPackSummary>, HaniraError> {
    asset_packs::list_packs()
}

#[tauri::command]
fn search_asset_packs(query: String) -> Result<Vec<asset_packs::AssetSearchResult>, HaniraError> {
    asset_packs::search_assets(&query)
}

#[tauri::command]
fn get_compiled_asset(
    pack_id: String,
    asset_id: String,
) -> Result<asset_packs::CompiledAsset, HaniraError> {
    asset_packs::get_compiled_asset(&pack_id, &asset_id)
}

#[tauri::command]
fn generate_asset_notices() -> Result<asset_packs::NoticesResponse, HaniraError> {
    asset_packs::generate_notices()
}

#[tauri::command]
fn export_hanira_board(
    request: export::ExportBoardRequest,
) -> Result<export::ExportBoardResponse, HaniraError> {
    export::export_board(&request)
}

#[tauri::command]
fn compile_hanira_dsl(
    request: dsl::DslCompileRequest,
) -> Result<dsl::DslCompileResponse, HaniraError> {
    dsl::compile_dsl(&request)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    if let Err(error) = tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_bootstrap_info,
            save_primary_hanira_document,
            load_primary_hanira_document,
            list_recent_hanira_files,
            get_hanira_recovery_info,
            install_example_asset_pack,
            link_asset_pack_for_development,
            list_asset_packs,
            search_asset_packs,
            get_compiled_asset,
            generate_asset_notices,
            export_hanira_board,
            compile_hanira_dsl
        ])
        .run(tauri::generate_context!())
    {
        eprintln!("error while running Hanira desktop application: {error}");
    }
}
