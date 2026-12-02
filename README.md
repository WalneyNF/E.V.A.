![E.V.A. — identidade vetorial](assets/eva-logo.svg)

# E.V.A. — Evolutionary Virtual Assistant

**Assistente Virtual Evolutiva | Cognitive Intelligence Studio 2.0.2**

**Autor:** Walney Moreira Klein — walneyk@hotmail.com  
**Licença do código original:** MIT.

> Estado da publicação: a distribuição local 2.0.2 foi construída e testada. O envio integral dos seus 59 arquivos ao GitHub ainda está pendente. Este README não implica que os fontes da versão atual já estejam disponíveis neste repositório.

## Recursos da distribuição 2.0.2

- Classificador Softmax de intenções, treinamento e provas independentes.
- Escola de código N-gram, síntese de expressões, tokenização e AST Python.
- Python & Data Science Academy com 1.000 exercícios didáticos, NumPy, Pandas, SciPy, SymPy, Matplotlib, scikit-learn e OpenPyXL.
- Laboratório Blender: geração de scripts bpy para primitivas; servidor MCP de planejamento opcional, conexão real não validada.
- Motor cognitivo com recuperação lexical SQLite FTS5 e origem do conhecimento.
- Code Studio com editor básico, Monaco local opcional, autocomplete inicial e validação Python.
- Knowledge Factory PRO: JSON, JSONL, CSV, arquivos de código, documentação, cinco configurações Hugging Face e catálogo de 31 referências GitHub.
- Linguagens de armazenamento e recuperação: Python, JavaScript, TypeScript, GDScript, PHP, Visual FoxPro, SQL e HTML.
- Feedback de importação junto ao botão, contagem de novos, existentes, duplicados no lote e inválidos.

## Instalação da distribuição local

Extraia o pacote 2.0.2 em uma pasta de trabalho. Preserve dados.json, biblioteca.sqlite3, codigo-modelo.json e descobertas.jsonl ao atualizar.

```powershell
python -m pip install -r requirements-academy.txt
python app.py
```

Abra http://127.0.0.1:8765. O servidor destina-se ao uso local; não exponha à internet.

Para downloads Hugging Face, instale opcionalmente `python -m pip install datasets`. Para Monaco, instale Node.js/npm e execute `powershell -ExecutionPolicy Bypass -File .\instalar-monaco.ps1`. O editor básico funciona sem Monaco.

## Primeiro teste: ensinar e recuperar Visual FoxPro

No menu 15, clique em **Carregar exemplo pronto**, confirme autorização, valide e salve na memória. No menu 01, selecione o motor cognitivo e pergunte: "Como localizar um cliente no FoxPro?".

A versão local recuperou o exemplo:

```foxpro
LOCATE FOR codigo = 123
IF FOUND()
    ? nome
ENDIF
```

O teste com uma paráfrase apresentou cobertura e score de 0,5. É recuperação textual, não geração autônoma de código nem prova de correção funcional.

## Testes e limitações

```powershell
python -m unittest discover -v
node test_knowledge_ui.cjs
```

A distribuição local passou em 57 testes Python e 6 cenários JavaScript com DOM simulado. O autor confirmou o feedback SQLite (5 registros existentes) e recuperação no chat. Os 1.000 exercícios curriculares avaliam um catálogo de operações conhecidas; não demonstram domínio geral da programação. O navegador Windows completo, os downloads remotos e a conexão real Blender/MCP não foram validados integralmente. Não há Transformer próprio nem execução automática de código externo.

Não publique dados pessoais, modelos treinados, tokens, certificados, bancos SQLite ou relatórios privados. Revise as licenças dos datasets e repositórios externos.

## Histórico e documentação anterior

**Assistente Virtual Evolutiva | Training Studio 0.6.0**

Projeto educacional de inteligência artificial local, criado para estudar e implementar algoritmos de aprendizado de máquina em Python, HTML, CSS e JavaScript.

**Autor:** Walney Moreira Klein — walneyk@hotmail.com  
**Licença do código original:** MIT.

## Estado do projeto

A versão 0.6.0 utiliza um classificador linear Softmax com vetores de palavras e descida do gradiente. Ainda não é uma LLM generativa.

### Recursos da versão 0.6.0

- Chat experimental com inspeção de tokens e probabilidades.
- Cadastro de intenções com pesquisa, paginação e modais.
- Importação, mesclagem e exportação de datasets JSON.
- Treinamento local e gráfico de perda.
- Inspeção e exportação de pesos e vieses.
- Catálogo editável de fontes públicas de datasets.
- Conversor CLINC150 em português.
- Provas automatizadas, detecção de sobreposição com treino, matriz de confusão e relatório JSON.
- Academia com documentação HTML em português.

## Instalação (quando os arquivos-fonte estiverem publicados)

```powershell
python app.py
```

Acesse http://127.0.0.1:8765. O servidor é destinado ao uso local, não exponha à internet.

Em **Ensinar intenções**, importe o dataset demonstrativo em modo Mesclar. Em **Treinamento**, comece com 10 épocas e taxa 0,15. Cada treino reinicia os pesos. Em **Provas e avaliação**, utilize questões independentes.

Para baixar e converter o CLINC:

```powershell
python -m pip install datasets
python converter_clinc.py --classes 60 --examples 25
```

Importe somente `clinc-treino.json` para treinar. Use `clinc-prova.json` exclusivamente para avaliação, verificando sobreposição com importações anteriores. O CLINC contém rótulos de intenção, não respostas factuais.

Testes automatizados: `python -m unittest -v`.

## Histórico experimental

| Etapa | Parâmetros treináveis |
|---|---:|
| Primeiro classificador | 63 |
| Ampliação inicial | 96 |
| Biblioteca PT-BR | 9.306 |
| Comparação de linguagens | 9.849 |
| CLINC 60 | 222.504 |
| CLINC 80 | 313.257 |

No experimento local do autor, o modelo de 313.257 parâmetros apresentou 99,8% de acurácia de treino. Na primeira prova, com limiar 0,65, a nota foi 24,16% (347 acertos em 1.436 questões avaliadas). Com limiar 0,50, foi 27,16%. Esses resultados não demonstram capacidade generativa e devem ser reproduzidos em avaliações independentes.

## Fontes públicas

- [CLINC150 PT](https://huggingface.co/datasets/tech4humans/clinc_oos_pt)
- [Dolly PT](https://huggingface.co/datasets/Gustrd/dolly-15k-libretranslate-pt)
- [SQuAD PT](https://huggingface.co/datasets/nunorc/squad_v1_pt)
- [Wikidata](https://www.wikidata.org/wiki/Wikidata:Database_download/pt-br)

Dados externos conservam suas licenças e atribuições. Não publique arquivos de memória, tokens, relatórios pessoais ou modelos que contenham dados privados.

## Próximos estudos

TF-IDF, n-grams, validação independente, calibração, NumPy, redes multicamadas, RAG e modelos generativos experimentais.

**Nota de publicação:** este README inicial documenta a versão local; os arquivos-fonte e a arte da capa ainda precisam ser enviados ao repositório.


## Academia

[Índice dos manuais](manuais/index.html) · [Roadmap científico](roadmap.html) · [Histórico](CHANGELOG.md)

A identidade vetorial é uma recriação da marca; a capa PNG original permanece pendente de transferência.
