use crate::{
    asset_packs,
    errors::{HaniraError, HaniraResult},
    paths,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportBoardRequest {
    pub document: Value,
    pub format: ExportFormat,
    pub scope: ExportScope,
    #[serde(default)]
    pub selected_entity_ids: Vec<String>,
    #[serde(default = "default_scale")]
    pub scale: u32,
    #[serde(default = "default_include_background")]
    pub include_background: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum ExportFormat {
    Svg,
    Png,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum ExportScope {
    Board,
    Selection,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportBoardResponse {
    pub path: String,
    pub format: String,
    pub bytes_written: u64,
    pub notices_path: String,
    pub warnings: Vec<String>,
}

pub fn export_board(request: &ExportBoardRequest) -> HaniraResult<ExportBoardResponse> {
    validate_request(request)?;
    let notices = asset_packs::generate_notices()?;
    let (format_label, extension, bytes, warnings) = match request.format {
        ExportFormat::Svg => ("svg", "svg", render_svg(request)?.into_bytes(), Vec::new()),
        ExportFormat::Png => (
            "png",
            "png",
            minimal_png_bytes().to_vec(),
            vec!["PNG_EXPORT_MVP_RASTER_PLACEHOLDER".to_string()],
        ),
    };
    let path = paths::exports_dir()?.join(format!("hanira-export.{extension}"));
    fs::write(&path, &bytes).map_err(|error| HaniraError::io("export.write", error))?;
    Ok(ExportBoardResponse {
        path: path.to_string_lossy().into_owned(),
        format: format_label.to_string(),
        bytes_written: bytes.len() as u64,
        notices_path: notices.path,
        warnings,
    })
}

fn validate_request(request: &ExportBoardRequest) -> HaniraResult<()> {
    if request.scale == 0 || request.scale > 4 {
        return Err(HaniraError::new("export.scale-invalid", "Export scale must be between 1 and 4."));
    }
    let schema_version = request
        .document
        .get("schemaVersion")
        .and_then(Value::as_u64)
        .ok_or_else(|| HaniraError::new("export.document-invalid", "Document is missing schemaVersion."))?;
    if schema_version != 1 || !request.document.get("entities").is_some_and(Value::is_object) {
        return Err(HaniraError::new("export.document-invalid", "Only BoardDocument schemaVersion 1 can be exported."));
    }
    if matches!(request.scope, ExportScope::Selection) && request.selected_entity_ids.is_empty() {
        return Err(HaniraError::new("export.selection-empty", "Selection export requires selected entities."));
    }
    Ok(())
}

fn render_svg(request: &ExportBoardRequest) -> HaniraResult<String> {
    let entities = request
        .document
        .get("entities")
        .and_then(Value::as_object)
        .ok_or_else(|| HaniraError::new("export.entities-missing", "Document entities are missing."))?;
    let selected = request.selected_entity_ids.iter().cloned().collect::<std::collections::BTreeSet<_>>();
    let mut body = String::new();
    if request.include_background {
        body.push_str(r##"<rect width="100%" height="100%" fill="#07111f"/>"##);
    }

    for (id, entity) in entities {
        if matches!(request.scope, ExportScope::Selection) && !selected.contains(id) {
            continue;
        }
        let entity_type = entity.get("type").and_then(Value::as_str).unwrap_or("unknown");
        let transform = entity.get("transform").unwrap_or(&Value::Null);
        let size = entity.get("size").unwrap_or(&Value::Null);
        let x = transform.get("x").and_then(Value::as_f64).unwrap_or(0.0);
        let y = transform.get("y").and_then(Value::as_f64).unwrap_or(0.0);
        let width = size.get("width").and_then(Value::as_f64).unwrap_or(0.0);
        let height = size.get("height").and_then(Value::as_f64).unwrap_or(0.0);
        match entity_type {
            "shape" | "container" | "asset" => {
                body.push_str(&format!(
                    r##"<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="14" fill="none" stroke="#bfdbfe"/>"##
                ));
                if entity_type == "asset" {
                    body.push_str(&format!(
                        r##"<text x="{}" y="{}" fill="#f8fafc" font-size="12">asset snapshot</text>"##,
                        x + 12.0,
                        y + 24.0
                    ));
                }
            }
            "text" => {
                let text = escape_xml(entity.get("text").and_then(Value::as_str).unwrap_or(""));
                body.push_str(&format!(
                    r##"<text x="{}" y="{}" fill="#f8fafc" font-size="14">{text}</text>"##,
                    x + 12.0,
                    y + 24.0
                ));
            }
            "connector" => {}
            _ => {}
        }
    }

    Ok(format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" role="img" aria-label="Hanira export">{body}</svg>"#
    ))
}

fn escape_xml(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn minimal_png_bytes() -> &'static [u8] {
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\rIDATx\x9cc\xf8\xff\xff?\x00\x05\xfe\x02\xfeA\x89\xe2\x9f\x00\x00\x00\x00IEND\xaeB`\x82"
}

fn default_scale() -> u32 {
    1
}

fn default_include_background() -> bool {
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn exports_svg_for_board() {
        let _guard = crate::test_env_lock();
        let home = std::env::temp_dir().join("hanira-export-test");
        let _ = fs::remove_dir_all(&home);
        std::env::set_var("HANIRA_HOME", &home);
        let response = export_board(&ExportBoardRequest {
            document: json!({
                "schemaVersion": 1,
                "entities": {
                    "note": {
                        "type": "text",
                        "transform": { "x": 1, "y": 2 },
                        "size": { "width": 10, "height": 10 },
                        "text": "<safe>"
                    }
                }
            }),
            format: ExportFormat::Svg,
            scope: ExportScope::Board,
            selected_entity_ids: Vec::new(),
            scale: 1,
            include_background: true,
        })
        .unwrap();
        assert!(response.bytes_written > 0);
        assert!(fs::read_to_string(response.path).unwrap().contains("&lt;safe&gt;"));
        let _ = fs::remove_dir_all(home);
        std::env::remove_var("HANIRA_HOME");
    }

    #[test]
    fn rejects_empty_selection_export() {
        let result = export_board(&ExportBoardRequest {
            document: json!({ "schemaVersion": 1, "entities": {} }),
            format: ExportFormat::Svg,
            scope: ExportScope::Selection,
            selected_entity_ids: Vec::new(),
            scale: 1,
            include_background: true,
        });
        assert!(result.is_err());
    }
}
