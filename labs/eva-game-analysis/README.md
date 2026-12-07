# WMK EVA Game Analysis

Laboratório local para estudar partidas da E.V.A. por geração, usando Stockfish via UCI. A G009 é a linha de base inicial.

## Requisitos

- Windows 10/11.
- Node.js 18 ou superior (sem dependências npm externas).
- Stockfish para Windows (executável UCI). O caminho padrão configurado é `D:\engines\stockfish19\stockfish.exe`.

## Iniciar

1. Extraia a pasta `labs/eva-game-analysis`.
2. Execute `INICIAR.bat`.
3. Na primeira execução, o BAT cria `config.json` a partir de `config.example.json`.
4. Se necessário, execute `CONFIGURAR.bat` e ajuste `enginePath` para o caminho real do seu `stockfish.exe`.
5. Abra `http://127.0.0.1:8787` no navegador. Não abra o HTML diretamente por `file://`.
6. Importe PGNs ou ZIPs de PGNs, selecione uma partida e clique em **Analisar partida**.

## O que esta etapa já implementa

- Servidor HTTP local limitado a `127.0.0.1`.
- Comunicação com Stockfish por UCI, sem Python e sem pacotes npm adicionais.
- Análise das posições da partida em um único processo Stockfish, com profundidade selecionável.
- Avaliação, melhor lance encontrado, ACPL estimado dos lances da E.V.A., imprecisões, erros e blunders.
- Histórico local das partidas analisadas, agrupado por geração e plataforma.
- Separação de FlyOrDie e Arena Chess.
- Limpeza do histórico de análises sem apagar os PGNs importados.

## Métricas e interpretação

- **ACPL:** média da perda em centipawns nos lances da E.V.A., calculada pela diferença entre a avaliação da posição antes e depois do lance, com as avaliações convertidas para o ponto de vista das Brancas.
- **Imprecisão:** perda de pelo menos 50 cp.
- **Erro:** perda de pelo menos 100 cp.
- **Blunder:** perda de pelo menos 300 cp.
- **Melhor lance encontrado:** percentual de lances da E.V.A. que coincidem com o melhor lance retornado pelo Stockfish na profundidade configurada.

Esses limites são critérios experimentais deste laboratório, não uma classificação oficial universal. A avaliação depende da versão do Stockfish, profundidade, hardware e posição. Posições com mate podem não produzir perda em centipawns e ficam fora do ACPL.

## Elo experimental e avaliação da geração

O painel calcula um Elo estimado separadamente por geração e origem. Para cada partida, usa o rating do adversário que veio nas tags `WhiteElo`/`BlackElo` do PGN, desde que o lado da E.V.A. tenha sido identificado. A fórmula atual usa a média dos ratings dos adversários e o score agregado com suavização: `p = (pontos + 0,5) / (partidas_com_rating + 1)` e `Elo = rating_médio_adversários + 400 × log10(p / (1-p))`. Isso evita valores infinitos em séries curtas, mas não substitui um modelo de rating com adversários calibrados, intervalos de confiança e partidas suficientes. O número informado no PGN pode ser configurado/manualmente atribuído; confirme sua origem antes de tratá-lo como rating real.

Para avaliar uma geração, não olhe apenas o Elo: acompanhe ACPL, erros/blunders por lance, score, taxa de melhor lance, desempenho por cor, abertura e ritmo. Compare gerações com o mesmo Stockfish 19, profundidade, Hash, Threads, controle de tempo e conjunto de adversários. Como referência operacional, procure pelo menos 30–50 partidas por geração para tendências preliminares e 100 ou mais para análises mais estáveis. Não misture partidas FlyOrDie e Arena Chess.

## Elo experimental e avaliação da geração

