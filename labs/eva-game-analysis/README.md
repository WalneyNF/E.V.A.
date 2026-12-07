# WMK EVA Game Analysis

Laboratório inicial para importar PGNs do FlyOrDie e Arena Chess, organizar partidas por geração e calcular estatísticas de resultados/performance.

## Como testar

1. Abra `index.html` no Chrome ou Edge. Para ZIP e tabuleiro, é necessária conexão para carregar JSZip e chess.js via CDN.
2. Exporte partidas em PGN no FlyOrDie/Arena Chess.
3. Arraste arquivos .pgn ou .zip para a área de importação.
4. Confira jogadores, geração, origem e resultado na biblioteca.
5. Selecione uma partida para navegar pelos lances.
6. Informe o rating conhecido dos adversários para estimar performance.

## Limitações desta primeira entrega

- Dados persistidos no localStorage do navegador; exporte/guarde os PGNs originais.
- O reconhecimento de geração usa tags PGN `[Generation "..."]` ou `[EVAGeneration "..."]`; se ausentes, aplica a geração padrão configurada.
- O reconhecimento do lado da EVA usa o nome configurado (padrão E.V.A.).
- A performance agregada usa o rating médio informado e os resultados das partidas classificadas. Para um rating estatístico confiável, use ratings individuais e adversários de uma escala comum.
- A análise Stockfish lance a lance e indicadores ACPL/blunders ainda não estão ligados nesta versão inicial. Não apresenta números fictícios: a interface informa quando essa etapa ainda não está disponível.
- Indicadores de possível assistência externa não são implementados como acusação. Correspondência com melhores lances não prova uso de engine.

## Próximas etapas

1. Serviço Node local para executar Stockfish UCI com limite de profundidade/tempo.
2. Avaliação de todas as posições, ACPL, perda de avaliação, blunders e variantes.
3. Rating Elo com resultados individuais, rating por adversário, intervalo de confiança e separação FlyOrDie/engine.
4. Relatórios HTML/CSV e exportação da biblioteca.

## Segurança e privacidade

A versão atual não envia PGNs para servidor: os dados permanecem no armazenamento local do navegador. Não carregue partidas privadas em computadores compartilhados.

WMK · Walney Moreira Klein · E.V.A.