use crate::errors::{HaniraError, HaniraResult};
use serde_json::Value;
use std::collections::HashMap;

const ZIP_LOCAL_FILE_HEADER: u32 = 0x0403_4b50;
const ZIP_CENTRAL_DIRECTORY_HEADER: u32 = 0x0201_4b50;
const ZIP_END_OF_CENTRAL_DIRECTORY: u32 = 0x0605_4b50;
const MAX_ARCHIVE_BYTES: usize = 32 * 1024 * 1024;
const MAX_ENTRY_BYTES: usize = 16 * 1024 * 1024;

#[derive(Debug, Clone)]
struct ZipEntry {
    name: String,
    data: Vec<u8>,
}

pub fn create_hanira_archive(document_json: &Value) -> HaniraResult<Vec<u8>> {
    validate_document_json(document_json)?;

    let document_bytes = serde_json::to_vec_pretty(document_json)
        .map_err(|error| HaniraError::new("archive.serialize-document", error.to_string()))?;
    let manifest_bytes = br#"{
  "format": "hanira.archive",
  "version": 1
}"#
    .to_vec();

    write_zip_store(&[
        ZipEntry {
            name: "manifest.json".to_string(),
            data: manifest_bytes,
        },
        ZipEntry {
            name: "document.json".to_string(),
            data: document_bytes,
        },
    ])
}

pub fn read_hanira_document(archive_bytes: &[u8]) -> HaniraResult<Value> {
    if archive_bytes.len() > MAX_ARCHIVE_BYTES {
        return Err(HaniraError::new(
            "archive.too-large",
            "Archive exceeds the maximum allowed size.",
        ));
    }

    let entries = read_zip_store(archive_bytes)?;
    let document_bytes = entries
        .get("document.json")
        .ok_or_else(|| HaniraError::new("archive.document-missing", "document.json is missing."))?;
    let document_json = serde_json::from_slice::<Value>(document_bytes)
        .map_err(|error| HaniraError::new("archive.invalid-document-json", error.to_string()))?;
    validate_document_json(&document_json)?;
    Ok(document_json)
}

fn validate_document_json(document_json: &Value) -> HaniraResult<()> {
    let schema_version = document_json
        .get("schemaVersion")
        .and_then(Value::as_u64)
        .ok_or_else(|| {
            HaniraError::new(
                "archive.document-schema-version-missing",
                "Board document must include schemaVersion.",
            )
        })?;

    if schema_version != 1 {
        return Err(HaniraError::new(
            "archive.document-schema-version-unsupported",
            "Only BoardDocument schemaVersion 1 is supported.",
        ));
    }

    if !document_json.get("entities").is_some_and(Value::is_object) {
        return Err(HaniraError::new(
            "archive.document-entities-missing",
            "Board document must include entities object.",
        ));
    }

    if !document_json.get("pages").is_some_and(Value::is_array) {
        return Err(HaniraError::new(
            "archive.document-pages-missing",
            "Board document must include pages array.",
        ));
    }

    Ok(())
}

fn write_zip_store(entries: &[ZipEntry]) -> HaniraResult<Vec<u8>> {
    let mut output = Vec::new();
    let mut central_directory = Vec::new();

    for entry in entries {
        validate_entry_name(&entry.name)?;
        if entry.data.len() > MAX_ENTRY_BYTES {
            return Err(HaniraError::new(
                "archive.entry-too-large",
                "Archive entry exceeds the maximum allowed size.",
            ));
        }

        let local_header_offset = checked_u32(output.len(), "archive.offset-too-large")?;
        let name_bytes = entry.name.as_bytes();
        let name_len = checked_u16(name_bytes.len(), "archive.entry-name-too-long")?;
        let data_len = checked_u32(entry.data.len(), "archive.entry-too-large")?;
        let crc = crc32(&entry.data);

        write_u32(&mut output, ZIP_LOCAL_FILE_HEADER);
        write_u16(&mut output, 20);
        write_u16(&mut output, 0);
        write_u16(&mut output, 0);
        write_u16(&mut output, 0);
        write_u16(&mut output, 0);
        write_u32(&mut output, crc);
        write_u32(&mut output, data_len);
        write_u32(&mut output, data_len);
        write_u16(&mut output, name_len);
        write_u16(&mut output, 0);
        output.extend_from_slice(name_bytes);
        output.extend_from_slice(&entry.data);

        write_u32(&mut central_directory, ZIP_CENTRAL_DIRECTORY_HEADER);
        write_u16(&mut central_directory, 20);
        write_u16(&mut central_directory, 20);
        write_u16(&mut central_directory, 0);
        write_u16(&mut central_directory, 0);
        write_u16(&mut central_directory, 0);
        write_u16(&mut central_directory, 0);
        write_u32(&mut central_directory, crc);
        write_u32(&mut central_directory, data_len);
        write_u32(&mut central_directory, data_len);
        write_u16(&mut central_directory, name_len);
        write_u16(&mut central_directory, 0);
        write_u16(&mut central_directory, 0);
        write_u16(&mut central_directory, 0);
        write_u16(&mut central_directory, 0);
        write_u32(&mut central_directory, 0);
        write_u32(&mut central_directory, local_header_offset);
        central_directory.extend_from_slice(name_bytes);
    }

    let central_directory_offset = checked_u32(output.len(), "archive.offset-too-large")?;
    let central_directory_size = checked_u32(
        central_directory.len(),
        "archive.central-directory-too-large",
    )?;
    output.extend_from_slice(&central_directory);
    write_u32(&mut output, ZIP_END_OF_CENTRAL_DIRECTORY);
    write_u16(&mut output, 0);
    write_u16(&mut output, 0);
    write_u16(&mut output, checked_u16(entries.len(), "archive.too-many-entries")?);
    write_u16(&mut output, checked_u16(entries.len(), "archive.too-many-entries")?);
    write_u32(&mut output, central_directory_size);
    write_u32(&mut output, central_directory_offset);
    write_u16(&mut output, 0);
    Ok(output)
}

