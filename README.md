# MAKIA SUITES — Portal de reservas

Portal estático para consultar o calendário e os dados importados da aba
**DADOS RESERVAS** da planilha.

A identidade visual usa o logo Makia Suites e uma paleta inspirada no mar, na
areia e no sol de Muro Alto. A tipografia prioriza Aptos Narrow quando
disponível no dispositivo, com alternativas estreitas de sistema.

## Como os dados se conectam

O código da unidade na coluna **Apartamento Designado** é a chave que liga as
reservas ao calendário. Para uma data, o portal associa a reserva à unidade
quando a data pertence ao intervalo **check-in (inclusivo) até check-out
(exclusivo)**. Assim, não depende do nome do hóspede nem da posição da linha na
planilha para fazer o vínculo. A visualização mensal mostra as estadias como
barras que atravessam as diárias reservadas, agrupadas por unidade; reservas
simultâneas ficam em linhas separadas. O calendário é derivado exclusivamente
dos registros presentes na aba Reservas do portal. Estados livre, reservado,
bloqueado e divergência são calculados a partir desses registros. O calendário
não mantém dependência funcional com nenhuma aba da planilha em tempo de uso.

O portal também oferece uma estrutura mensal de calendário, com semanas
domingo–sábado sem separação em quadros individuais. As linhas das unidades
se repetem continuamente abaixo de cada semana. Reservas que atravessam o
calendário visível são recortadas normalmente nas bordas, continuando até o
último dia disponível da grade. O período personalizado atualiza o calendário,
o resumo e a lista de reservas.

Na aba Reservas, todos os campos operacionais da planilha podem ser exibidos
ou ocultados pelo botão Colunas. Cada coluna visível possui seu próprio filtro
de texto. O padrão mantém Hóspede, unidade, check-in, check-out, hóspedes,
status, origem, líquido, preço e comissão.

Na aba Reservas, o seletor Exibir permite mostrar todo o conteúdo ou limitar
à seleção de mês/período atual. O lápis ao lado do Hóspede Principal abre todos
os campos editáveis da reserva, inclusive campos ocultos. Campos derivados de
outras colunas permanecem somente leitura e são recalculados. Como o portal é
estático, as alterações são preservadas no navegador por meio do armazenamento
local e não são enviadas de volta à planilha original.

A aba Reservas inclui cadastro de novas reservas com validação de conflitos.
O cadastro é salvo no navegador e pode ser exportado como CSV compatível com
Excel por meio do botão Exportar planilha. GitHub Pages não possui acesso ao
arquivo `.xlsx` local e, por segurança, não grava diretamente na planilha;
o CSV pode ser usado para atualizar a aba DADOS RESERVAS.

Para transferir reservas e ajustes de limpeza entre dispositivos, exporte o CSV completo no
dispositivo de origem e use **Importar CSV** na aba Reservas do dispositivo de
destino, ou **Atualizar CSV de Reservas** na janela inicial. A janela informa o
nome do último CSV importado com sucesso neste navegador; para importações
anteriores a esse recurso, o nome não está disponível. O arquivo é lido somente
no navegador; antes da confirmação, são
listadas reservas adicionadas, removidas, campos alterados e diferenças de
limpeza. Ao confirmar, o CSV substitui integralmente as reservas e os ajustes de
limpeza locais. Faça um backup com **Exportar
planilha** antes de importar, pois alterações exclusivas do destino podem ser
sobrescritas. Atualizações posteriores continuam locais e exigem nova
exportação/importação; não há sincronização automática.

Exportações novas incluem ID, CHECAGEM e os ajustes de limpeza para preservar a identidade e os campos
das reservas. CSVs anteriores também são aceitos; sem IDs, a comparação usa
correspondências únicas e pode apresentar uma alteração como remoção e
adição. Reservas antigas não identificadas podem perder campos não presentes
no CSV original. CSVs anteriores sem ajustes de limpeza mantêm os valores e
marcações locais, exceto nas saídas alteradas. Novos check-outs são marcados
com os valores do período, descartando ajustes pontuais conflitantes; saídas
canceladas são desmarcadas quando nenhuma outra reserva tem check-out para a
mesma unidade e data. Se não houver preço definido para o período, o total
aparecerá como parcial até que um valor seja cadastrado.

