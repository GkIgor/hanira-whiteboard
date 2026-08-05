# ADR-0006: Compilar SVG por allowlist

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

SVG pode incluir scripts, eventos, conteúdo externo, `foreignObject`, CSS, filtros e referências. Packs são entrada hostil.

## Decisão

Rust parseia o SVG e compila apenas `svg`, `g`, path e primitivas geométricas, transforms e propriedades limitadas de fill/stroke. Rejeitar scripts, eventos, URLs, `foreignObject`, HTML, animation, filtros e namespaces não suportados. Renderizar somente a representação compilada.

## Consequências

Reduz superfície de ataque e cria cache determinístico. Alguns ícones sofisticados perderão efeitos ou precisarão de normalização.

## Alternativas

SVG inline cru foi rejeitado. Rasterizar tudo perde vetores e recoloração. `<img>` sozinho não oferece controle suficiente.
