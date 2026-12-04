# Chess Lab — configuração e diagnóstico (9.8.0)

Guia revisado a partir dos manuais enviados pelo autor. Os fontes e a execução da release ainda não foram verificados. Autor: Walney Moreira Klein.

## 1. Servidor web local

No PowerShell, ajuste a pasta:

```powershell
Set-Location 'D:\Ferramentas\E.V.A\Studio'
py -3 --version
Get-ChildItem .\chess_lab
cmd /c INSTALAR-XADREZ.bat
py -3 -m unittest -v chess_lab.test_lab
cmd /c INICIAR-XADREZ.bat
```

Abra http://127.0.0.1:8788/. Em outro terminal: `Test-NetConnection 127.0.0.1 -Port 8788`. A porta aberta não prova que todas as funções trabalham. Confirme a presença dos BATs e do módulo de testes; não execute se estiverem ausentes. Para treino neural consulte INSTALAR-APRENDIZADO.bat. Use ambiente local e preserve o SQLite.

## 2. Stockfish no Chess Lab e no Arena Chess GUI

Baixe uma versão compatível com seu processador em https://stockfishchess.org/download/. Na aba Motores UCI do Chess Lab, cadastre nome, caminho absoluto do EXE, protocolo UCI e argumentos vazios. No Arena Chess GUI (programa externo), instale o executável como nova engine UCI. Ajuste opções oferecidas pelo motor: Threads=1, Hash=64 MB inicialmente; Skill Level se disponível. Não use --threads/--hash/--skill como argumentos do Stockfish padrão.

Teste o EXE no PowerShell, interativamente:
```powershell
& 'D:\arena35\Engines\stockfish\stockfish.exe'
```
Digite uma linha por vez e aguarde a resposta:
```text
uci
isready
position startpos
go movetime 500
quit
```
Aguarde uciok, readyok e bestmove antes de prosseguir para quit.

## 3. EVA como engine UCI externa

O servidor HTTP server.py não deve ser cadastrado como engine UCI sem comprovação de que oferece um modo UCI via stdin/stdout. Os manuais citam eva_uci.py. Localize-o com `Get-ChildItem -Recurse -Filter eva_uci.py`. Confira argumentos no código e teste o inicializador real com o mesmo diálogo UCI. Só cadastre no Arena após o handshake. Se o GUI não aceitar scripts BAT, use um executável launcher que preserve stdin/stdout. Logs devem ir para stderr; stdout deve transportar o protocolo.

## 4. Testes e treinamento

Crie uma personalidade, importe PGNs autorizados com o jogador-alvo correto, revise e aprove as partidas, construa o livro de aberturas, treine e salve checkpoint conforme as opções presentes na interface. Separe partidas de avaliação das de treino. Comece com cinco partidas curtas, alternando cores, com tempo fixo por lance (500 ms se suportado). Registre PGN, resultados, latência e erros. Cinco partidas são um smoke test, não uma estimativa confiável de Elo. UCI conecta engines; jogar não implica automaticamente atualizar pesos. Confirme salvamento e treinamento explícito.

## 5. Diagnóstico

- Porta 8788 indisponível: examine console do servidor e dependências.
- Sem uciok: caminho incorreto, launcher errado, motor incompatível ou timeout.
- Sem bestmove: revise posição, prazo e protocolo.
- Lento: reduza threads, hash, profundidade e tempo por lance; teste sem rede neural.
- Banco: faça backup antes de alterações, não publique dados pessoais.
