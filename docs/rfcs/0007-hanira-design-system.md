# RFC-0007 — Hanira Design System e MVP Shell

- Status: Accepted
- Data: 2026-08-04
- Owners: Product / Application Surface / Board Engine

## 1. Contexto

A arquitetura define ownership entre Angular, Board Engine e Rust, mas isso não garante consistência visual. Sem um contrato executável, cada feature pode introduzir cor, spacing, component, overlay e estado próprios, criando divergência mesmo com módulos tecnicamente corretos.

A Hanira precisa nascer como uma estação de trabalho coerente, não receber “design” somente depois das features.

## 2. Decisão

Adotar um design system dark-first chamado **Hanira Technical Workstation**, com:

1. `DESIGN.md` na raiz como contrato curto e leitura obrigatória;
2. documentação operacional em `docs/design/`;
3. tokens canônicos em JSON dentro de `packages/design-system` quando o código for iniciado;
4. geração determinística de CSS variables e tema TypeScript do canvas;
5. Design Lab disponível apenas em desenvolvimento;
6. shell canônico implementado antes das features visuais completas;
7. screenshots e testes visuais dos fluxos principais;
8. separação estrita entre application tokens, canvas chrome tokens e document values.

## 3. Direção aceita

- Modern Technical Minimalism;
- dark-first;
- compact density;
- 4px grid;
- Geist para UI;
- JetBrains Mono para dados técnicos;
- Hanira Cyan para foco/seleção/ação;
- Path Amber para caminho/roteamento;
- superfícies e bordas no lugar de sombras;
- radius curto;
- motion rápido e funcional;
- canvas como protagonista.

## 4. Ownership

### Angular

- shell;
- toolbar e docks;
- inspector;
- menus, dialogs, popovers e command palette;
- Design Lab;
- acessibilidade da application surface.

### Board Engine

- grid;
- seleção;
- handles e anchors;
- guides;
- connector preview;
- drop targets;
- renderização e feedback de gesto.

### Documento

- cores e styles persistidos;
- typography de entidades;
- connector style;
- background exportável.

O documento não persiste referências a CSS variables do tema.

## 5. Arquitetura de tokens

```text
JSON source
   ├── generate CSS variables → Angular
   ├── generate readonly TS → shared contracts
   └── generate CanvasTheme → Board Engine
```

A Board Engine recebe tema resolvido quando o tema muda. Ela não consulta DOM ou CSS por frame.

## 6. Shell MVP

```text
40px top bar
48px tool rail
fluid board host
304px inspector default
24px status bar
overlay root independente
```

Janela mínima de referência: `960x640`. Responsividade mobile não faz parte do MVP.

## 7. Design Lab

A rota `/dev/design-lab` deve ser excluída ou inacessível em produção e conter:

- tokens;
- typography;
- primitives;
- variants;
- states;
- overlays;
- shell widths;
- canvas chrome;
- accessibility/reduced motion cases.

## 8. Regras de contribuição

- nenhum hex/spacing/radius local em feature;
- nenhuma primitive sem Design Lab;
- nenhuma entidade do canvas como component Angular;
- nenhuma mudança visual importante sem screenshot;
- estados interativos e acessibilidade são parte do done;
- document values não usam tokens vivos da aplicação.

## 9. Rollout

### Etapa A — documentação

- aceitar esta RFC;
- adicionar `DESIGN.md` e `docs/design/`;
- atualizar AGENTS, roadmap e contributing.

### Etapa B — foundations

- criar package de tokens;
- gerador CSS/TS;
- fonts/fallbacks;
- icon wrapper;
- primitives iniciais.

### Etapa C — shell

- app shell;
- board host;
- docks;
- overlay root;
- status bar;
- Design Lab.

### Etapa D — flows

- empty board;
- selection/inspector;
- context menu;
- command palette;
- asset picker;
- text/command panel.

### Etapa E — QA

- Playwright screenshots;
- accessibility checks;
- scale/DPR matrix;
- visual regression policy.

## 10. Consequências

### Positivas

- consistência desde a primeira tela;
- contrato legível por humanos e agentes;
- tema compartilhado sem acoplamento Angular/engine;
- menor criação de componentes locais;
- regressões visuais detectáveis;
- futura implementação de tema claro viável.

### Custos

- trabalho inicial antes de features visíveis;
- manutenção de gerador e Design Lab;
- revisão explícita para novas primitives;
- screenshots podem variar por plataforma.

## 11. Alternativas rejeitadas

### Improvisar por feature

Rápido no primeiro componente, caro e inconsistente no produto inteiro.

### Usar somente uma library pronta

Uma library pode fornecer primitives, mas não define canvas chrome, ownership, densidade ou linguagem específica da Hanira.

### CSS variables sem fonte tipada

Não atende Board Engine e permite divergência silenciosa.

### Figma/moodboard como única fonte

Útil para exploração, insuficiente para agentes e implementação determinística.
