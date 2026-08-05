# RFC-0003 — Smart Containers

- **Status:** Draft

## Semântica

Container:

- possui filhos;
- cria sistema de coordenadas local;
- ordena filhos;
- pode aplicar layout;
- pode colapsar;
- pode ser exportado;
- pode estar dentro de outro container.

Sem ciclos.

## Transform

```text
world(entity) = world(parent) × local(entity)
```

Reparent em layout `free` recalcula transform local para preservar posição mundial.

## Layouts

- `free`
- `horizontal`
- `vertical`
- `grid`

Layout é função pura:

```text
layout(document, containerId, measurementContext) -> proposal
```

Proposal vira comando ou patch transacional. Ordem usa `childIds`.

## Resize

- free: muda frame, filhos não escalam;
- managed: pode relayout;
- scale de subtree é operação explícita.

## Auto-size

Pode usar largura/altura por conteúdo. Resolve bottom-up, respeita mínimos e rejeita dependência cíclica.

## Drag/reparent

1. localizar container elegível;
2. rejeitar self/descendant;
3. mostrar preview;
4. não alterar canônico;
5. `pointerup` comita `entity.reparent`;
6. preservar world em free;
7. usar insertion index em layout gerenciado.

## Collapse

- descendentes continuam no documento;
- não renderizam/hit-testam normalmente;
- connectors podem renderizar em proxy do container;
- endpoint semântico continua sendo o descendente.

## Delete

Política explícita:

- `delete-subtree`
- `ungroup-preserve-world`

Delete padrão usa subtree, com undo.

## Commands

- `container.create`
- `entity.reparent`
- `container.set-layout`
- `container.set-collapsed`
- `container.resize`
- `container.auto-size`
- `container.delete-subtree`
- `container.ungroup`

## Property tests

- nunca cria ciclo;
- reparent preserva world;
- inversa restaura hierarquia;
- layout é determinístico;
- collapse não perde endpoint;
- nested transforms compõem;
- ungroup preserva posição mundial.
