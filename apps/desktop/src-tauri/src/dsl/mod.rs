use crate::errors::{HaniraError, HaniraResult};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

const MAX_DSL_BYTES: usize = 20 * 1024 * 1024;
const MAX_COMMANDS: usize = 10_000;
const DEFAULT_TIMESTAMP: &str = "2026-08-05T00:00:00.000Z";

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DslCompileRequest {
    pub source: String,
    pub document_id: String,
    pub base_revision: u64,
    #[serde(default)]
    pub dry_run: bool,
    #[serde(default = "default_page_id")]
    pub page_id: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DslCompileResponse {
    pub ok: bool,
    pub revision: u64,
    pub diagnostics: Vec<DslDiagnostic>,
    pub ast: Option<DslProgram>,
    pub batch: Option<Value>,
    pub printed: Option<String>,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DslDiagnostic {
    pub code: String,
    pub message: String,
    pub severity: DslSeverity,
    pub span: SourceSpan,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum DslSeverity {
    Error,
    Warning,
}

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SourceSpan {
    pub start: usize,
    pub end: usize,
    pub line: usize,
    pub column: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DslProgram {
    pub containers: Vec<DslContainer>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DslContainer {
    pub id: String,
    pub label: String,
    pub layout: String,
    pub children: Vec<DslEntity>,
    pub connectors: Vec<DslConnector>,
    pub span: SourceSpan,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DslEntity {
    pub kind: String,
    pub id: String,
    pub label: String,
    pub span: SourceSpan,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DslConnector {
    pub from: String,
    pub to: String,
    pub label: Option<String>,
    pub span: SourceSpan,
}

#[derive(Debug, Clone, PartialEq)]
enum TokenKind {
    Identifier(String),
    String(String),
    Arrow,
    LeftBrace,
    RightBrace,
    Eof,
}

#[derive(Debug, Clone)]
struct Token {
    kind: TokenKind,
    span: SourceSpan,
}

pub fn compile_dsl(request: &DslCompileRequest) -> HaniraResult<DslCompileResponse> {
    if request.source.len() > MAX_DSL_BYTES {
        return Err(HaniraError::new(
            "dsl.source-too-large",
            "DSL source exceeds the maximum allowed size.",
        ));
    }

    let tokens = tokenize(&request.source);
    if !tokens.diagnostics.is_empty() {
        return Ok(DslCompileResponse {
            ok: false,
            revision: request.base_revision,
            diagnostics: tokens.diagnostics,
            ast: None,
            batch: None,
            printed: None,
            summary: "DSL contains lexical errors.".to_string(),
        });
    }

    let mut parser = Parser::new(tokens.tokens);
    let ast = parser.parse_program();
    if !parser.diagnostics.is_empty() {
        return Ok(DslCompileResponse {
            ok: false,
            revision: request.base_revision,
            diagnostics: parser.diagnostics,
            ast: None,
            batch: None,
            printed: None,
            summary: "DSL contains syntax errors.".to_string(),
        });
    }

    let printed = print_program(&ast);
    let batch = project_to_command_batch(&ast, request)?;
    let warnings = semantic_warnings(&ast);
    let command_count = batch
        .get("commands")
        .and_then(Value::as_array)
        .map_or(0, Vec::len);
    Ok(DslCompileResponse {
        ok: true,
        revision: request.base_revision,
        diagnostics: warnings,
        ast: Some(ast),
        batch: Some(batch),
        printed: Some(printed),
        summary: format!("Projected {command_count} deterministic commands."),
    })
}

struct TokenizeResult {
    tokens: Vec<Token>,
    diagnostics: Vec<DslDiagnostic>,
}

fn tokenize(source: &str) -> TokenizeResult {
    let mut chars = source.char_indices().peekable();
    let mut tokens = Vec::new();
    let mut diagnostics = Vec::new();
    let mut line = 1usize;
    let mut column = 1usize;

    while let Some((index, ch)) = chars.next() {
        let start_column = column;
        match ch {
            ' ' | '\t' | '\r' => {
                column += 1;
            }
            '\n' => {
                line += 1;
                column = 1;
            }
            '{' => {
                tokens.push(token(TokenKind::LeftBrace, index, index + 1, line, start_column));
                column += 1;
            }
            '}' => {
                tokens.push(token(TokenKind::RightBrace, index, index + 1, line, start_column));
                column += 1;
            }
            '-' if chars.peek().is_some_and(|(_, next)| *next == '>') => {
                let (end_index, _) = chars.next().unwrap_or((index, ch));
                tokens.push(token(TokenKind::Arrow, index, end_index + 1, line, start_column));
                column += 2;
            }
            '"' => {
                let start = index;
                let mut value = String::new();
                let mut end = index + 1;
                let mut closed = false;
                for (string_index, string_ch) in chars.by_ref() {
                    end = string_index + string_ch.len_utf8();
                    column += 1;
                    if string_ch == '"' {
                        closed = true;
                        break;
                    }
                    if string_ch == '\n' {
                        diagnostics.push(diagnostic(
                            "DSL_STRING_NEWLINE",
                            "String literals cannot span lines.",
                            SourceSpan {
                                start,
                                end,
                                line,
                                column: start_column,
                            },
                        ));
                        line += 1;
                        column = 1;
                        break;
                    }
                    value.push(string_ch);
                }
                if closed {
                    tokens.push(token(TokenKind::String(value), start, end, line, start_column));
                    column += 1;
                } else {
                    diagnostics.push(diagnostic(
                        "DSL_STRING_UNTERMINATED",
                        "String literal is missing a closing quote.",
                        SourceSpan {
                            start,
                            end,
                            line,
                            column: start_column,
                        },
                    ));
                }
            }
            _ if is_identifier_start(ch) => {
                let start = index;
                let mut end = index + ch.len_utf8();
                let mut value = String::from(ch);
                while let Some((next_index, next_ch)) = chars.peek().copied() {
                    if !is_identifier_continue(next_ch) {
                        break;
                    }
                    chars.next();
                    value.push(next_ch);
                    end = next_index + next_ch.len_utf8();
                    column += 1;
                }
                tokens.push(token(TokenKind::Identifier(value), start, end, line, start_column));
                column += 1;
            }
            _ => {
                diagnostics.push(diagnostic(
                    "DSL_TOKEN_UNKNOWN",
                    "Unexpected character in DSL source.",
                    SourceSpan {
                        start: index,
                        end: index + ch.len_utf8(),
                        line,
                        column: start_column,
                    },
                ));
                column += 1;
            }
        }
    }

    let eof_index = source.len();
    tokens.push(token(TokenKind::Eof, eof_index, eof_index, line, column));
    TokenizeResult { tokens, diagnostics }
}

struct Parser {
    tokens: Vec<Token>,
    offset: usize,
    diagnostics: Vec<DslDiagnostic>,
}

impl Parser {
    fn new(tokens: Vec<Token>) -> Self {
        Self {
            tokens,
            offset: 0,
            diagnostics: Vec::new(),
        }
    }

    fn parse_program(&mut self) -> DslProgram {
        let mut containers = Vec::new();
        while !self.at_eof() {
            if self.peek_identifier("container") {
                containers.push(self.parse_container());
            } else {
                let span = self.peek().span;
                self.diagnostics.push(diagnostic(
                    "DSL_EXPECTED_CONTAINER",
                    "Expected a container declaration.",
                    span,
                ));
                self.advance();
            }
        }
        DslProgram { containers }
    }

    fn parse_container(&mut self) -> DslContainer {
        let start = self.expect_identifier("container").span;
        let id = self.expect_identifier_value("DSL_CONTAINER_ID");
        let label = self.expect_string_value("DSL_CONTAINER_LABEL");
        self.expect_identifier("layout");
        let layout = self.expect_identifier_value("DSL_CONTAINER_LAYOUT");
        if !matches!(layout.as_str(), "free" | "horizontal" | "vertical" | "grid") {
            self.diagnostics.push(diagnostic(
                "DSL_LAYOUT_UNSUPPORTED",
                "Layout must be free, horizontal, vertical or grid.",
                self.previous_span(),
            ));
        }
        self.expect_kind(TokenKind::LeftBrace, "DSL_CONTAINER_BODY");

        let mut children = Vec::new();
        let mut connectors = Vec::new();
        while !self.at_eof() && !matches!(self.peek().kind, TokenKind::RightBrace) {
            if self.peek_identifier("service") || self.peek_identifier("database") || self.peek_identifier("cache") {
                children.push(self.parse_entity());
            } else if matches!(self.peek().kind, TokenKind::Identifier(_))
                && self.peek_next().is_some_and(|token| matches!(token.kind, TokenKind::Arrow))
            {
                connectors.push(self.parse_connector());
            } else {
                self.diagnostics.push(diagnostic(
                    "DSL_CONTAINER_ITEM",
                    "Expected service, database, cache or connector.",
                    self.peek().span,
                ));
                self.advance();
            }
        }
        self.expect_kind(TokenKind::RightBrace, "DSL_CONTAINER_CLOSE");
        DslContainer {
            id,
            label,
            layout,
            children,
            connectors,
            span: SourceSpan {
                start: start.start,
                end: self.previous_span().end,
                line: start.line,
                column: start.column,
            },
        }
    }

    fn parse_entity(&mut self) -> DslEntity {
        let kind_token = self.advance().clone();
        let kind = match kind_token.kind {
            TokenKind::Identifier(value) => value,
            _ => "service".to_string(),
        };
        let id = self.expect_identifier_value("DSL_ENTITY_ID");
        let label = self.expect_string_value("DSL_ENTITY_LABEL");
        DslEntity {
            kind,
            id,
            label,
            span: kind_token.span,
        }
    }

    fn parse_connector(&mut self) -> DslConnector {
        let from_token = self.advance().clone();
        let from = match from_token.kind {
            TokenKind::Identifier(value) => value,
            _ => String::new(),
        };
        self.expect_kind(TokenKind::Arrow, "DSL_CONNECTOR_ARROW");
        let to = self.expect_identifier_value("DSL_CONNECTOR_TARGET");
        let label = if self.peek_identifier("label") {
            self.advance();
            Some(self.expect_string_value("DSL_CONNECTOR_LABEL"))
        } else {
            None
        };
        DslConnector {
            from,
            to,
            label,
            span: from_token.span,
        }
    }

    fn expect_identifier(&mut self, expected: &str) -> Token {
        let token = self.advance().clone();
        match &token.kind {
            TokenKind::Identifier(value) if value == expected => token,
            _ => {
                self.diagnostics.push(diagnostic(
                    "DSL_KEYWORD_EXPECTED",
                    &format!("Expected keyword `{expected}`."),
                    token.span,
                ));
                token
            }
        }
    }

    fn expect_identifier_value(&mut self, code: &str) -> String {
        let token = self.advance().clone();
        match token.kind {
            TokenKind::Identifier(value) => value,
            _ => {
                self.diagnostics.push(diagnostic(
                    code,
                    "Expected an identifier.",
                    token.span,
                ));
                "invalid".to_string()
            }
        }
    }

    fn expect_string_value(&mut self, code: &str) -> String {
        let token = self.advance().clone();
        match token.kind {
            TokenKind::String(value) => value,
            _ => {
                self.diagnostics.push(diagnostic(
                    code,
                    "Expected a quoted label.",
                    token.span,
                ));
                "Invalid".to_string()
            }
        }
    }

    fn expect_kind(&mut self, expected: TokenKind, code: &str) {
        let token = self.advance().clone();
        if std::mem::discriminant(&token.kind) != std::mem::discriminant(&expected) {
            self.diagnostics.push(diagnostic(code, "Unexpected token.", token.span));
        }
    }

    fn peek_identifier(&self, value: &str) -> bool {
        matches!(&self.peek().kind, TokenKind::Identifier(identifier) if identifier == value)
    }

    fn at_eof(&self) -> bool {
        matches!(self.peek().kind, TokenKind::Eof)
    }

    fn peek(&self) -> &Token {
        &self.tokens[self.offset.min(self.tokens.len().saturating_sub(1))]
    }

    fn peek_next(&self) -> Option<&Token> {
        self.tokens.get(self.offset + 1)
    }

    fn previous_span(&self) -> SourceSpan {
        self.tokens
            .get(self.offset.saturating_sub(1))
            .map(|token| token.span)
            .unwrap_or(SourceSpan {
                start: 0,
                end: 0,
                line: 1,
                column: 1,
            })
    }

    fn advance(&mut self) -> &Token {
        let token = self.peek();
        if !matches!(token.kind, TokenKind::Eof) {
            self.offset += 1;
        }
        let index = self
            .offset
            .saturating_sub(1)
            .min(self.tokens.len().saturating_sub(1));
        &self.tokens[index]
    }
}

fn project_to_command_batch(ast: &DslProgram, request: &DslCompileRequest) -> HaniraResult<Value> {
    let mut commands = Vec::new();
    let mut entity_offset = 0usize;

    for container in &ast.containers {
        let container_id = sanitize_id(&container.id);
        commands.push(json!({
            "id": format!("dsl-create-{container_id}"),
            "type": "entity.create",
            "payload": {
                "entities": [container_entity(container, &request.page_id)]
            },
            "preconditions": {
                "entityDoesNotExist": [container_id]
            },
            "metadata": command_metadata()
        }));

        for (index, child) in container.children.iter().enumerate() {
            let child_id = sanitize_id(&child.id);
            commands.push(json!({
                "id": format!("dsl-create-{child_id}"),
                "type": "entity.create",
                "payload": {
                    "entities": [child_entity(child, container, &request.page_id, index)]
                },
                "preconditions": {
                    "entityExists": [container_id],
                    "entityDoesNotExist": [child_id],
                    "entityType": {
                        container_id.clone(): "container"
                    }
                },
                "metadata": command_metadata()
            }));
            entity_offset += 1;
        }

        for connector in &container.connectors {
            let connector_id = sanitize_id(&format!("{}-to-{}", connector.from, connector.to));
            commands.push(json!({
                "id": format!("dsl-create-{connector_id}"),
                "type": "entity.create",
                "payload": {
                    "entities": [connector_entity(connector, &request.page_id)]
                },
                "preconditions": {
                    "entityExists": [sanitize_id(&connector.from), sanitize_id(&connector.to)],
                    "entityDoesNotExist": [connector_id]
                },
                "metadata": command_metadata()
            }));
        }
    }

    if commands.len() > MAX_COMMANDS {
        return Err(HaniraError::new(
            "dsl.command-limit",
            "Projected command batch exceeds the command limit.",
        ));
    }

    Ok(json!({
        "protocolVersion": 1,
        "id": format!("dsl-batch-{}", request.base_revision + 1),
        "documentId": request.document_id,
        "baseRevision": request.base_revision,
        "idempotencyKey": format!("dsl:{}:{}", request.document_id, request.base_revision),
        "dryRun": request.dry_run,
        "commands": commands,
        "metadata": {
            "source": "dsl",
            "description": format!("DSL projection with {entity_offset} entities")
        }
    }))
}

fn container_entity(container: &DslContainer, page_id: &str) -> Value {
    json!({
        "id": sanitize_id(&container.id),
        "type": "container",
        "pageId": page_id,
        "parentId": null,
        "name": container.label,
        "transform": { "x": 120, "y": 80, "rotation": 0, "scaleX": 1, "scaleY": 1 },
        "size": { "width": 600, "height": 320 },
        "visible": true,
        "locked": false,
        "childIds": [],
        "layout": {
            "mode": container.layout,
            "gap": 48,
            "alignment": "center",
            "padding": { "top": 64, "right": 32, "bottom": 32, "left": 32 }
        },
        "collapsed": false
    })
}

fn child_entity(child: &DslEntity, container: &DslContainer, page_id: &str, index: usize) -> Value {
    let (shape, y) = match child.kind.as_str() {
        "database" => ("ellipse", 200),
        "cache" => ("rectangle", 320),
        _ => ("rectangle", 120),
    };
    json!({
        "id": sanitize_id(&child.id),
        "type": "shape",
        "shape": shape,
        "pageId": page_id,
        "parentId": sanitize_id(&container.id),
        "name": child.label,
        "transform": {
            "x": 180 + (index as i64 * 220),
            "y": y,
            "rotation": 0,
            "scaleX": 1,
            "scaleY": 1
        },
        "size": { "width": 180, "height": 80 },
        "visible": true,
        "locked": false,
        "style": {
            "dslKind": child.kind
        }
    })
}

fn connector_entity(connector: &DslConnector, page_id: &str) -> Value {
    json!({
        "id": sanitize_id(&format!("{}-to-{}", connector.from, connector.to)),
        "type": "connector",
        "pageId": page_id,
        "parentId": null,
        "name": connector.label.clone().unwrap_or_else(|| format!("{} to {}", connector.from, connector.to)),
        "transform": { "x": 0, "y": 0, "rotation": 0, "scaleX": 1, "scaleY": 1 },
        "size": { "width": 0, "height": 0 },
        "visible": true,
        "locked": false,
        "from": { "kind": "entity", "entityId": sanitize_id(&connector.from), "anchor": "right" },
        "to": { "kind": "entity", "entityId": sanitize_id(&connector.to), "anchor": "left" },
        "routing": { "mode": "orthogonal", "waypoints": [] },
        "label": connector.label
    })
}

fn print_program(program: &DslProgram) -> String {
    program
        .containers
        .iter()
        .map(|container| {
            let mut lines = vec![format!(
                "container {} \"{}\" layout {} {{",
                container.id,
                escape_label(&container.label),
                container.layout
            )];
            for child in &container.children {
                lines.push(format!(
                    "  {} {} \"{}\"",
                    child.kind,
                    child.id,
                    escape_label(&child.label)
                ));
            }
            if !container.connectors.is_empty() {
                lines.push(String::new());
            }
            for connector in &container.connectors {
                let label = connector
                    .label
                    .as_ref()
                    .map(|value| format!(" label \"{}\"", escape_label(value)))
                    .unwrap_or_default();
                lines.push(format!("  {} -> {}{}", connector.from, connector.to, label));
            }
            lines.push("}".to_string());
            lines.join("\n")
        })
        .collect::<Vec<_>>()
        .join("\n\n")
}

fn semantic_warnings(program: &DslProgram) -> Vec<DslDiagnostic> {
    let mut warnings = Vec::new();
    for container in &program.containers {
        if sanitize_id(&container.id) != container.id {
            warnings.push(warning(
                "DSL_ID_NORMALIZED",
                "Container id will be normalized before command projection.",
                container.span,
            ));
        }
        for child in &container.children {
            if sanitize_id(&child.id) != child.id {
                warnings.push(warning(
                    "DSL_ID_NORMALIZED",
                    "Entity id will be normalized before command projection.",
                    child.span,
                ));
            }
        }
    }
    warnings
}

fn command_metadata() -> Value {
    json!({
        "source": "dsl",
        "timestamp": DEFAULT_TIMESTAMP
    })
}

fn sanitize_id(value: &str) -> String {
    value
        .chars()
        .map(|ch| {
            if ch.is_ascii_alphanumeric() || matches!(ch, '-' | '_' | '.') {
                ch.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect()
}

fn escape_label(value: &str) -> String {
    value.replace('"', "\\\"")
}

fn token(kind: TokenKind, start: usize, end: usize, line: usize, column: usize) -> Token {
    Token {
        kind,
        span: SourceSpan {
            start,
            end,
            line,
            column,
        },
    }
}

fn diagnostic(code: &str, message: &str, span: SourceSpan) -> DslDiagnostic {
    DslDiagnostic {
        code: code.to_string(),
        message: message.to_string(),
        severity: DslSeverity::Error,
        span,
    }
}

fn warning(code: &str, message: &str, span: SourceSpan) -> DslDiagnostic {
    DslDiagnostic {
        code: code.to_string(),
        message: message.to_string(),
        severity: DslSeverity::Warning,
        span,
    }
}

fn is_identifier_start(ch: char) -> bool {
    ch.is_ascii_alphabetic() || ch == '_'
}

fn is_identifier_continue(ch: char) -> bool {
    ch.is_ascii_alphanumeric() || matches!(ch, '_' | '-' | '.' | '/')
}

fn default_page_id() -> String {
    "page-main".to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn request(source: &str) -> DslCompileRequest {
        DslCompileRequest {
            source: source.to_string(),
            document_id: "board-example".to_string(),
            base_revision: 1,
            dry_run: true,
            page_id: "page-main".to_string(),
        }
    }

    #[test]
    fn parses_and_projects_documented_example() {
        let response = compile_dsl(&request(
            r#"container production "Production" layout horizontal {
  service api "API"
  database postgres "PostgreSQL"
  cache redis "Redis"

  api -> postgres label "SQL"
  api -> redis label "Cache"
}"#,
        ))
        .unwrap();

        assert!(response.ok);
        assert_eq!(response.diagnostics.len(), 0);
        let batch = response.batch.unwrap();
        assert_eq!(batch["commands"].as_array().unwrap().len(), 6);
        assert_eq!(batch["commands"][0]["type"], "entity.create");
        assert_eq!(response.printed.unwrap().contains("api -> postgres label \"SQL\""), true);
    }

    #[test]
    fn reports_syntax_diagnostics_with_span() {
        let response = compile_dsl(&request("service api \"API\"")).unwrap();

        assert!(!response.ok);
        assert_eq!(response.diagnostics[0].code, "DSL_EXPECTED_CONTAINER");
        assert_eq!(response.diagnostics[0].span.line, 1);
    }

    #[test]
    fn rejects_unsupported_layout() {
        let response = compile_dsl(&request(
            r#"container backend "Backend" layout diagonal {
  service api "API"
}"#,
        ))
        .unwrap();

        assert!(!response.ok);
        assert_eq!(response.diagnostics[0].code, "DSL_LAYOUT_UNSUPPORTED");
    }
}