Ao selecionar status BLOQUEADO no cadastro, o portal padroniza
Hóspede Principal como “Bloqueio Proprietário”, 5 adultos, preço/comissão zero
e fonte Direto. Os bloqueios existentes da aba CALENDÁRIO da planilha são
importados para a aba Reservas como registros BLOQUEADO e também aparecem no
Calendário.

Nos filtros da tabela, o funil fica dentro do próprio cabeçalho da coluna.
Nas colunas de datas, o menu permite navegar por ano, mês e dia. Nas demais
colunas, o filtro usa uma lista pesquisável de valores distintos.

No modo mensal, as reservas usam as mesmas cores por origem da lista em
cronograma e aparecem como barras contínuas com o nome do hóspede e a unidade.

Na aba Limpezas, cada dia do mês selecionado aparece para as quatro unidades,
independentemente dos filtros de unidade e período personalizado. Check-outs
de reservas confirmadas, repassadas ou bloqueios marcam automaticamente os
dois serviços; cancelamentos não os geram. Serviços avulsos importados da
planilha que não correspondiam a um check-out original também são preservados.
Os checkboxes permitem ajustes manuais, que têm prioridade sobre a programação
automática mesmo após alterações nas reservas, exceto ao importar uma
alteração de check-out conforme descrito acima.

O botão **Valores por período** permite consultar e substituir os preços dos
serviços por intervalo, inclusive com data final em aberto. Foram importados os
valores das fórmulas da planilha: R$ 70/50 em janeiro de 2024, R$ 60/50 de
fevereiro de 2024 a julho de 2025, R$ 60/60 de agosto de 2025 a setembro de
2026 e R$ 65/65 a partir de outubro de 2026 (limpeza/enxoval). O lápis ao lado
de cada data abre os valores avulsos de limpeza e enxoval dos quatro flats;
deixe um campo vazio para voltar ao valor do período. Os totais são recalculados a
partir dos serviços marcados e podem divergir de valores pontuais da planilha.
Quando faltar um preço, o total aparece como parcial.

Preços e ajustes de limpeza são salvos somente no navegador e não são
compartilhados automaticamente com outros dispositivos ou usuários.

O botão **Exportar programação de limpezas do mês** abre um texto editável
com as saídas e entradas das reservas do mês selecionado, de todas as unidades.
Inclui reservas confirmadas, repassadas e bloqueios, mas não cancelamentos.
Entradas no mesmo dia de uma saída da mesma unidade são identificadas no texto.
A programação reflete as reservas, não os ajustes manuais dos checkboxes de
limpeza. Depois de revisar, use **Copiar conteúdo** para compartilhá-la.

## Atualizar os dados

O exportador usa apenas a biblioteca padrão do Python e lê diretamente o `.xlsx`:

```bash
python3 scripts/export_workbook.py "MAKIA SUITES - GESTÃO.xlsx"
```

O comando gera `data.json`, consumido pelo portal sem serviços externos ou
dependências de runtime. Sempre que atualizar a planilha, gere novamente esse
arquivo e publique a alteração junto com o site.

## Publicar no GitHub Pages

1. Envie `index.html`, `styles.css`, `app.js`, `cleanings.js`, `reservation-csv.js`, `data.json`, o arquivo
   `LOGO_MAKIA_SUITES-02 (1).png` e
   `.github/workflows/pages.yml` para o repositório.
2. Em **Settings → Pages**, selecione **GitHub Actions** como origem.
3. Faça push para a branch `main`; o workflow publica o site automaticamente.

Para testar localmente, execute `python3 -m http.server 8000` na pasta do
projeto e abra `http://localhost:8000`. Abrir `index.html` diretamente como
arquivo não funciona porque o navegador bloqueia o carregamento de `data.json`.

## Privacidade

O `data.json` publicado contém nomes, datas, status, valores e observações
exportados da planilha. GitHub Pages é hospedagem estática: qualquer pessoa com
acesso ao site também pode baixar esse arquivo. Não publique o portal em um
repositório/site público se esses dados não puderem ser divulgados.