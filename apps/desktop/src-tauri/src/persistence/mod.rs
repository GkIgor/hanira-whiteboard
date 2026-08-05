pub mod archive;

use crate::{
    errors::{HaniraError, HaniraResult},
    paths,
};
use archive::{create_hanira_archive, read_hanira_document};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveDocumentResponse {
    pub path: String,
    pub bytes_written: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadDocumentResponse {
    pub path: String,
    pub document: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecentFile {
    pub path: String,
    pub title: String,
    pub opened_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryInfo {
    pub available: bool,
    pub journal_path: String,
}

pub fn save_document(path: &Path, document: &Value) -> HaniraResult<SaveDocumentResponse> {
    let safe_path = paths::ensure_safe_document_path(path)?;
    let archive_bytes = create_hanira_archive(document)?;
    write_recovery_journal(document)?;
    atomic_write(&safe_path, &archive_bytes)?;
    clear_recovery_journal()?;
    remember_recent_file(&safe_path, document)?;

    Ok(SaveDocumentResponse {
        path: safe_path.to_string_lossy().into_owned(),
        bytes_written: archive_bytes.len() as u64,
    })
}

pub fn save_primary_document(document: &Value) -> HaniraResult<SaveDocumentResponse> {
    save_document(&primary_document_path()?, document)
}

pub fn load_primary_document() -> HaniraResult<LoadDocumentResponse> {
    load_document(&primary_document_path()?)
}

pub fn load_document(path: &Path) -> HaniraResult<LoadDocumentResponse> {
    let safe_path = paths::ensure_safe_document_path(path)?;
    let archive_bytes =
        fs::read(&safe_path).map_err(|error| HaniraError::io("persistence.read", error))?;
    let document = read_hanira_document(&archive_bytes)?;
    remember_recent_file(&safe_path, &document)?;

    Ok(LoadDocumentResponse {
        path: safe_path.to_string_lossy().into_owned(),
        document,
    })
}

fn primary_document_path() -> HaniraResult<PathBuf> {
    let path = paths::hanira_home()?.join("documents").join("untitled.hanira");
    Ok(path)
}

pub fn list_recent_files() -> HaniraResult<Vec<RecentFile>> {
    let path = paths::recent_files_path()?;
    if !path.exists() {
        return Ok(Vec::new());
    }

    let bytes = fs::read(&path).map_err(|error| HaniraError::io("recent.read", error))?;
    serde_json::from_slice::<Vec<RecentFile>>(&bytes)
        .map_err(|error| HaniraError::new("recent.invalid-json", error.to_string()))
}

pub fn recovery_info() -> HaniraResult<RecoveryInfo> {
    let journal_path = recovery_journal_path()?;
    Ok(RecoveryInfo {
        available: journal_path.exists(),
        journal_path: journal_path.to_string_lossy().into_owned(),
    })
}

fn atomic_write(path: &Path, bytes: &[u8]) -> HaniraResult<()> {
    let parent = path.parent().ok_or_else(|| {
        HaniraError::new("persistence.path-parent-missing", "Document path has no parent.")
    })?;
    fs::create_dir_all(parent)
        .map_err(|error| HaniraError::io("persistence.create-parent", error))?;
    let temp_path = path.with_extension("hanira.tmp");

    {
        let mut file = fs::File::create(&temp_path)
            .map_err(|error| HaniraError::io("persistence.create-temp", error))?;
        file.write_all(bytes)
            .map_err(|error| HaniraError::io("persistence.write-temp", error))?;
        file.sync_all()
            .map_err(|error| HaniraError::io("persistence.sync-temp", error))?;
    }

    fs::rename(&temp_path, path).map_err(|error| HaniraError::io("persistence.replace", error))?;
    Ok(())
}

fn remember_recent_file(path: &Path, document: &Value) -> HaniraResult<()> {
    let mut recent_files = list_recent_files().unwrap_or_default();
    let path_string = path.to_string_lossy().into_owned();
    recent_files.retain(|entry| entry.path != path_string);
    recent_files.insert(
        0,
        RecentFile {
            path: path_string,
            title: document
                .get("title")
                .and_then(Value::as_str)
                .unwrap_or("Untitled")
                .to_string(),
            opened_at: now_timestamp(),
        },
    );
    recent_files.truncate(12);
    let bytes = serde_json::to_vec_pretty(&recent_files)
        .map_err(|error| HaniraError::new("recent.serialize", error.to_string()))?;
    atomic_write_metadata(&paths::recent_files_path()?, &bytes)
}

fn write_recovery_journal(document: &Value) -> HaniraResult<()> {
    let path = recovery_journal_path()?;
    let line = serde_json::json!({
        "type": "save-started",
        "timestamp": now_timestamp(),
        "documentId": document.get("id").and_then(Value::as_str).unwrap_or("unknown")
    });
    atomic_write_metadata(&path, format!("{line}\n").as_bytes())
}

fn clear_recovery_journal() -> HaniraResult<()> {
    let path = recovery_journal_path()?;
    if path.exists() {
        fs::remove_file(path).map_err(|error| HaniraError::io("recovery.clear", error))?;
    }
    Ok(())
}

fn recovery_journal_path() -> HaniraResult<PathBuf> {
    Ok(paths::recovery_dir()?.join("journal.ndjson"))
}

fn atomic_write_metadata(path: &Path, bytes: &[u8]) -> HaniraResult<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|error| HaniraError::io("metadata.create-parent", error))?;
    }
    let temp_path = path.with_extension("tmp");
    fs::write(&temp_path, bytes).map_err(|error| HaniraError::io("metadata.write-temp", error))?;
    fs::rename(&temp_path, path).map_err(|error| HaniraError::io("metadata.replace", error))
}

