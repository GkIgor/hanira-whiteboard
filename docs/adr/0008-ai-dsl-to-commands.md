# ADR-0008: DSL e IA compilam para comandos

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

Uma DSL é ótima para estrutura, mas não consegue ser a representação completa de posição, estilo, routing e snapshot. IA editando JSON raw destruiria invariantes.

## Decisão

Documento versionado é canônico. DSL e IA produzem command batches. Ambos passam por schema, validação semântica, dry-run, preconditions, approval e undo. Mermaid pode existir como importer/exporter, nunca como canônico.

## Consequências

AI safety e paridade entre edição humana e automática. A DSL não preservará todos os detalhes visuais e precisa de diagnósticos com source spans.

## Alternativas

JSON raw e screenshot-based editing foram rejeitados. Mermaid canônico também.
