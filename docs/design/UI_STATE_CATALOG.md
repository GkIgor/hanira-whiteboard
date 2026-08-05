# Catálogo de estados de UI

## 1. Estados de componente

| Estado | Significado | Tratamento mínimo |
|---|---|---|
| default | disponível, sem interação | surface/text padrão |
| hover | alvo sob ponteiro | mudança discreta de surface/border |
| active/pressed | ação sendo pressionada | surface mais forte, duração curta |
| selected | opção/ferramenta escolhida | Cyan + semântica persistente |
| focus-visible | foco por teclado | ring/outline Cyan claramente visível |
| disabled | indisponível pelo contexto | contraste reduzido + sem interação |
| read-only | valor legível, não editável | visual diferente de disabled |
| loading | ação em execução | busy/progress sem layout shift |
| error | entrada ou operação inválida | Error + mensagem/ícone |
| warning | risco ou atenção | Amber + texto explicativo |
| success | conclusão relevante | Success + texto quando necessário |
| mixed | seleção múltipla divergente | placeholder/indicador explícito |
| dirty | valor/documento não salvo | label ou ícone acessível |

`active` não é sinônimo de `selected`. Um botão pode estar pressed por 80ms; uma ferramenta permanece selected.

## 2. Estados do board

### Empty board

- canvas disponível imediatamente;
- ajuda mínima no centro ou canto, sem bloquear interação;
- CTA para abrir Asset Picker e command palette;
- não transformar empty state em tela de marketing.

### Loading document

- shell disponível;
- canvas mostra estado neutro;
- progresso aparece somente se perceptível;
- documento anterior não é substituído visualmente antes da validação necessária.

### Ready

- canvas interativo;
- status bar mostra save/snap/zoom;
- inspector reflete seleção.

### Dirty

- indicador próximo ao nome do arquivo;
- status acessível “alterações não salvas”;
- autosave/recovery não elimina a semântica de dirty sem confirmação real de persistência.

### Saving

- status discreto;
- não bloquear canvas para save normal;
- erro de save mantém dirty e fornece ação de retry/save as.

### Read-only

- banner ou status persistente;
- ferramentas de mutação disabled;
- seleção e navegação continuam disponíveis;
- motivo e caminho de resolução são legíveis.

### Recovery available

- decisão explícita antes de sobrescrever arquivo;
- mostrar timestamp e origem;
- preservar ambos enquanto usuário decide.

### Error/corrupt

- não abrir parcialmente como se estivesse normal;
- mensagem acionável;
- opção de detalhes técnicos e tentativa segura de recuperação/export.

## 3. Estados de seleção

- none;
- single;
- multiple;
- locked;
- mixed properties;
- partially offscreen;
- inside collapsed container;
- invalid target.

O inspector deve possuir representação explícita para cada estado relevante, sem acessar o documento por heurística própria.

## 4. Estados de Asset Pack

| Estado | Significado |
|---|---|
| bundled | distribuído oficialmente |
| installed | copiado no data dir |
| linked | desenvolvimento/local path autorizado |
| unverified | origem/licença não revisada |
| invalid | schema ou asset rejeitado |
| update available | versão compatível encontrada localmente/futuramente |
| missing source | snapshot abre, pack original não está presente |

Trust state deve aparecer sem acusar automaticamente o usuário de violação. O produto informa proveniência e risco técnico.

## 5. Estados de comando/IA

- draft;
- validating;
- dry-run valid;
- dry-run with warnings;
- rejected;
- ready to apply;
- applying;
- applied;
- partially impossible, sem aplicação parcial;
- undone.

O usuário deve conseguir ver diferença entre proposta e documento aplicado.

## 6. Regras de comunicação

- erro: cor + ícone/texto;
- loading: não usar apenas opacidade;
- seleção: não usar apenas fill;
- warning: explicar consequência;
- disabled: manter label legível e fornecer motivo quando não óbvio;
- toast não substitui estado persistente importante.
