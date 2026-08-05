# ADR-0003: Mutação do documento por comandos

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

UI, atalhos, importadores, DSL e IA precisam alterar o mesmo documento sem quebrar undo, validação e determinismo.

## Decisão

Toda mutação persistente passa por command reducer. Comandos são unions serializáveis, validados e transacionais. Gestos usam preview transitório e comitam uma única operação no final. Reducer retorna documento, inversa e change set.

## Consequências

Cria um único modelo de edição e simplifica testes, AI safety e undo. Exige disciplina e mais design inicial.

## Alternativas

Setters espalhados foram rejeitados. Snapshot undo foi rejeitado como estratégia principal. Event sourcing completo não será usado no MVP.