O painel calcula um Elo estimado separadamente por geração e origem. Para cada partida, usa o rating do adversário que veio nas tags `WhiteElo`/`BlackElo` do PGN, desde que o lado da E.V.A. tenha sido identificado. A fórmula atual usa a média dos ratings dos adversários e o score agregado com suavização: `p = (pontos + 0,5) / (partidas_com_rating + 1)` e `Elo = rating_médio_adversários + 400 × log10(p / (1-p))`. Isso evita valores infinitos em séries curtas, mas não substitui um modelo de rating com adversários calibrados, intervalos de confiança e partidas suficientes. O número informado no PGN pode ser configurado/manualmente atribuído; confirme sua origem antes de tratá-lo como rating real.

Para avaliar uma geração, não olhe apenas o Elo: acompanhe ACPL, erros/blunders por lance, score, taxa de melhor lance, desempenho por cor, abertura e ritmo. Compare gerações com o mesmo Stockfish 19, profundidade, Hash, Threads, controle de tempo e conjunto de adversários. Como referência operacional, procure pelo menos 30–50 partidas por geração para tendências preliminares e 100 ou mais para análises mais estáveis. Não misture partidas FlyOrDie e Arena Chess.

## Como usar para comparar gerações

1. Configure a geração padrão como `G009` antes de importar partidas dessa geração.
2. Confirme se o nome da E.V.A. e a cor jogada foram reconhecidos corretamente.
3. Analise cada partida; apenas partidas analisadas entram no painel de desempenho das gerações.
4. Mantenha FlyOrDie e Arena em grupos separados.
5. Quando testar G010, altere a geração padrão para `G010` antes de importar as partidas novas.
6. Compare ACPL, erros, blunders e score com amostras de tamanho razoável.

**Importante:** partidas antigas importadas sem tag de geração podem receber a geração padrão atual. Confira a geração atribuída antes de analisar. Para comparação científica, use a mesma versão/profundidade do Stockfish e condições semelhantes de tempo, adversários e cores.

## Limitações conhecidas desta etapa

- A identificação de jogadores, origem e geração depende das tags e nomes presentes no PGN e das configurações do laboratório. Revise os metadados antes de confiar nas estatísticas.
- O parser PGN inicial não cobre todas as extensões de PGN, variantes, posições iniciais personalizadas ou todos os formatos de exportação. Se um lance não puder ser reproduzido legalmente a partir da posição inicial, a análise será interrompida.
- O cálculo ACPL usa avaliações fixas de profundidade por posição; não é idêntico a uma análise profissional com MultiPV, tempos adaptativos e tratamento especializado de transições de mate.
- O percentual de coincidência com o melhor lance não deve ser interpretado isoladamente como precisão de jogo.
- **Elo estimado por geração:** usa somente partidas analisadas com rating do adversário presente no PGN. Calcula a média dos ratings adversários e aplica a transformação Elo ao score observado, com correção de continuidade (+0,5 ponto e +1 partida) para evitar infinito em amostras só de vitórias/derrotas. É um indicador exploratório suavizado, não um rating oficial nem uma estimativa com intervalo de confiança. Com poucas partidas, a incerteza é muito alta.
- Os dados e o histórico ficam no armazenamento local do navegador. Exporte e preserve os PGNs originais.
- Não há inferência confiável de uso de engine por adversários. Jogar lances fortes não prova assistência externa.

## Configuração

Exemplo de `config.json`:

```json
{
  "enginePath": "D:\\engines\\stockfish19\\stockfish.exe",
  "depth": 16,
  "threads": 1,
  "hash": 256
}
```

A profundidade padrão pode ser ajustada entre 8 e 30; Threads entre 1 e 16; Hash entre 16 e 2048 MB. Comece com profundidade 12 ou 16 para validar o fluxo antes de usar profundidades maiores.

## Segurança

O servidor escuta somente em `127.0.0.1`, não na rede local. PGNs não são enviados a serviços externos pelo backend. O navegador ainda carrega as bibliotecas chess.js e JSZip por CDN na versão atual, portanto a importação/visualização inicial exige conexão para essas bibliotecas.

WMK · Walney Moreira Klein · E.V.A.