fn read_zip_store(bytes: &[u8]) -> HaniraResult<HashMap<String, Vec<u8>>> {
    let eocd_offset = find_eocd(bytes)?;
    let entry_count = read_u16(bytes, eocd_offset + 10)? as usize;
    let central_directory_size = read_u32(bytes, eocd_offset + 12)? as usize;
    let central_directory_offset = read_u32(bytes, eocd_offset + 16)? as usize;
    if central_directory_offset + central_directory_size > bytes.len() {
        return Err(HaniraError::new(
            "archive.central-directory-invalid",
            "Central directory is outside archive bounds.",
        ));
    }

    let mut offset = central_directory_offset;
    let mut entries = HashMap::new();
    for _ in 0..entry_count {
        if read_u32(bytes, offset)? != ZIP_CENTRAL_DIRECTORY_HEADER {
            return Err(HaniraError::new(
                "archive.central-directory-header-invalid",
                "Invalid central directory header.",
            ));
        }
        let compression_method = read_u16(bytes, offset + 10)?;
        if compression_method != 0 {
            return Err(HaniraError::new(
                "archive.unsupported-compression",
                "Only stored ZIP entries are supported.",
            ));
        }

        let expected_crc = read_u32(bytes, offset + 16)?;
        let compressed_size = read_u32(bytes, offset + 20)? as usize;
        let uncompressed_size = read_u32(bytes, offset + 24)? as usize;
        let name_len = read_u16(bytes, offset + 28)? as usize;
        let extra_len = read_u16(bytes, offset + 30)? as usize;
        let comment_len = read_u16(bytes, offset + 32)? as usize;
        let local_header_offset = read_u32(bytes, offset + 42)? as usize;
        let name_start = offset + 46;
        let name_end = name_start + name_len;
        if name_end > bytes.len() {
            return Err(HaniraError::new(
                "archive.entry-name-invalid",
                "Entry name is outside archive bounds.",
            ));
        }
        let name = std::str::from_utf8(&bytes[name_start..name_end])
            .map_err(|error| HaniraError::new("archive.entry-name-utf8", error.to_string()))?
            .to_string();
        validate_entry_name(&name)?;

        if compressed_size != uncompressed_size || uncompressed_size > MAX_ENTRY_BYTES {
            return Err(HaniraError::new(
                "archive.entry-size-invalid",
                "Entry size is invalid or too large.",
            ));
        }

        let data = read_local_file_data(bytes, local_header_offset, compressed_size)?;
        if crc32(&data) != expected_crc {
            return Err(HaniraError::new(
                "archive.crc-mismatch",
                "Entry checksum does not match.",
            ));
        }
        entries.insert(name, data);
        offset = name_end + extra_len + comment_len;
    }

    Ok(entries)
}

fn read_local_file_data(bytes: &[u8], offset: usize, size: usize) -> HaniraResult<Vec<u8>> {
    if read_u32(bytes, offset)? != ZIP_LOCAL_FILE_HEADER {
        return Err(HaniraError::new(
            "archive.local-header-invalid",
            "Invalid local file header.",
        ));
    }
    let name_len = read_u16(bytes, offset + 26)? as usize;
    let extra_len = read_u16(bytes, offset + 28)? as usize;
    let data_start = offset + 30 + name_len + extra_len;
    let data_end = data_start + size;
    if data_end > bytes.len() {
        return Err(HaniraError::new(
            "archive.entry-data-invalid",
            "Entry data is outside archive bounds.",
        ));
    }
    Ok(bytes[data_start..data_end].to_vec())
}

