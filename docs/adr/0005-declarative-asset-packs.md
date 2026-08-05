# ADR-0005: Asset Packs declarativos

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

Usuários precisam instalar bibliotecas próprias. Código executável aumentaria brutalmente risco, compatibilidade e manutenção.

## Decisão

Asset Packs contêm manifest, catálogo, mídia, templates validados, licenças e proveniência. Não podem executar JavaScript, WASM, binário, shell, rede ou HTML arbitrário. “Plugin” fica reservado para uma extensão executável futura e fora do escopo.

## Consequências

Packs ficam simples e seguros, mas não podem implementar renderer customizado. Formatos externos complexos precisam de conversão.

## Alternativas

Plugin executável foi rejeitado. Assets hardcoded e marketplace remoto obrigatório também.
