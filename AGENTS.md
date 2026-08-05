# AGENTS.md

Estas regras são obrigatórias para Codex e qualquer outro agente que trabalhe no repositório Hanira.

# Fonte de verdade
As pastas abaixo, é a casa de toda a documentação tecnica que motiva e conduz esse projeto.
Comece por `FILE_INDEX.md` e siga a risca todos os documentos desse repositório.

- docs/
- examples/
- schemas/
- FILE_INDEX.md
- DESIGN.md

## Ordem de leitura

1. `docs/PRD.md`
2. `docs/ARCHITECTURE.md`
3. `docs/NAME_AND_IDENTITY.md`
4. ADRs aceitas em `docs/adr/`
5. RFC do subsistema alterado
6. schemas relacionados em `schemas/`
7. DESIGN.md

## Ordem de execução padrão

Quando o usuário não definir uma prioridade diferente, siga a sequência do `docs/ROADMAP.md`.

Regra prática:

1. concluir a **Fase 0 — Fundação**;
2. iniciar a **Fase 1 — Documento e comandos**;
3. só então avançar para **Fase 2 — Vertical slice do canvas**;
4. depois seguir para **Fase 3 — Application surface Angular** e fases posteriores.

Se houver ambiguidade entre “começar pela UI” e “começar pelo núcleo”, a prioridade padrão é:

1. documento canônico;
2. comandos e reducer transacional;
3. inversas, undo/redo e testes;
4. bridge Angular ↔ engine;
5. shell visual e fluxos de interface.

Não iniciar interações persistentes, ferramentas do canvas ou fluxos completos de UI sem antes existir base mínima de `BoardDocument`, comandos e reducer compatível com as ADRs.

Precedência em caso de conflito:

1. ADR aceita mais recente
2. RFC aprovada
3. contrato operacional específico, como `DESIGN.md`
4. arquitetura
5. PRD
6. implementação atual

Não resolva conflito documental escondido no código. Proponha atualização de ADR ou RFC.

## Invariantes

1. Toda alteração persistente no quadro passa por comandos.
2. Renderer nunca altera o documento.
3. Angular controla a superfície da aplicação; a Board Engine controla a superfície do documento e o frame.
4. A Board Engine não importa `@angular/*`.
5. Componentes Angular não são donos do estado canônico.
6. Movimento contínuo usa preview transitório; `pointerup` comita comando ou lote.
7. Undo/redo trabalha com comandos e inversas, não com snapshots completos.
8. Asset Packs são dados declarativos, sem JavaScript, WASM, binários, shell ou rede.
9. SVG importado nunca entra cru no DOM.
10. Rust controla filesystem, arquivos, packs, hashing, limites, exportação e persistência atômica.
11. TypeScript da engine controla documento ativo, ferramentas, comandos, layout, cena e renderização.
12. O frontend acessa Tauri somente por gateways tipados.
13. O produto funciona sem internet.
14. DSL, importadores e IA compilam para o mesmo protocolo de comandos.
15. IA nunca edita o JSON canônico diretamente.

## Limites de módulos

```text
apps/desktop/src/app/
  core/
    board-bridge/
    tauri/
    workspace/
    settings/
  shell/
  features/
  shared/

packages/board-engine/
  commands/
  document/
  geometry/
  input/
  interaction/
  layout/
  renderer/
  routing/
  scene/
  selection/
  spatial/
  tools/

apps/desktop/src-tauri/src/
  commands/
  persistence/
  asset_packs/
  security/
  export/
  paths/
```

- `board-engine/` não importa Angular, UI de features, Tauri ou filesystem.
- `document/` não depende de DOM ou Canvas.
- `renderer/` recebe cena derivada e estado transitório.
- `commands/` roda em testes sem navegador.
- handlers Tauri devem ser finos.
- `shared/` não pode virar lixão genérico.

## Angular 22

- Use componentes standalone.
- Mantenha o app zoneless; não adicione Zone.js.
- Use Signals para estado pequeno da superfície da aplicação.
- Não transforme `BoardDocument`, `entitiesById` ou cada entidade em Signal.
- Não crie componente, diretiva ou elemento DOM por entidade do canvas.
- `@defer` e lazy loading são por feature relevante, não por dezenas de componentes minúsculos.
- `effect()` serve para integração/side effect controlado, não para propagar mutações de domínio.
- Modais, dialogs, popovers, menus de contexto, tooltips, painéis e forms pertencem ao Angular.
- Hit-test, câmera, world/screen transform e seleção pertencem à engine.
- Um menu de contexto recebe `ContextMenuRequest` da engine e devolve comando.
- Um popover ancorado recebe coordenadas de tela calculadas pela engine.
- Componentes não chamam Tauri `invoke` diretamente.

