# ADR-0007: Containers como hierarquia real

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

Frames visuais não representam corretamente ownership, movimento, collapse, export e layout. IA não deve inferir hierarquia por coordenadas.

## Decisão

Container é entidade com filhos ordenados. Cada filho possui `parentId` e transform local. World transform é derivado. Reparent é comando e preserva posição mundial em layout livre. Ciclos são inválidos.

## Consequências

Movimento e export ficam corretos e estrutura vira legível por máquina. Transform, hit-test e routing precisam entender ancestors.

## Alternativas

Grupo flat com cópia de movimento foi rejeitado. Árvore serializada aninhada foi rejeitada em favor de IDs normalizados.
