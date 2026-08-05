# ADR-0001: Usar Tauri 2

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

O produto precisa de janela desktop, filesystem, diálogos e uma UI web. Electron funciona, mas carregar Chromium próprio conflita com a meta de leveza. Uma UI totalmente nativa aumentaria muito o custo do editor.

## Decisão

Usar Tauri 2. O frontend roda no WebView do sistema e o core nativo é Rust. Commands Tauri são usados para request/response; events apenas para lifecycle e progresso. Capabilities, permissions e CSP são explícitas e mínimas. O frontend só chama Tauri por gateways tipados.

## Consequências

Vantagens: shell menor, frontend web, boundary Rust e empacotamento nativo. Custos: diferenças entre WebViews, duas linguagens e necessidade de testes cross-platform.

## Alternativas

Electron foi rejeitado pela meta de leveza. UI Rust nativa foi rejeitada pelo custo e velocidade de iteração. Flutter é viável, mas não atende tão bem ao desenho escolhido de WebView + Rust.
