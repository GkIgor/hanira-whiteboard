# Roadmap — Hanira

## Fase 0 — Fundação

- workspace Tauri 2 + Angular 22;
- `DESIGN.md`, RFC-0007 e pacote `docs/design/`;
- package `design-system` com tokens JSON e geração CSS/TypeScript;
- Design Lab de desenvolvimento;
- shell placeholder canônico com screenshots de referência;
- Angular standalone e zoneless;
- build oficial Angular CLI/esbuild;
- package `board-engine` sem Angular;
- bridge Angular ↔ engine;
- gateways Tauri tipados;
- CI, lint, testes e schemas;
- benchmark vazio e telemetria somente local de desenvolvimento.

## Fase 1 — Documento e comandos

- BoardDocument normalizado;
- IDs estáveis;
- reducers;
- change sets;
- inversas;
- undo/redo;
- migrations;
- property tests.

## Fase 2 — Vertical slice do canvas

- Canvas 2D;
- câmera;
- pan/zoom;
- rectangle/text;
- seleção;
- hit-test indexado;
- culling;
- transient drag;
- commit no `pointerup`;
- nenhum update Angular por frame.

## Fase 3 — Application surface Angular

- shell, toolbar e sidebar seguindo `DESIGN.md`;
- primitives iniciais do design system;
- inspector básico;
- overlay root;
- dialogs e modais;
- menu de contexto orientado por hit-test da engine;
- command palette;
- golden flows visuais: empty board, seleção, menu, inspector, palette e asset picker;
- lazy routes e `@defer` por feature.

## Fase 4 — Persistência

- `.hanira`;
- archive;
- save atômico;
- journal;
- recovery;
- recent files;
- teste de save interrompido preservando arquivo antigo.

## Fase 5 — Smart containers

- transforms locais;
- reparent;
- free/horizontal/vertical/grid;
- padding;
- title;
- collapse;
- layout determinístico;
- connectors entre hierarquias.

## Fase 6 — Connectors e texto

- anchors;
- direct/orthogonal;
- waypoints;
- labels;
- obstáculos;
- interface de routing preparada para A*;
- text overlay Angular apenas durante edição;
- fontes e testes de medição.

## Fase 7 — Asset Packs

- schemas;
- install copy/link;
- registry;
- busca;
- SVG compiler;
- raster validation;
- cache;
- trust states;
- licença/proveniência.

## Fase 8 — Snapshots e export

- snapshots por hash;
- fallback sem pack;
- notices;
- SVG;
- PNG;
- seleção/container.

## Fase 9 — DSL e protocolo de IA

- grammar;
- parser;
- printer determinístico;
- command projection;
- dry-run;
- diagnostics;
- preconditions;
- preview.

## Fase 10 — Hardening

- accessibility do shell e do canvas host;
- visual regression da shell, Design Lab e canvas chrome;
- atalhos;
- installers;
- packs oficiais;
- benchmark cross-platform;
- revisão de segurança;
- medição de bundle e startup;
- avaliação de WebGL/WebGPU somente com dados.
