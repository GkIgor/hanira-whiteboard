# ADR-0009: Data dir nativo com override

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

`~/.hanira` é simples no Linux, mas não segue convenções de macOS e Windows. Desenvolvimento e instalações portáteis ainda precisam de controle.

## Decisão

Se `HANIRA_HOME` existir, usar o valor validado. Caso contrário, usar app data dir nativo do Tauri. O frontend nunca monta paths.

## Consequências

Comportamento nativo e configuração opcional. O path muda por plataforma e precisa ser mostrado na UI.

## Alternativas

`$HOME/.hanira` fixo e pasta ao lado do executável foram rejeitados.
