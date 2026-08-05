# ADR-0011: Angular 22 para a superfície da aplicação

- **Status:** Accepted
- **Date:** 2026-08-04
- **Supersedes:** ADR-0010

## Contexto

Hanira terá shell, inspectors, dialogs, menus, Asset Packs, exportação, configurações, command palette e painel textual/IA. A aplicação crescerá além de uma casca mínima.

Angular 22 opera zoneless por padrão, possui reatividade granular com Signals e suporta separação de código por `@defer` e lazy routes. A equipe já domina o framework. A Board Engine continuará fora do Angular.

## Decisão

Usar Angular 22 standalone para a superfície da aplicação.

Regras:

- manter zoneless e não adicionar Zone.js;
- usar Signals para estado pequeno da UI;
- usar `@defer` e lazy routes por feature grande;
- usar o build system oficial Angular CLI/esbuild;
- tratar Vite como implementação encapsulada do dev server, não como configuração direta do projeto;
- não usar componente Angular por entidade do quadro;
- não publicar eventos de frame ou `pointermove` para Angular;
- manter a Board Engine sem imports de `@angular/*`.

## Consequências

Vantagens:

- convenções fortes para projeto grande e agentes de código;
- DI, forms, accessibility e composição de UI maduras;
- boa previsibilidade para dialogs, panels e overlays;
- produtividade maior para a equipe.

Custos:

- runtime e bundle-base maiores que SolidJS;
- risco de acoplamento indevido se a fronteira da engine não for respeitada;
- necessidade de medir chunk inicial e startup.

## Alternativas

SolidJS continua mais leve, mas sua vantagem seria pouco aproveitada porque o hot path está na engine. React e Svelte foram rejeitados pela menor adequação ao contexto e experiência da equipe. DOM manual aumentaria manutenção.
