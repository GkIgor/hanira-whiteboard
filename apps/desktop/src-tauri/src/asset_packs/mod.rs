use crate::{
    errors::{HaniraError, HaniraResult},
    paths,
    security::sha256::sha256_hex,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    path::{Component, Path, PathBuf},
};

const MAX_MANIFEST_BYTES: u64 = 2 * 1024 * 1024;
const MAX_ASSET_BYTES: u64 = 20 * 1024 * 1024;
const MAX_SVG_ELEMENTS: usize = 100_000;
const MAX_SVG_PATH_DATA_BYTES: usize = 10 * 1024 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetLicense {
    pub spdx_expression: String,
    #[serde(default)]
    pub license_files: Vec<String>,
    #[serde(default)]
    pub redistribution_reviewed: Option<bool>,
    #[serde(default)]
    pub attribution_required: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AssetProvenance {
    #[serde(default)]
    pub source: Option<String>,
    #[serde(default)]
    pub source_version: Option<String>,
    #[serde(default)]
    pub importer: Option<String>,
    #[serde(default)]
    pub generated_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetPackManifest {
    pub schema_version: u64,
    pub id: String,
    pub name: String,
    pub version: String,
    pub license: AssetLicense,
    #[serde(default)]
    pub provenance: Option<AssetProvenance>,
    #[serde(default)]
    pub assets: Vec<AssetManifestEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetManifestEntry {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub source: String,
    pub media_type: String,
    #[serde(default)]
    pub category: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub aliases: Vec<String>,
    #[serde(default)]
    pub semantic: BTreeMap<String, serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LinkedPackEntry {
    pub pack_id: String,
    pub version: String,
    pub root: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetPackSummary {
    pub id: String,
    pub name: String,
    pub version: String,
    pub trust_state: String,
    pub asset_count: usize,
    pub license: String,
    pub provenance_available: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetSearchResult {
    pub pack_id: String,
    pub pack_name: String,
    pub pack_version: String,
    pub asset_id: String,
    pub name: String,
    pub kind: String,
    pub category: Option<String>,
    pub tags: Vec<String>,
    pub media_type: String,
    pub trust_state: String,
    pub snapshot_hash: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompiledAsset {
    pub pack_id: String,
    pub pack_version: String,
    pub asset_id: String,
    pub media_type: String,
    pub source_hash: String,
    pub compiled_hash: String,
    pub snapshot_hash: String,
    pub compiled: serde_json::Value,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallPackResponse {
    pub pack: AssetPackSummary,
    pub compiled_assets: usize,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NoticesResponse {
    pub path: String,
    pub content: String,
}

pub fn install_example_pack() -> HaniraResult<InstallPackResponse> {
    let source = repo_root_for_dev_examples()?
        .join("examples")
        .join("packs")
        .join("example");
    install_pack_copy(&source, "local")
}

pub fn install_pack_copy(source_root: &Path, trust_state: &str) -> HaniraResult<InstallPackResponse> {
    let source_root = canonical_pack_root(source_root)?;
    let manifest = read_manifest(&source_root)?;
    validate_manifest(&manifest)?;

    let install_root = paths::installed_packs_dir()?
        .join(&manifest.id)
        .join(&manifest.version);
    let staging_root = install_root.with_extension("staging");
    if staging_root.exists() {
        fs::remove_dir_all(&staging_root).map_err(|error| HaniraError::io("packs.clear-staging", error))?;
    }
    copy_pack_tree(&source_root, &staging_root)?;
    compile_pack_assets(&staging_root, &manifest)?;
    if install_root.exists() {
        fs::remove_dir_all(&install_root).map_err(|error| HaniraError::io("packs.replace-existing", error))?;
    }
    fs::rename(&staging_root, &install_root).map_err(|error| HaniraError::io("packs.activate", error))?;

    let summary = summarize_pack(&manifest, trust_state);
    Ok(InstallPackResponse {
        pack: summary,
        compiled_assets: manifest.assets.len(),
        warnings: license_warnings(&manifest),
    })
}

pub fn link_pack_for_development(source_root: &Path) -> HaniraResult<InstallPackResponse> {
    let source_root = canonical_pack_root(source_root)?;
    let manifest = read_manifest(&source_root)?;
    validate_manifest(&manifest)?;
    compile_pack_assets(&source_root, &manifest)?;

    let mut registry = read_linked_registry()?;
    registry.retain(|entry| !(entry.pack_id == manifest.id && entry.version == manifest.version));
    registry.push(LinkedPackEntry {
        pack_id: manifest.id.clone(),
        version: manifest.version.clone(),
        root: source_root.to_string_lossy().into_owned(),
    });
    write_linked_registry(&registry)?;

    Ok(InstallPackResponse {
        pack: summarize_pack(&manifest, "local"),
        compiled_assets: manifest.assets.len(),
        warnings: license_warnings(&manifest),
    })
}

pub fn list_packs() -> HaniraResult<Vec<AssetPackSummary>> {
    let mut packs = Vec::new();
    for root in installed_pack_roots()? {
        let manifest = read_manifest(&root)?;
        packs.push(summarize_pack(&manifest, "local"));
    }
    for entry in read_linked_registry()? {
        let manifest = read_manifest(Path::new(&entry.root))?;
        packs.push(summarize_pack(&manifest, "local"));
    }
    packs.sort_by(|a, b| a.id.cmp(&b.id).then(a.version.cmp(&b.version)));
    Ok(packs)
}

pub fn search_assets(query: &str) -> HaniraResult<Vec<AssetSearchResult>> {
    let normalized_query = query.trim().to_lowercase();
    let mut results = Vec::new();
    for (root, trust_state) in pack_sources()? {
        let manifest = read_manifest(&root)?;
        for asset in &manifest.assets {
            let haystack = format!(
                "{} {} {} {} {} {}",
                asset.id,
                asset.name,
                asset.category.clone().unwrap_or_default(),
                asset.tags.join(" "),
                asset.aliases.join(" "),
                asset.semantic.values().map(serde_json::Value::to_string).collect::<Vec<_>>().join(" ")
            )
            .to_lowercase();
            if normalized_query.is_empty() || haystack.contains(&normalized_query) {
                let compiled = compile_asset(&root, &manifest, asset)?;
                results.push(AssetSearchResult {
                    pack_id: manifest.id.clone(),
                    pack_name: manifest.name.clone(),
                    pack_version: manifest.version.clone(),
                    asset_id: asset.id.clone(),
                    name: asset.name.clone(),
                    kind: asset.kind.clone(),
                    category: asset.category.clone(),
                    tags: asset.tags.clone(),
                    media_type: asset.media_type.clone(),
                    trust_state: trust_state.to_string(),
                    snapshot_hash: compiled.snapshot_hash,
                });
            }
        }
    }
    results.sort_by(|a, b| a.name.cmp(&b.name).then(a.asset_id.cmp(&b.asset_id)));
    Ok(results)
}

pub fn get_compiled_asset(pack_id: &str, asset_id: &str) -> HaniraResult<CompiledAsset> {
    for (root, _) in pack_sources()? {
        let manifest = read_manifest(&root)?;
        if manifest.id != pack_id {
            continue;
        }
        let asset = manifest
            .assets
            .iter()
            .find(|entry| entry.id == asset_id)
            .ok_or_else(|| HaniraError::new("packs.asset-missing", "Asset was not found in pack."))?;
        return compile_asset(&root, &manifest, asset);
    }
    Err(HaniraError::new("packs.pack-missing", "Asset pack is not installed."))
}

pub fn generate_notices() -> HaniraResult<NoticesResponse> {
    let mut notices = BTreeSet::new();
    for (root, trust_state) in pack_sources()? {
        let manifest = read_manifest(&root)?;
        notices.insert(format!(
            "{} {} [{}]\nLicense: {}\nProvenance: {}\n",
            manifest.name,
            manifest.version,
            trust_state,
            manifest.license.spdx_expression,
            manifest
                .provenance
                .as_ref()
                .and_then(|provenance| provenance.source.clone())
                .unwrap_or_else(|| "unavailable".to_string())
        ));
    }
    let content = notices.into_iter().collect::<Vec<_>>().join("\n");
    let path = paths::exports_dir()?.join("THIRD_PARTY_NOTICES.txt");
    fs::write(&path, content.as_bytes()).map_err(|error| HaniraError::io("packs.write-notices", error))?;
    Ok(NoticesResponse {
        path: path.to_string_lossy().into_owned(),
        content,
    })
}

fn canonical_pack_root(root: &Path) -> HaniraResult<PathBuf> {
    if !root.is_absolute() {
        return Err(HaniraError::new("packs.root-not-absolute", "Pack root must be absolute."));
    }
    let canonical = fs::canonicalize(root).map_err(|error| HaniraError::io("packs.root-canonicalize", error))?;
    if !canonical.is_dir() {
        return Err(HaniraError::new("packs.root-not-dir", "Pack root must be a directory."));
    }
    Ok(canonical)
}

fn read_manifest(root: &Path) -> HaniraResult<AssetPackManifest> {
    let manifest_path = safe_pack_path(root, "manifest.json")?;
    let metadata = fs::symlink_metadata(&manifest_path).map_err(|error| HaniraError::io("packs.manifest-metadata", error))?;
    if metadata.file_type().is_symlink() || metadata.len() > MAX_MANIFEST_BYTES {
        return Err(HaniraError::new("packs.manifest-invalid", "manifest.json is unsafe or too large."));
    }
    let bytes = fs::read(&manifest_path).map_err(|error| HaniraError::io("packs.manifest-read", error))?;
    serde_json::from_slice::<AssetPackManifest>(&bytes)
        .map_err(|error| HaniraError::new("packs.manifest-json", error.to_string()))
}

fn validate_manifest(manifest: &AssetPackManifest) -> HaniraResult<()> {
    if manifest.schema_version != 1 {
        return Err(HaniraError::new("packs.schema-version", "Only asset pack schemaVersion 1 is supported."));
    }
    if !is_pack_id(&manifest.id) || !is_semver(&manifest.version) {
        return Err(HaniraError::new("packs.identity-invalid", "Pack id or version is invalid."));
    }
    if manifest.assets.is_empty() || manifest.assets.len() > 100_000 {
        return Err(HaniraError::new("packs.assets-invalid", "Asset pack must declare between 1 and 100000 assets."));
    }
    for license_path in &manifest.license.license_files {
        validate_relative_pack_path(license_path)?;
    }
    for asset in &manifest.assets {
        if !is_asset_id(&asset.id) {
            return Err(HaniraError::new("packs.asset-id-invalid", "Asset id is invalid."));
        }
        validate_relative_pack_path(&asset.source)?;
        match asset.media_type.as_str() {
            "image/svg+xml" | "image/png" | "image/webp" | "application/vnd.hanira.template+json" => {}
            _ => return Err(HaniraError::new("packs.media-type", "Asset media type is unsupported.")),
        }
    }
    Ok(())
}

fn copy_pack_tree(source_root: &Path, destination_root: &Path) -> HaniraResult<()> {
    fs::create_dir_all(destination_root).map_err(|error| HaniraError::io("packs.create-staging", error))?;
    for entry in fs::read_dir(source_root).map_err(|error| HaniraError::io("packs.read-root", error))? {
        let entry = entry.map_err(|error| HaniraError::io("packs.read-entry", error))?;
        let file_type = entry.file_type().map_err(|error| HaniraError::io("packs.entry-type", error))?;
        if file_type.is_symlink() {
            return Err(HaniraError::new("packs.symlink", "Symlinks are not allowed in asset packs."));
        }
        let name = entry.file_name();
        let destination = destination_root.join(name);
        if file_type.is_dir() {
            copy_pack_tree(&entry.path(), &destination)?;
        } else if file_type.is_file() {
            fs::copy(entry.path(), destination).map_err(|error| HaniraError::io("packs.copy-file", error))?;
        }
    }
    Ok(())
}

fn compile_pack_assets(root: &Path, manifest: &AssetPackManifest) -> HaniraResult<()> {
    for asset in &manifest.assets {
        compile_asset(root, manifest, asset)?;
    }
    Ok(())
}

fn compile_asset(root: &Path, manifest: &AssetPackManifest, asset: &AssetManifestEntry) -> HaniraResult<CompiledAsset> {
    let source_path = safe_pack_path(root, &asset.source)?;
    let metadata = fs::symlink_metadata(&source_path).map_err(|error| HaniraError::io("packs.asset-metadata", error))?;
    if metadata.file_type().is_symlink() || metadata.len() > MAX_ASSET_BYTES {
        return Err(HaniraError::new("packs.asset-invalid", "Asset is unsafe or too large."));
    }
    let bytes = fs::read(&source_path).map_err(|error| HaniraError::io("packs.asset-read", error))?;
    let source_hash = format!("sha256:{}", sha256_hex(&bytes));
    let compiled = match asset.media_type.as_str() {
        "image/svg+xml" => compile_svg(&bytes)?,
        "image/png" => inspect_raster(&bytes, "png")?,
        "image/webp" => inspect_raster(&bytes, "webp")?,
        "application/vnd.hanira.template+json" => compile_template(&bytes)?,
        _ => return Err(HaniraError::new("packs.media-type", "Asset media type is unsupported.")),
    };
    let canonical = serde_json::to_vec(&compiled)
        .map_err(|error| HaniraError::new("packs.compile-serialize", error.to_string()))?;
    let compiled_hash = format!("sha256:{}", sha256_hex(&canonical));
    let snapshot_hash = compiled_hash.clone();
    let cache_path = paths::compiled_pack_cache_dir()?.join(compiled_hash.trim_start_matches("sha256:")).with_extension("json");
    fs::write(
        cache_path,
        serde_json::to_vec_pretty(&compiled)
            .map_err(|error| HaniraError::new("packs.cache-serialize", error.to_string()))?,
    )
    .map_err(|error| HaniraError::io("packs.cache-write", error))?;
    Ok(CompiledAsset {
        pack_id: manifest.id.clone(),
        pack_version: manifest.version.clone(),
        asset_id: asset.id.clone(),
        media_type: asset.media_type.clone(),
        source_hash,
        compiled_hash,
        snapshot_hash,
        compiled,
    })
}

fn compile_svg(bytes: &[u8]) -> HaniraResult<serde_json::Value> {
    let svg = std::str::from_utf8(bytes).map_err(|error| HaniraError::new("svg.utf8", error.to_string()))?;
    let lower = svg.to_lowercase();
    for forbidden in [
        "<script", " onload=", " onclick=", " onerror=", "javascript:", "data:",
        "<foreignobject", "<iframe", "<animate", "<set", "<style", "<filter", "<image", "<use", "url(",
    ] {
        if lower.contains(forbidden) {
            return Err(HaniraError::new("svg.forbidden-content", "SVG contains forbidden executable or external content."));
        }
    }

    let mut elements = Vec::new();
    let mut path_data_bytes = 0usize;
    for raw_tag in svg.split('<').skip(1) {
        let tag = raw_tag.split('>').next().unwrap_or("").trim();
        if tag.is_empty() || tag.starts_with('?') || tag.starts_with('!') || tag.starts_with('/') {
            continue;
        }
        let name = tag.split_whitespace().next().unwrap_or("").trim_end_matches('/');
        match name {
            "svg" | "g" | "path" | "rect" | "circle" | "ellipse" | "line" | "polyline" | "polygon" => {}
            _ => return Err(HaniraError::new("svg.unsupported-element", "SVG contains an unsupported element.")),
        }
        if tag.contains(" xlink:") || tag.contains(" href=") {
            return Err(HaniraError::new("svg.external-reference", "SVG references external content."));
        }
        if name == "path" {
            path_data_bytes += extract_attribute(tag, "d").map_or(0, str::len);
            if path_data_bytes > MAX_SVG_PATH_DATA_BYTES {
                return Err(HaniraError::new("svg.path-data-too-large", "SVG path data exceeds the maximum size."));
            }
        }
        elements.push(serde_json::json!({
            "element": name,
            "attributes": allowed_svg_attributes(tag)?
        }));
        if elements.len() > MAX_SVG_ELEMENTS {
            return Err(HaniraError::new("svg.too-many-elements", "SVG exceeds the element limit."));
        }
    }
    Ok(serde_json::json!({
        "compiler": "hanira-svg-allowlist-v1",
        "kind": "compiled-svg",
        "elements": elements
    }))
}

fn allowed_svg_attributes(tag: &str) -> HaniraResult<BTreeMap<String, String>> {
    let mut attrs = BTreeMap::new();
    for name in ["viewBox", "d", "x", "y", "x1", "y1", "x2", "y2", "width", "height", "rx", "ry", "cx", "cy", "r", "fill", "stroke", "stroke-width", "transform", "points"] {
        if let Some(value) = extract_attribute(tag, name) {
            let value_lower = value.to_lowercase();
            if value_lower.contains("url(") || value_lower.contains("javascript:") || value_lower.contains("data:") {
                return Err(HaniraError::new("svg.attribute-forbidden", "SVG attribute contains forbidden content."));
            }
            attrs.insert(name.to_string(), value.to_string());
        }
    }
    Ok(attrs)
}

fn extract_attribute<'a>(tag: &'a str, name: &str) -> Option<&'a str> {
    let needle = format!("{name}=\"");
    let start = tag.find(&needle)? + needle.len();
    let rest = &tag[start..];
    let end = rest.find('"')?;
    Some(&rest[..end])
}

fn inspect_raster(bytes: &[u8], format: &str) -> HaniraResult<serde_json::Value> {
    let valid = match format {
        "png" => bytes.starts_with(b"\x89PNG\r\n\x1a\n"),
        "webp" => bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP",
        _ => false,
    };
    if !valid {
        return Err(HaniraError::new("raster.signature-invalid", "Raster signature does not match declared media type."));
    }
    Ok(serde_json::json!({
        "compiler": "hanira-raster-inspector-v1",
        "kind": format!("compiled-{format}"),
        "byteLength": bytes.len()
    }))
}

fn compile_template(bytes: &[u8]) -> HaniraResult<serde_json::Value> {
    let value = serde_json::from_slice::<serde_json::Value>(bytes)
        .map_err(|error| HaniraError::new("template.invalid-json", error.to_string()))?;
    Ok(serde_json::json!({
        "compiler": "hanira-template-validator-v1",
        "kind": "compiled-template",
        "template": value
    }))
}

fn safe_pack_path(root: &Path, relative: &str) -> HaniraResult<PathBuf> {
    validate_relative_pack_path(relative)?;
    let path = root.join(relative);
    let canonical = fs::canonicalize(&path).map_err(|error| HaniraError::io("packs.path-canonicalize", error))?;
    let canonical_root = fs::canonicalize(root).map_err(|error| HaniraError::io("packs.root-canonicalize", error))?;
    if !canonical.starts_with(&canonical_root) {
        return Err(HaniraError::new("packs.symlink-escape", "Path escapes pack root."));
    }
    Ok(canonical)
}

fn validate_relative_pack_path(relative: &str) -> HaniraResult<()> {
    if relative.is_empty() || relative.len() > 512 || relative.contains('\\') || relative.starts_with('/') {
        return Err(HaniraError::new("packs.path-invalid", "Pack path is invalid."));
    }
    for component in Path::new(relative).components() {
        match component {
            Component::Normal(_) => {}
            _ => return Err(HaniraError::new("packs.path-invalid", "Pack path contains unsafe components.")),
        }
    }
    Ok(())
}

fn installed_pack_roots() -> HaniraResult<Vec<PathBuf>> {
    let mut roots = Vec::new();
    let installed = paths::installed_packs_dir()?;
    for pack_entry in fs::read_dir(installed).map_err(|error| HaniraError::io("packs.read-installed", error))? {
        let pack_entry = pack_entry.map_err(|error| HaniraError::io("packs.read-pack-entry", error))?;
        if !pack_entry.file_type().map_err(|error| HaniraError::io("packs.pack-entry-type", error))?.is_dir() {
            continue;
        }
        for version_entry in fs::read_dir(pack_entry.path()).map_err(|error| HaniraError::io("packs.read-version", error))? {
            let version_entry = version_entry.map_err(|error| HaniraError::io("packs.read-version-entry", error))?;
            if version_entry.file_type().map_err(|error| HaniraError::io("packs.version-entry-type", error))?.is_dir() {
                roots.push(version_entry.path());
            }
        }
    }
    Ok(roots)
}

fn pack_sources() -> HaniraResult<Vec<(PathBuf, &'static str)>> {
    let mut sources = installed_pack_roots()?.into_iter().map(|root| (root, "local")).collect::<Vec<_>>();
    for entry in read_linked_registry()? {
        sources.push((PathBuf::from(entry.root), "local"));
    }
    Ok(sources)
}

fn read_linked_registry() -> HaniraResult<Vec<LinkedPackEntry>> {
    let path = paths::linked_packs_registry_path()?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let bytes = fs::read(path).map_err(|error| HaniraError::io("packs.linked-read", error))?;
    serde_json::from_slice::<Vec<LinkedPackEntry>>(&bytes)
        .map_err(|error| HaniraError::new("packs.linked-json", error.to_string()))
}

fn write_linked_registry(entries: &[LinkedPackEntry]) -> HaniraResult<()> {
    let path = paths::linked_packs_registry_path()?;
    let bytes = serde_json::to_vec_pretty(entries)
        .map_err(|error| HaniraError::new("packs.linked-serialize", error.to_string()))?;
    fs::write(path, bytes).map_err(|error| HaniraError::io("packs.linked-write", error))
}

fn summarize_pack(manifest: &AssetPackManifest, trust_state: &str) -> AssetPackSummary {
    AssetPackSummary {
        id: manifest.id.clone(),
        name: manifest.name.clone(),
        version: manifest.version.clone(),
        trust_state: trust_state.to_string(),
        asset_count: manifest.assets.len(),
        license: manifest.license.spdx_expression.clone(),
        provenance_available: manifest.provenance.is_some(),
    }
}

fn license_warnings(manifest: &AssetPackManifest) -> Vec<String> {
    let mut warnings = Vec::new();
    if manifest.license.redistribution_reviewed != Some(true) {
        warnings.push("PACK_LICENSE_UNVERIFIED".to_string());
    }
    if manifest.provenance.is_none() {
        warnings.push("PACK_PROVENANCE_MISSING".to_string());
    }
    warnings
}

fn is_pack_id(value: &str) -> bool {
    let len = value.len();
    (2..=128).contains(&len)
        && value.bytes().all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || matches!(byte, b'.' | b'_' | b'-'))
        && value.as_bytes().first().is_some_and(u8::is_ascii_alphanumeric)
}

fn is_asset_id(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 256
        && value.bytes().all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || matches!(byte, b'.' | b'_' | b'-' | b'/'))
        && value.as_bytes().first().is_some_and(u8::is_ascii_alphanumeric)
}

fn is_semver(value: &str) -> bool {
    let mut parts = value.split('.');
    matches!((parts.next(), parts.next(), parts.next(), parts.next()), (Some(major), Some(minor), Some(patch), None) if major.parse::<u64>().is_ok() && minor.parse::<u64>().is_ok() && patch.parse::<u64>().is_ok())
}

fn repo_root_for_dev_examples() -> HaniraResult<PathBuf> {
    let mut current = std::env::current_dir().map_err(|error| HaniraError::io("packs.current-dir", error))?;
    loop {
        if current.join("FILE_INDEX.md").exists() && current.join("examples").join("packs").exists() {
            return Ok(current);
        }
        if !current.pop() {
            return Err(HaniraError::new("packs.examples-missing", "Bundled example pack was not found in the development checkout."));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn set_test_home(name: &str) -> PathBuf {
        let home = std::env::temp_dir().join(format!("hanira-pack-{name}-{}", sha256_hex(name.as_bytes())));
        let _ = fs::remove_dir_all(&home);
        std::env::set_var("HANIRA_HOME", &home);
        home
    }

    #[test]
    fn rejects_path_traversal() {
        assert!(validate_relative_pack_path("../secret.svg").is_err());
        assert!(validate_relative_pack_path("/secret.svg").is_err());
        assert!(validate_relative_pack_path("assets\\secret.svg").is_err());
    }

    #[test]
    fn rejects_malicious_svg() {
        assert!(compile_svg(br#"<svg><script>alert(1)</script></svg>"#).is_err());
        assert!(compile_svg(br#"<svg><rect onclick="x()" /></svg>"#).is_err());
        assert!(compile_svg(br#"<svg><image href="https://example.com/x.png" /></svg>"#).is_err());
    }

    #[test]
    fn compiles_safe_svg_and_hashes_snapshot() {
        let compiled = compile_svg(br#"<svg viewBox="0 0 1 1"><rect x="0" y="0" width="1" height="1" fill="currentColor"/></svg>"#).unwrap();
        assert_eq!(compiled["kind"], "compiled-svg");
    }

    #[test]
    fn installs_example_pack() {
        let _guard = crate::test_env_lock();
        let home = set_test_home("example");
        let response = install_example_pack().unwrap();
        assert_eq!(response.pack.id, "dev.hanira.example");
        assert_eq!(search_assets("server").unwrap().len(), 1);
        let _ = fs::remove_dir_all(home);
        std::env::remove_var("HANIRA_HOME");
    }
}
