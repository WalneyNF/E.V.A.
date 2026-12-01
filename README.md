![E.V.A. — identidade vetorial](assets/eva-logo.svg)

# E.V.A. — Evolutionary Virtual Assistant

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
