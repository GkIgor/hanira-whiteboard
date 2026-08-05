# ADR-0004: Arquivo local-first `.hanira`

- **Status:** Accepted
- **Date:** 2026-08-04

## Contexto

O documento precisa incluir JSON, assets e notices em um único arquivo portátil. Reescrever o archive a cada frame seria caro e perigoso.

## Decisão

Usar archive ZIP-compatible com extensão `.hanira`. O save explícito compacta para arquivo temporário e substitui o destino. Crash recovery usa base + `journal.ndjson` fora do arquivo do usuário.

## Consequências

Portabilidade e recuperação ficam boas, mas diff Git do archive é ruim e save requer compactação. Uma projeção textual `.hanira.txt` será oferecida.

## Alternativas

JSON único com data URL foi rejeitado. Diretório de projeto é inconveniente. SQLite é opaco demais para o formato principal.
