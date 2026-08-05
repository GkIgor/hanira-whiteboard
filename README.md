# Hanira

Hanira é um quadro desktop local-first para diagramas técnicos, arquitetura de sistemas e edição assistida por agentes.

O nome combina as iniciais dos sobrenomes de **Peter Hart**, **Nils Nilsson** e **Bertram Raphael**, autores do trabalho de 1968 que apresentou o algoritmo A*:

```text
HA  Hart
NI  Nilsson
RA  Raphael
```

A referência combina com o produto: Hanira organiza estruturas e encontra caminhos claros entre elementos, inclusive no roteamento inteligente de conectores.

## Proposta

O produto fica entre a liberdade do Excalidraw e a precisão de ferramentas como Miro e draw.io:

- rápido e totalmente offline;
- visual profissional;
- containers hierárquicos inteligentes;
- conectores semânticos e roteamento automático;
- Asset Packs declarativos e locais;
- representação textual otimizada para humanos e agentes;
- protocolo determinístico para IA;
- documento portátil que não depende das bibliotecas instaladas.

## Stack decidida

- Tauri 2;
- Rust no núcleo nativo;
- Angular 22 standalone para a superfície da aplicação;
- Angular zoneless, Signals e carregamento por feature com `@defer`/lazy routes;
- Angular CLI com o build system oficial baseado em esbuild e dev server Vite encapsulado;
- Board Engine TypeScript independente de Angular;
- Canvas 2D com cena retida no primeiro renderer;
- DOM para shell, modais, dialogs, popovers, menus de contexto, painéis e edição ativa de texto;
- arquivo `.hanira` como archive ZIP versionado;
- JSON Schema para contratos;
- Asset Packs sem código executável.

## Fronteira principal

> Angular controla a superfície da aplicação. A Board Engine controla a superfície do documento e o frame.

Angular não cria um componente por shape. Pan, zoom, hover, drag, resize, seleção, guides, conectores e renderização pertencem à engine e ao canvas.

## Documentação

- `DESIGN.md`
- `docs/PRD.md`
- `docs/ARCHITECTURE.md`
- `docs/NAME_AND_IDENTITY.md`
- `docs/ROADMAP.md`
- `docs/design/`
- `docs/adr/`
- `docs/rfcs/`
- `docs/security/THREAT_MODEL.md`
- `schemas/`
- `examples/`
- `AGENTS.md`

## Não objetivos iniciais

- colaboração em tempo real;
- nuvem, conta ou sincronização;
- marketplace;
- plugins executáveis;
- versão web ou mobile;
- integração obrigatória com um fornecedor de IA;
- compatibilidade perfeita com formatos externos.
