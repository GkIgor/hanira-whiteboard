# ADR-0013: Nome e namespaces Hanira

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

O codinome inicial não possuía identidade definitiva. O produto precisa de nome, extensão, namespaces e comandos consistentes antes do bootstrap do repositório.

## Decisão

Adotar **Hanira**, formado por **HA**rt, **NI**lsson e **RA**phael, autores do trabalho que apresentou A*.

Convenções:

- arquivo: `.hanira`;
- projeção textual: `.hanira.txt`;
- pack: `.hanira-pack`;
- CLI: `hanira` e `hanira-pack`;
- override de storage: `HANIRA_HOME`;
- namespaces/MIME: `hanira`.

## Consequências

A marca ganha uma história coerente com conectores, caminhos e arquitetura. Identificadores precisam ser usados de forma uniforme em schemas, exemplos, Tauri bundle identifier e documentação.

A escolha não substitui busca jurídica de anterioridade antes da publicação.
