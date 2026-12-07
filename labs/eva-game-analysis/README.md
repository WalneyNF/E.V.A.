# WMK E.V.A. Game Analysis & Rating Studio

Laboratório local para importar PGNs, revisar partidas e analisar posições com Stockfish. Esta versão acrescenta uma calculadora Elo convencional e um livro de rating operacional por geração/origem.

## Requisitos e instalação

- Windows 10/11.
- Node.js 18 ou superior (sem dependências npm externas).
- Stockfish UCI para Windows. Caminho padrão: D:\engines\stockfish19\stockfish.exe.
- Conexão com a internet na versão atual para carregar chess.js e JSZip via CDN.

1. Extraia a pasta labs/eva-game-analysis.
2. Execute INICIAR.bat.
3. O primeiro início cria config.json a partir de config.example.json.
4. Se necessário, execute CONFIGURAR.bat e ajuste enginePath.
5. Acesse http://127.0.0.1:8787. Não abra o HTML diretamente por file://.
6. Importe PGNs ou ZIPs, selecione uma partida e use Analisar partida.

## Módulos

### Biblioteca PGN

- Importação de arquivos PGN e ZIPs com PGNs.
- Importação de todos os PGNs/ZIPs de uma pasta pelo seletor de diretório do navegador; arquivos duplicados são ignorados.
- Remoção individual de partidas pela ação ✕ na linha da biblioteca.
- Limpeza total da biblioteca com confirmação; também remove o histórico Stockfish associado, mas preserva as configurações do Rating Studio.
- Filtros por origem e geração.
- Tabuleiro, navegação de lances e metadados.
- Os dados ficam no armazenamento local do navegador.

### Análise Stockfish

- Comunicação local por UCI, sem Python e sem pacotes npm adicionais.
- Profundidade selecionável (12, 16, 20 ou 24 na interface).
- Avaliação, melhor lance retornado, ACPL experimental, imprecisões, erros e blunders.
- Histórico de análises separado por geração e origem.

O ACPL desta versão é uma aproximação pela diferença entre avaliações antes/depois do lance, não um relatório oficial do Stockfish. Os limiares de 50/100/300 centipawns são convenções experimentais. Resultados dependem da versão, profundidade e configuração do motor.

### Análise em lote e relatório para o ChatGPT

O painel **Análise em lote · geração completa** permite escolher geração, origem e profundidade, e executar o Stockfish sequencialmente em todas as partidas importadas daquele grupo. O sistema evita repetir partidas já analisadas na mesma profundidade, salvo quando a opção de reanálise é marcada. A análise é sequencial porque o servidor mantém um processo UCI local; não inicia dezenas de motores em paralelo.

Cada jogo pode levar de segundos a vários minutos, dependendo do número de posições, profundidade, hardware e versão do Stockfish. Comece com profundidade 12 para validar um lote pequeno e depois use 16. Profundidades 20/24 podem demorar bastante. Não feche a página durante o lote.

- **Copiar análise desta partida:** copia os dados gerais e a tabela lance a lance da partida aberta.
- **Copiar relatório para ChatGPT:** copia resumo do grupo, partidas importadas/analisadas, resultados, ACPL, erros, blunders e identificação das partidas.
- O relatório é texto simples para colar diretamente na conversa. Ele não substitui os PGNs; envie também os PGNs relevantes quando quiser uma auditoria detalhada de lances.

### Quantas partidas analisar?

- 10–20 partidas: validar funcionamento e detectar problemas óbvios; amostra insuficiente para avaliar força.
- 30–50 partidas: tendência preliminar, ainda sujeita a grande variação por adversários, aberturas e cores.
- 100 ou mais: base mais útil para comparar gerações, desde que os adversários e condições sejam comparáveis.
- Não existe número mágico: 100 partidas contra adversários desconhecidos ou com ratings de escalas misturadas continuam sem produzir Elo confiável.

Para comparar gerações, use o mesmo pool de adversários, ritmo de jogo, cores equilibradas e configurações. Separe partidas humanas de partidas contra engines.

### Calculadora Elo por partida

A calculadora aplica a fórmula Elo:

E = 1 / (1 + 10 ^ ((R_oponente - R_atual) / 400))

R_novo = R_atual + K × (S_real - E)

- R_atual: rating antes da partida.
- R_oponente: rating do adversário.
- K: fator de desenvolvimento/volatilidade configurável.
- S_real: 1 para vitória, 0,5 para empate e 0 para derrota.
- E: score esperado.

