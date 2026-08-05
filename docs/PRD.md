# PRD — Hanira

- **Status:** Draft de implementação
- **Modelo:** local-first e offline-first
- **Plataforma inicial:** desktop
- **Stack de aplicação:** Tauri 2 + Rust + Angular 22 + TypeScript

## 1. Resumo

Hanira é um quadro leve para diagramas técnicos e arquitetura de sistemas.

O nome deriva de **HA**rt, **NI**lsson e **RA**phael, autores do trabalho que apresentou o algoritmo A*. A referência representa caminhos, relações e organização estrutural, conceitos centrais do produto.

Hanira não tenta ser um novo Miro. O foco é permitir que desenvolvedores e arquitetos criem diagramas profissionais, estruturados e portáveis sem assinatura, conta, nuvem ou uma interface pesada.

A diferença central é tratar o diagrama como documento estruturado:

- entidades;
- hierarquia;
- relações;
- intenção de layout;
- semântica;
- aparência.

Edição visual, DSL, importadores e IA usam o mesmo pipeline determinístico de comandos.

## 2. Problema

Ferramentas atuais normalmente caem em um dos extremos:

- whiteboards colaborativos completos, caros e pesados;
- ferramentas de rabisco rápidas, mas informais;
- editores maduros com UX antiga e extensibilidade confusa.

Além disso, grupos e frames costumam ser coincidência visual. A hierarquia precisa ser inferida por coordenadas, o que dificulta reorganização, exportação parcial, automação e IA.

## 3. Usuários

Primários:

- arquitetos de software;
- backend, plataforma, infra e DevOps;
- tech leads;
- consultores;
- desenvolvedores documentando sistemas.

Secundários:

- segurança;
- educação técnica;
- produto;
- agentes de IA.

## 4. Princípios

1. Local-first.
2. Estruturado, não apenas visual.
3. Canvas como engine, não árvore DOM.
4. Angular controla a aplicação; a Board Engine controla o documento e o frame.
5. Humanos e máquinas usam os mesmos comandos.
6. Asset Packs declarativos e seguros.
7. Documento portátil com snapshots.
8. Arquitetura de sistemas antes de whiteboard genérico.
9. Mesma entrada + mesmo estado = mesmo resultado.

## 5. Fronteira visual

### Superfície do documento — Board Engine + Canvas

Tudo que pertence ao espaço do quadro, acompanha pan/zoom, participa de hit-test ou precisa aparecer na exportação:

- grid e background;
- shapes e assets;
- texto persistente;
- containers;
- conectores e labels;
- seleção, hover e bounding boxes;
- handles de resize/rotate;
- anchors e preview de conexão;
- guides e snapping;
- marquee;
- previews transitórios de drag e layout.

### Superfície da aplicação — Angular

Tudo que pertence ao shell e precisa de DOM, acessibilidade, foco, formulários ou composição de interface:

- toolbar e sidebar;
- inspector de propriedades;
- modais e dialogs;
- popovers e tooltips ricos;
- menu de contexto;
- command palette;
- gerenciador de Asset Packs;
- configurações;
- exportação;
- painel textual/IA;
- edição ativa de texto como overlay temporário.

A engine faz hit-test e converte coordenadas. Angular apenas apresenta o overlay e despacha a ação escolhida.

## 6. Escopo MVP

### Canvas

- mundo infinito;
- pan e zoom no ponteiro;
- fit selection e fit document;
- grid opcional;
- snap e smart guides;
- seleção múltipla;
- move, resize, duplicate, delete;
- z-order;
- align e distribute;
- atalhos;
- command palette.

### Entidades

- rectangle;
- ellipse;
- text;
- asset;
- container;
- connector.

### Texto

- edição inline com overlay DOM Angular temporário;
- multiline;
- família, tamanho, peso, alinhamento e cor;
- medição consistente com exportação;
- texto persistente renderizado pelo canvas fora do modo de edição.

### Conectores

- direto e ortogonal;
- anchors;
- conexão por ID de entidade;
- waypoints;
- label;
- reroute ao mover;
- preservação através de containers;
- arquitetura preparada para roteamento A* sem obrigá-lo no primeiro slice.

### Containers inteligentes

- `parentId` explícito;
- coordenadas locais;
- move com descendentes;
- collapse;
- título e ícone;
- layouts `free`, `horizontal`, `vertical` e `grid`;
- reparent por drag;
- proteção contra ciclo.

### Asset Packs

- instalação por pasta e archive;
- modo link para desenvolvimento;
- manifest e catálogo;
- SVG, PNG e WebP;
- compilação segura de SVG;
- IDs namespaced;
- tags, aliases, categorias e semântica;
- licença e proveniência;
- estados official, community, local e unverified;
- busca offline;
- nenhum código executável.

### Persistência

- criar, abrir e salvar `.hanira`;
- save atômico;
- autosave e crash recovery;
- versionamento e migrations;
- snapshots dos assets usados;
- lista local de recentes;
- `HANIRA_HOME` opcional.

### Texto e IA

- protocolo JSON canônico de comandos;
- lotes transacionais;
- dry-run;
- precondições;
- diagnósticos estáveis;
- DSL estrutural;
- sem integração obrigatória com provedor.

