# Design da Hanira

Este diretório transforma a direção visual da Hanira em contratos operacionais.

## Ordem de leitura para trabalho visual

1. [`/DESIGN.md`](../../DESIGN.md) — contrato curto e obrigatório;
2. [`VISUAL_DIRECTION.md`](VISUAL_DIRECTION.md) — personalidade e referências;
3. [`DESIGN_TOKENS.md`](DESIGN_TOKENS.md) — arquitetura dos tokens;
4. [`APPLICATION_SHELL.md`](APPLICATION_SHELL.md) — estrutura permanente da aplicação;
5. [`CANVAS_VISUAL_LANGUAGE.md`](CANVAS_VISUAL_LANGUAGE.md) — linguagem visual do canvas;
6. [`COMPONENT_INVENTORY.md`](COMPONENT_INVENTORY.md) — primitives e componentes autorizados;
7. [`INTERACTION_PATTERNS.md`](INTERACTION_PATTERNS.md) — comportamento e input;
8. [`UI_STATE_CATALOG.md`](UI_STATE_CATALOG.md) — estados visuais e semânticos;
9. [`WIREFRAMES.md`](WIREFRAMES.md) — fluxos-chave;
10. [`ACCESSIBILITY.md`](ACCESSIBILITY.md) — requisitos de acessibilidade;
11. [`DESIGN_QA.md`](DESIGN_QA.md) — revisão, screenshots e regressão visual.

A decisão formal está na [`RFC-0007`](../rfcs/0007-hanira-design-system.md).

## Artefatos esperados no código

Quando a implementação começar, a fonte executável deve viver em:

```text
packages/design-system/
├── src/tokens/
│   ├── core.json
│   ├── semantic.dark.json
│   ├── semantic.light.json
│   ├── canvas.dark.json
│   └── canvas.light.json
├── src/icons/
├── scripts/generate-tokens.ts
└── generated/
    ├── tokens.css
    ├── tokens.ts
    └── canvas-theme.ts
```

O Markdown explica o contrato. Os JSONs de `packages/design-system` serão a fonte canônica executável.