fn now_timestamp() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    format!("{nanos}")
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    fn test_document() -> Value {
        json!({
            "schemaVersion": 1,
            "id": "board",
            "title": "Board",
            "revision": 1,
            "pages": [],
            "entities": {}
        })
    }

    fn test_home(name: &str) -> PathBuf {
        let home = std::env::temp_dir().join(format!("hanira-{name}-{}", now_timestamp()));
        std::env::set_var("HANIRA_HOME", &home);
        home
    }

    #[test]
    fn save_and_load_round_trip() {
        let _guard = crate::test_env_lock();
        let home = test_home("round-trip");
        let path = home.join("board.hanira");
        let save = save_document(&path, &test_document()).unwrap();
        assert!(save.bytes_written > 0);

        let load = load_document(&path).unwrap();
        assert_eq!(load.document["id"], "board");
        assert_eq!(list_recent_files().unwrap().len(), 1);
        let _ = fs::remove_dir_all(home);
        std::env::remove_var("HANIRA_HOME");
    }

    #[test]
    fn atomic_write_replaces_existing_file() {
        let _guard = crate::test_env_lock();
        let home = test_home("atomic");
        let path = home.join("board.hanira");
        fs::create_dir_all(&home).unwrap();
        fs::write(&path, b"old").unwrap();

        save_document(&path, &test_document()).unwrap();
        let bytes = fs::read(&path).unwrap();
        assert_ne!(bytes, b"old");
        assert!(read_hanira_document(&bytes).is_ok());
        let _ = fs::remove_dir_all(home);
        std::env::remove_var("HANIRA_HOME");
    }

    #[test]
    fn atomic_write_preserves_existing_file_when_temp_create_fails() {
        let _guard = crate::test_env_lock();
        let home = test_home("atomic-failure");
        let path = home.join("board.hanira");
        let temp_path = path.with_extension("hanira.tmp");
        fs::create_dir_all(&home).unwrap();
        fs::write(&path, b"old").unwrap();
        fs::create_dir_all(&temp_path).unwrap();

        let result = atomic_write(&path, b"new");

        assert!(result.is_err());
        assert_eq!(fs::read(&path).unwrap(), b"old");
        let _ = fs::remove_dir_all(home);
        std::env::remove_var("HANIRA_HOME");
    }
}