### Exportação

- SVG;
- PNG;
- escala;
- fundo transparente ou sólido;
- documento, seleção ou container;
- PDF após o MVP.

## 7. Requisitos da aplicação Angular

- Angular 22 standalone;
- zoneless, sem reintroduzir Zone.js;
- Signals apenas para estado pequeno da superfície da aplicação;
- o documento completo não é uma árvore de Signals;
- `@defer` e lazy routes por feature relevante;
- nenhum componente Angular por entidade do canvas;
- nenhum update Angular por `pointermove` contínuo;
- Board Engine sem imports de `@angular/*`;
- comunicação por façade/adapters tipados;
- menus e overlays recebem contexto calculado pela engine.

## 8. Não objetivos

- conta;
- nuvem;
- analytics online;
- colaboração em tempo real;
- comentários;
- browser;
- mobile;
- marketplace;
- plugins executáveis;
- widgets HTML arbitrários dentro do documento;
- compatibilidade total com draw.io, tldraw ou Miro;
- chat de IA embutido;
- geração de infraestrutura executável.

## 9. Jornadas principais

### Arquitetura local

1. Criar quadro.
2. Criar container “Produção”.
3. Adicionar frontend, API, PostgreSQL e Redis.
4. Conectar.
5. Mover “Produção” sem quebrar descendentes ou relações.
6. Salvar um `.hanira`.
7. Exportar o container como SVG.

### Menu de contexto

1. Usuário abre o menu sobre uma entidade.
2. A engine executa hit-test em coordenadas de tela.
3. Angular abre o menu com contexto tipado.
4. Usuário escolhe uma ação.
5. A ação vira comando da engine.
6. O menu fecha sem participar do frame do canvas.

### Pack privado

1. Selecionar pasta ou ZIP.
2. Validar paths, limites, schema e mídias.
3. Compilar SVG.
4. Marcar como local/unverified.
5. Indexar.
6. Ao usar, salvar snapshot no documento.

### Edição por texto/IA

1. Receber DSL ou lote JSON.
2. Validar schema.
3. Resolver entidades e assets.
4. Executar dry-run.
5. Mostrar resumo.
6. Aplicar atomicamente.
7. Permitir um único undo.

## 10. Requisitos funcionais

- **FR-001:** toda edição persistente é comando.
- **FR-002:** IDs são estáveis; labels não identificam.
- **FR-003:** hierarquia possui no máximo um pai e nunca forma ciclo.
- **FR-004:** documento salvo renderiza sem packs instalados.
- **FR-005:** funções principais funcionam offline.
- **FR-006:** packs são entrada hostil.
- **FR-007:** crash não corrompe último save válido.
- **FR-008:** schemas antigos migram explicitamente.
- **FR-009:** assets e entidades possuem semântica pesquisável.
- **FR-010:** exportação deriva do modelo, não de screenshot da UI.
- **FR-011:** Angular não é dependência da Board Engine.
- **FR-012:** interação contínua não exige change detection da aplicação.
- **FR-013:** overlays ancorados usam coordenadas de tela fornecidas pela engine.

## 11. Metas de performance

Medir em máquina intermediária e revisar com benchmarks:

- abrir board vazio em menos de 1,5 s no Linux;
- idle abaixo de 180 MB no Linux;
- 60 FPS com 10.000 entidades simples totais e 1.000 visíveis;
- frame típico de interação abaixo de 16 ms;
- hit-test indexado;
- save de 10.000 entidades abaixo de 750 ms sem raster gigante;
- busca em 50.000 assets abaixo de 100 ms após aquecimento;
- nenhuma serialização completa durante `pointermove`;
- nenhum tick da aplicação exigido por frame do canvas.

## 12. Segurança

- capabilities Tauri mínimas;
- CSP estrita;
- sem conteúdo remoto por padrão;
- SVG por allowlist;
- limites de archive, mídia, documento e nesting;
- caminhos normalizados;
- IA sem acesso implícito ao filesystem.

## 13. Métricas de sucesso da primeira versão

- criar e exportar arquitetura totalmente offline;
- benchmark de 10.000 entidades dentro das metas;
- pelo menos três packs oficiais com licença aberta revisada;
- round-trip sem perda semântica;
- migrations e comandos determinísticos;
- nenhum path traversal, SVG executável ou filesystem arbitrário conhecido.

## 14. Riscos

| Risco | Mitigação |
|---|---|
| Engine cresce sem controle | Entidades e fases fechadas |
| Angular vaza para o hot path | Fronteira, façade, testes e ADR |
| Documento vira árvore de Signals | Estado canônico isolado na engine |
| Métrica de texto varia entre WebViews | Fontes empacotadas e testes |
| Licença de asset confusa | Packs oficiais revisados |
| SVG hostil | Compilador por allowlist |
| Layout destrói posição manual | Modos explícitos e preview |
| Diferenças de WebView | Matriz cross-platform |
| IA destrutiva | Dry-run, revision, preconditions e undo |
| Save de ZIP caro | Journal externo e compactação |