O K não é automaticamente definido como regra FIDE. É um parâmetro explícito para simulações. A calculadora não transforma ratings de plataformas diferentes em uma mesma escala.

### Calcular Elo com as partidas importadas

No Rating Studio, selecione a geração e a origem, informe o rating inicial (seed) e o fator K, confirme que os ratings dos adversários nos PGNs pertencem à mesma escala e clique em **Calcular ELO com as partidas**. O sistema percorre as partidas válidas em ordem cronológica e atualiza o rating após cada resultado. Partidas sem rating adversário confiável, sem lado identificado ou sem resultado reconhecido são ignoradas.

O botão permite recalcular a qualquer momento após importar ou remover partidas. A interface mostra a quantidade efetivamente usada e alerta quando a amostra é pequena. Sem ratings de adversários conhecidos e comparáveis, não é matematicamente possível inferir um Elo absoluto apenas a partir de vitórias, empates e derrotas; nesse caso, use score e métricas técnicas, não invente um rating.

### Rating operacional por geração

O módulo mantém o cálculo separado por geração + origem (por exemplo, G009/Arena Chess e G009/FlyOrDie). O usuário define:

- Rating inicial (seed) da geração naquele grupo.
- Fator K.
- Se os ratings de adversários extraídos das tags WhiteElo/BlackElo dos PGNs foram conferidos e podem ser usados.

Para cada partida válida, em ordem cronológica, calcula expectativa contra o rating do adversário e atualiza o rating da E.V.A. com a fórmula Elo. A tabela mostra rating anterior, score esperado, variação e rating posterior.

Atenção: o rating inicial é uma âncora escolhida pelo usuário, não uma descoberta automática da força da E.V.A. Se o seed for 1500, por exemplo, o histórico será uma trajetória operacional a partir de 1500. O resultado não é rating FIDE nem uma estimativa absoluta da força da geração. Ratings de FlyOrDie, Arena Chess, FIDE, Chess.com e Lichess não devem ser misturados sem calibração.

As tags Elo do PGN podem estar ausentes, desatualizadas, ser autodeclaradas ou pertencer a escalas distintas. Por segurança, as partidas com rating só entram no cálculo depois que a caixa de confirmação da origem for marcada. O laboratório não valida a autenticidade desses valores.

## Como conduzir uma avaliação de geração

1. Crie grupos independentes por ambiente: FlyOrDie, Arena Chess e pool de engines.
2. Defina um rating inicial documentado para cada grupo; não altere o seed no meio da série.
3. Use adversários de rating conhecido e da mesma escala.
4. Mantenha controle de tempo, cor, versão da E.V.A. e configurações do Stockfish consistentes.
5. Colete uma amostra razoável. 30–50 partidas servem apenas para tendências preliminares; 100 ou mais tendem a dar uma visão mais estável, sem eliminar viés do pool.
6. Compare também ACPL, erros/blunders por lance, score, taxa de melhor lance, desempenho por cor e qualidade de conversão.
7. Exporte o backup JSON regularmente. Os dados ficam no navegador e não são sincronizados entre computadores.

## Limitações conhecidas

- O parser PGN é inicial e pode não cobrir todas as extensões, variantes ou posições iniciais personalizadas.
- A identificação de jogador, lado, geração e origem depende dos nomes e tags do PGN/configuração; confira os metadados.
- A importação atual usa a posição inicial padrão; PGNs com FEN inicial customizada podem não ser analisados corretamente.
- ACPL e classificação são métricas experimentais; mate e limites de avaliação exigem tratamento especializado.
- O rating operacional depende integralmente do seed, K, origem e qualidade dos ratings adversários. Não exibe intervalo de confiança nem certifica a força absoluta.
- O backup JSON exporta partidas, histórico de análise e configurações do módulo. Não envie o arquivo se contiver partidas ou dados que queira manter privados.
- O backend escuta somente em 127.0.0.1. PGNs são analisados localmente. A interface carrega chess.js e JSZip de CDN.

## Configuração Stockfish

Exemplo de config.json:

{
  "enginePath": "D:\\engines\\stockfish19\\stockfish.exe",
  "depth": 16,
  "threads": 1,
  "hash": 256
}

Comece com profundidade 12 ou 16 para validar o fluxo antes de aumentar o custo de análise.

WMK · Walney Moreira Klein · E.V.A.
