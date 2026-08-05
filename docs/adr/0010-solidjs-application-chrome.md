# ADR-0010: SolidJS para chrome da aplicação

- **Status:** Superseded por ADR-0011
- **Date:** 2026-08-04

## Contexto

A proposta inicial escolheu SolidJS por runtime pequeno e reatividade granular para menus, painéis e overlays.

## Decisão histórica

Usar SolidJS para a superfície da aplicação, mantendo a engine independente.

## Motivo da substituição

Após avaliar Angular 22 zoneless, Signals, `@defer`, o tamanho real da aplicação e a experiência da equipe, a decisão foi substituída pela ADR-0011. A separação entre framework e engine foi preservada e detalhada na ADR-0012.
