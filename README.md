# Generic Mask

Extensão do Chrome que protege dados de clientes nas telas do ERP durante apresentações, chamadas com tela compartilhada e gravação de vídeo.

Os dados de cliente são trocados na tela, antes de aparecerem, por valores claramente fictícios: **Cliente 1**, **Motorista 2**, CPF `000.000.000-01`, placa `AAA0001`. Nada é gravado no banco e nenhum fonte é alterado. Ao desligar a proteção, a tela volta ao real na hora.

## Download

**[Baixar a versão mais recente (GenericMask.zip)](https://github.com/matheusBirolo/generic-mask/releases/latest/download/GenericMask.zip)**

Notas da versão: [Releases](https://github.com/matheusBirolo/generic-mask/releases/latest) · Histórico completo: [CHANGELOG](CHANGELOG.md)

## Instalar (primeira vez)

1. Descompacte o `GenericMask.zip`. Ele cria a pasta `GenericMask`; guarde a pasta num lugar fixo.
2. No Chrome, abra `chrome://extensions`.
3. Ligue o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** e escolha a pasta `GenericMask`.
5. Fixe o ícone **GM** na barra (quebra-cabeça > alfinete).

## Atualizar

1. Baixe o zip novo pelo link acima.
2. Substitua os arquivos da pasta `GenericMask` que você já usa. Mantenha o mesmo local e o mesmo nome de pasta: se renomear, o Chrome trata como outra extensão e perde os ajustes.
3. Em `chrome://extensions`, clique no botão de recarregar (seta circular) do cartão da Generic Mask. Sem isso, o Chrome continua com parte da versão antiga.
4. Se o Chrome pedir, aceite a permissão nova.

A versão instalada aparece no cartão da extensão em `chrome://extensions`.

## Uso rápido

| Ação | Como |
|---|---|
| Ativar/desativar a proteção | `Alt+Shift+M` ou ícone GM > Ativar proteção |
| Ocultar a tela na hora | `Alt+Shift+O` |
| Conferir o que foi trocado | ícone > Destacar dados mascarados |
| Mascarar o que sobrou | botão direito > Generic Mask > Mascarar isto |
| Liberar o que não devia ser mascarado | botão direito > Generic Mask > Não mascarar isto |

O passo a passo completo e os cuidados estão no [LEIA-ME.txt](LEIA-ME.txt), que também vai dentro do zip.

## Onde ela age

Só nas telas do ERP (endereços com `/webpro/` ou `/sistema/`, em qualquer servidor de cliente), nos sites `*.agrosys.com.br` e em sites liberados manualmente pelo ícone. Em Gmail, Teams, banco e outros sites, ela nem é carregada.

Com a proteção ativa, a extensão também bloqueia alterações no ERP (gravar, excluir, qualquer envio de formulário), relatórios em PDF e downloads vindos do ERP. Use a proteção só para apresentar ou gravar, não para trabalhar.
