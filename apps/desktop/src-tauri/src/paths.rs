use crate::errors::{HaniraError, HaniraResult};
use std::{
    env,
    fs,
    path::{Component, Path, PathBuf},
};

const APP_DIR_NAME: &str = "Hanira";

pub fn hanira_home() -> HaniraResult<PathBuf> {
    if let Some(value) = env::var_os("HANIRA_HOME") {
        let path = PathBuf::from(value);
        ensure_safe_absolute_dir(&path)?;
        return Ok(path);
    }

    let base = platform_data_dir()?;
    let path = base.join(APP_DIR_NAME);
    fs::create_dir_all(&path).map_err(|error| HaniraError::io("paths.create-home", error))?;
    ensure_safe_absolute_dir(&path)?;
    Ok(path)
}

pub fn recovery_dir() -> HaniraResult<PathBuf> {
    let path = hanira_home()?.join("recovery");
    fs::create_dir_all(&path).map_err(|error| HaniraError::io("paths.create-recovery", error))?;
    Ok(path)
}

pub fn recent_files_path() -> HaniraResult<PathBuf> {
    Ok(hanira_home()?.join("recent-files.json"))
}

pub fn installed_packs_dir() -> HaniraResult<PathBuf> {
    let path = hanira_home()?.join("packs").join("installed");
    fs::create_dir_all(&path).map_err(|error| HaniraError::io("paths.create-installed-packs", error))?;
    Ok(path)
}

pub fn linked_packs_registry_path() -> HaniraResult<PathBuf> {
    let path = hanira_home()?.join("packs").join("linked").join("registry.json");
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| HaniraError::io("paths.create-linked-packs", error))?;
    }
    Ok(path)
}

pub fn compiled_pack_cache_dir() -> HaniraResult<PathBuf> {
    let path = hanira_home()?.join("pack-cache").join("compiled");
    fs::create_dir_all(&path).map_err(|error| HaniraError::io("paths.create-pack-cache", error))?;
    Ok(path)
}

pub fn exports_dir() -> HaniraResult<PathBuf> {
    let path = hanira_home()?.join("exports");
    fs::create_dir_all(&path).map_err(|error| HaniraError::io("paths.create-exports", error))?;
    Ok(path)
}

pub fn ensure_safe_document_path(path: &Path) -> HaniraResult<PathBuf> {
    if path.extension().and_then(|extension| extension.to_str()) != Some("hanira") {
        return Err(HaniraError::new(
            "paths.invalid-extension",
            "Hanira documents must use the .hanira extension.",
        ));
    }

    ensure_no_unsafe_components(path)?;

    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| HaniraError::io("paths.create-parent", error))?;
    }

    Ok(path.to_path_buf())
}

pub fn ensure_no_unsafe_components(path: &Path) -> HaniraResult<()> {
    if path.as_os_str().is_empty() {
        return Err(HaniraError::new("paths.empty", "Path must not be empty."));
    }

    for component in path.components() {
        match component {
            Component::ParentDir => {
                return Err(HaniraError::new(
                    "paths.parent-dir",
                    "Path traversal is not allowed.",
                ));
            }
            Component::Prefix(_) => {
                return Err(HaniraError::new(
                    "paths.platform-prefix",
                    "Platform path prefixes are not allowed here.",
                ));
            }
            _ => {}
        }
    }

    Ok(())
}

fn ensure_safe_absolute_dir(path: &Path) -> HaniraResult<()> {
    if !path.is_absolute() {
        return Err(HaniraError::new(
            "paths.not-absolute",
            "HANIRA_HOME must be an absolute path.",
        ));
    }

    ensure_no_unsafe_components(path)
}

fn platform_data_dir() -> HaniraResult<PathBuf> {
    if cfg!(target_os = "windows") {
        env::var_os("APPDATA")
            .map(PathBuf::from)
            .ok_or_else(|| HaniraError::new("paths.appdata-missing", "APPDATA is not available."))
    } else if cfg!(target_os = "macos") {
        env::var_os("HOME")
            .map(PathBuf::from)
            .map(|home| home.join("Library").join("Application Support"))
            .ok_or_else(|| HaniraError::new("paths.home-missing", "HOME is not available."))
    } else {
        env::var_os("XDG_DATA_HOME")
            .map(PathBuf::from)
            .or_else(|| env::var_os("HOME").map(|home| PathBuf::from(home).join(".local/share")))
            .ok_or_else(|| HaniraError::new("paths.home-missing", "HOME is not available."))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_parent_dir_components() {
        let result = ensure_no_unsafe_components(Path::new("../escape.hanira"));
        assert!(result.is_err());
    }

    #[test]
    fn rejects_non_hanira_extension() {
        let result = ensure_safe_document_path(Path::new("/tmp/example.json"));
        assert!(result.is_err());
    }
}
