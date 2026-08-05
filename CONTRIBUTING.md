# Contributing

Antes de alterar código, leia `AGENTS.md`. Para UI, interação ou canvas chrome, leia também `DESIGN.md` e `docs/design/`.

## Quando criar ADR

- framework;
- renderer;
- formato;
- segurança;
- ownership Angular/engine;
- processo;
- plugin model.

## Quando alterar RFC

- qualquer contrato serializado;
- comando público;
- schema;
- comportamento de container;
- integração Angular/engine;
- pack ou snapshot.

## Checklist

- [ ] invariantes preservadas;
- [ ] comandos usados;
- [ ] Board Engine continua sem `@angular/*`;
- [ ] nenhuma entidade virou componente Angular;
- [ ] interação contínua não atualiza Angular por frame;
- [ ] testes adicionados;
- [ ] schemas e exemplos válidos;
- [ ] SVG não entra cru;
- [ ] filesystem continua escopado;
- [ ] docs atualizadas;
- [ ] performance considerada;
- [ ] asset com licença e proveniência.
- [ ] nenhum valor visual local substitui token;
- [ ] estados, teclado e focus-visible foram revisados;
- [ ] primitive/variante nova está no Design Lab;
- [ ] screenshot visual foi adicionada/atualizada quando aplicável.