## TypeScript

- `strict: true`.
- Não use `any`, salvo em fronteira externa validada e reduzida imediatamente.
- Prefira unions discriminadas.
- Geometria deve ser pura.
- Não faça hit-test linear no documento inteiro.
- Dados externos entram como `unknown`, são validados e só então convertidos.
- Não confie em extensão, MIME declarado ou nome de arquivo.
- Evite publicar estado de alta frequência para Angular.

## Rust

- Evite `unwrap()` e `expect()` em caminhos de produção.
- Retorne erros estruturados com códigos estáveis.
- Rejeite path traversal, symlink escape, arquivos enormes e zip bombs.
- Escrita usa arquivo temporário e substituição atômica quando suportada.
- Capabilities e permissões Tauri devem ser mínimas.
- Não exponha comandos genéricos de leitura arbitrária.
- O frontend nunca monta paths internos.

## Comandos

Cada comando persistente:

- possui `type` estável;
- é serializável;
- contém dados suficientes para execução determinística;
- é validado antes da aplicação;
- falha atomicamente;
- produz change set;
- define inversão ou política explícita de undo.

Lotes validam completamente, suportam dry-run, verificam precondições, executam transacionalmente e viram uma entrada de undo por padrão.

É proibido fazer `document.entities[id].x = ...` fora do reducer.

## Performance

- Pan e zoom não alteram documento.
- Não atualize Angular a cada `pointermove`, frame ou pixel de drag.
- Use `requestAnimationFrame`, culling e índice espacial.
- Cacheie assets compilados.
- Não serialize o documento inteiro durante gestos.
- Alteração em hot path precisa de benchmark ou teste de performance.
- WebGL/WebGPU só entra após medição e ADR.
- Otimização com `@defer` deve medir chunk inicial e custo da feature, não ser aplicada por superstição.

## Asset Packs

Nunca execute conteúdo do pack, carregue URL remota, siga path fora da raiz, aceite symlink escapando da raiz, renderize SVG não compilado ou distribua pack oficial sem revisão de licença e proveniência.

## Testes obrigatórios

- reducer de comandos;
- inversão e undo/redo;
- schemas;
- geometria e layout;
- boundary Angular/engine;
- menu de contexto e world/screen mapping;
- ausência de update Angular por gesto contínuo;
- documentos cíclicos;
- archives maliciosos;
- SVG malicioso;
- round-trip de persistência;
- migrations;
- smoke tests do renderer;
- E2E dos fluxos críticos.

Bug corrigido deve ganhar teste de regressão, salvo impossibilidade explicada.

## Evolução de schema

- Nunca altere contrato publicado de forma incompatível no mesmo `schemaVersion`.
- Crie migration explícita.
- Mantenha fixtures antigas.
- Preserve o arquivo original até migration e save concluírem.
- Rejeite versão major futura sem tentar adivinhar.

## Exige ADR nova

- troca de framework;
- troca de renderer;
- mudança no formato persistido;
- mudança de fronteira Rust/WebView;
- mudança de ownership Angular/engine;
- mudança no modelo de comandos;
- plugin executável;
- alteração relevante de segurança.

## Definition of done

- atende PRD, ADR e RFC;
- testes passam;
- schemas e exemplos validam;
- erros são acionáveis;
- offline continua funcionando;
- docs foram atualizadas;
- edição usa o caminho correto de comandos;
- fronteira Angular/engine foi preservada;
- impacto em performance foi considerado.

## Não faça

- Electron;
- Zone.js;
- CRDT no MVP;
- cloud “para depois”;
- plugin executável;
- Mermaid como formato canônico;
- dependência obrigatória de pack para abrir documento;
- acoplamento com OpenAI, Anthropic, Google ou outro fornecedor;
- cópia de asset sem revisão de licença;
- Redux ou arquitetura cerimonial sem necessidade provada;
- componente Angular por shape;
- documento inteiro como Signal;
- otimização que quebre determinismo ou undo.