fn validate_entry_name(name: &str) -> HaniraResult<()> {
    if name.is_empty()
        || name.starts_with('/')
        || name.contains('\\')
        || name.split('/').any(|part| part == ".." || part.is_empty())
    {
        return Err(HaniraError::new(
            "archive.entry-name-unsafe",
            "Archive entry name is unsafe.",
        ));
    }
    Ok(())
}

fn find_eocd(bytes: &[u8]) -> HaniraResult<usize> {
    if bytes.len() < 22 {
        return Err(HaniraError::new("archive.too-small", "Archive is too small."));
    }

    let start = bytes.len().saturating_sub(66_000);
    for offset in (start..=bytes.len() - 4).rev() {
        if read_u32(bytes, offset)? == ZIP_END_OF_CENTRAL_DIRECTORY {
            return Ok(offset);
        }
    }

    Err(HaniraError::new(
        "archive.eocd-missing",
        "ZIP end of central directory was not found.",
    ))
}

fn crc32(bytes: &[u8]) -> u32 {
    let mut crc = 0xffff_ffff;
    for byte in bytes {
        crc ^= u32::from(*byte);
        for _ in 0..8 {
            let mask = 0u32.wrapping_sub(crc & 1);
            crc = (crc >> 1) ^ (0xedb8_8320 & mask);
        }
    }
    !crc
}

fn read_u16(bytes: &[u8], offset: usize) -> HaniraResult<u16> {
    let slice = bytes.get(offset..offset + 2).ok_or_else(|| {
        HaniraError::new("archive.read-out-of-bounds", "Archive read is out of bounds.")
    })?;
    Ok(u16::from_le_bytes([slice[0], slice[1]]))
}

fn read_u32(bytes: &[u8], offset: usize) -> HaniraResult<u32> {
    let slice = bytes.get(offset..offset + 4).ok_or_else(|| {
        HaniraError::new("archive.read-out-of-bounds", "Archive read is out of bounds.")
    })?;
    Ok(u32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]]))
}

fn write_u16(output: &mut Vec<u8>, value: u16) {
    output.extend_from_slice(&value.to_le_bytes());
}

fn write_u32(output: &mut Vec<u8>, value: u32) {
    output.extend_from_slice(&value.to_le_bytes());
}

fn checked_u16(value: usize, code: &'static str) -> HaniraResult<u16> {
    u16::try_from(value).map_err(|_| HaniraError::new(code, "Value exceeds u16 range."))
}

fn checked_u32(value: usize, code: &'static str) -> HaniraResult<u32> {
    u32::try_from(value).map_err(|_| HaniraError::new(code, "Value exceeds u32 range."))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn round_trips_minimal_document() {
        let document = json!({
            "schemaVersion": 1,
            "id": "board",
            "title": "Board",
            "revision": 1,
            "pages": [],
            "entities": {}
        });

        let archive = create_hanira_archive(&document).unwrap();
        assert_eq!(read_hanira_document(&archive).unwrap()["id"], "board");
    }

    #[test]
    fn rejects_invalid_document() {
        let document = json!({ "schemaVersion": 2, "pages": [], "entities": {} });
        assert!(create_hanira_archive(&document).is_err());
    }

    #[test]
    fn rejects_unsafe_archive_entry_names() {
        assert!(validate_entry_name("../document.json").is_err());
        assert!(validate_entry_name("/document.json").is_err());
        assert!(validate_entry_name("nested//document.json").is_err());
        assert!(validate_entry_name("nested\\document.json").is_err());
    }

    #[test]
    fn rejects_unsupported_zip_compression() {
        let document = json!({
            "schemaVersion": 1,
            "id": "board",
            "title": "Board",
            "revision": 1,
            "pages": [],
            "entities": {}
        });
        let mut archive = create_hanira_archive(&document).unwrap();
        let central_directory_offset = {
            let eocd_offset = find_eocd(&archive).unwrap();
            read_u32(&archive, eocd_offset + 16).unwrap() as usize
        };
        archive[central_directory_offset + 10] = 8;

        assert!(read_hanira_document(&archive).is_err());
    }

    #[test]
    fn rejects_crc_mismatch() {
        let document = json!({
            "schemaVersion": 1,
            "id": "board",
            "title": "Board",
            "revision": 1,
            "pages": [],
            "entities": {}
        });
        let mut archive = create_hanira_archive(&document).unwrap();
        let board_offset = archive
            .windows("board".len())
            .position(|window| window == b"board")
            .unwrap();
        archive[board_offset] = b'c';

        assert!(read_hanira_document(&archive).is_err());
    }
}
