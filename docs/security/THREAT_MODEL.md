# Threat Model

## Entradas não confiáveis

- `.hanira`;
- pasta/ZIP de Asset Pack;
- SVG;
- raster;
- lote de comandos;
- DSL;
- pack linkado;
- conteúdo importado.

## Ativos protegidos

- arquivos fora das áreas autorizadas;
- integridade dos documentos;
- disponibilidade da aplicação;
- boundary nativo;
- recursos de CPU, memória e disco;
- proveniência e licença;
- confiança no preview de IA.

## Ameaças

### Path traversal

Controles:

- rejeitar path absoluto, drive, UNC e `..`;
- normalizar separadores;
- impedir symlink escape;
- conferir path canônico dentro da raiz;
- extrair somente em staging.

### Zip bomb

- limite comprimido;
- limite lógico;
- número de arquivos;
- profundidade;
- ratio suspeito;
- sem archive aninhado;
- streaming e cancelamento.

### SVG hostil

- parser nativo;
- allowlist;
- sem `script`, eventos, `foreignObject`, CSS externo, URL, iframe, animation ou filter inicial;
- limites de elementos e path data;
- nunca injetar SVG cru no DOM.

### Recursos externos

- CSP;
- sem remote content;
- cache compilado sem URL;
- asset protocol escopado;
- sem `file://` arbitrário.

### IPC Tauri

- capabilities mínimas;
- sem shell;
- sem read-file genérico;
- argumentos estruturados;
- validation nativa;
- gateway tipado;
- erros sem vazar path sensível.

### Corrupção

- validar antes de save;
- temp + replace;
- journal;
- hash;
- migration sem sobrescrever original;
- batch transacional.

### Exaustão

- limites de entidade, nesting, texto e imagem;
- números finitos;
- culling;
- spatial index;
- export/import abortável.

### IA destrutiva

- sem JSON raw;
- dry-run;
- baseRevision;
- preconditions;
- approval;
- limites de delete;
- undo.

### Link mode

- conteúdo pode mudar após validação;
- reabrir e revalidar;
- hash do conteúdo;
- snapshot compilado;
- nunca confiar em validação antiga.

## Fixtures obrigatórias

- zip slip;
- path absoluto;
- drive e UNC;
- symlink escape;
- nomes normalizados duplicados;
- bomb;
- SVG script/event/external/foreignObject;
- SVG recursivo e path gigante;
- raster com dimensão absurda;
- polyglot;
- hierarchy cycle;
- NaN/Infinity;
- command desconhecido;
- revision stale;
- falha parcial de batch.

## Fuzzing

- parser do documento;
- archive;
- SVG;
- DSL;
- command decoder;
- migrations.
