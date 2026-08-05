# ADR-0002: Canvas 2D com cena retida

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

Um elemento DOM por entidade tende a escalar mal. WebGL/WebGPU aumenta teto, mas adiciona batching, shaders e texto complexo antes de existir benchmark.

## Decisão

Começar com Canvas 2D atrás de uma interface de renderer. Derivar uma cena retida com transforms, estilos, texto, assets, rotas e visibilidade. Usar DOM apenas para chrome e edição ativa de texto. Qualquer migração para GPU exige medição e ADR.

## Consequências

Entrega inicial mais simples e vetorial. Pode exigir renderer GPU no futuro. Métrica de texto varia por plataforma e precisa de testes.

## Alternativas

SVG DOM e HTML por entidade foram rejeitados. WebGL imediato foi adiado até existir evidência.
