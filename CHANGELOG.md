# Histórico de versões

Download da versão mais recente: [GenericMask.zip](https://github.com/matheusBirolo/generic-mask/releases/latest/download/GenericMask.zip)

## [1.8.3](https://github.com/matheusBirolo/generic-mask/releases/tag/v1.8.3): Icone piscando em laranja no lugar do selo ON

- O aviso de proteção ativa ficou mais discreto: no lugar do selo "ON", o ícone da extensão fica piscando em laranja enquanto a proteção está ligada.
- Ao desligar a proteção (Alt+Shift+M), o ícone volta ao azul normal.

## [1.8.2](https://github.com/matheusBirolo/generic-mask/releases/tag/v1.8.2): Selo ON piscando com a protecao ativa

- O selo "ON" no ícone da extensão agora pisca enquanto a proteção está ativa, para ninguém esquecer a máscara ligada (com ela ligada, gravar no ERP fica bloqueado).
- O selo some ao desligar a proteção (Alt+Shift+M).

## [1.8.1](https://github.com/matheusBirolo/generic-mask/releases/tag/v1.8.1): Nome dos downloads da AgroCustom e logo personalizada

- Correção: com a Generic Mask instalada, o MD e o PDF exportados pela extensão AgroCustom baixavam com o nome "download"; agora saem com o nome do chamado.
- Downloads vindos do ERP continuam bloqueados com a proteção ativa (o arquivo é cancelado e removido da lista).
- Logo personalizada: em Opções do painel, a logo do cliente pode virar um texto seu (ex.: "Agrosys - Ambiente de Teste"), em três estilos.

## [1.8.0](https://github.com/matheusBirolo/generic-mask/releases/tag/v1.8.0): Relatórios do Reports e Reports Character

- Relatórios do Reports e do Reports Character (abrem em outra janela) saem mascarados: título de coluna repetido a cada quebra, comprovante (Pagador, Beneficiário), agência e conta, texto do recibo ("A EMPRESA X, declara..."), nome sob a linha de assinatura e usuário no cabeçalho.
- Relatório em texto (colunas sublinhadas com traços) é mascarado coluna a coluna e continua alinhado.
- Coluna "Descrição" ao lado de Empresa ou Unidade passa a ser mascarada; Ins. Estadual também.
- "Mascarar isto" numa coluna passa a valer só no programa onde foi feito (tela ou relatório), não mais em todas as telas.
- O fictício usa o título da própria coluna: coluna "Descrição Banco" vira "Descrição Banco 1", mesmo quando o nome foi visto antes em outra tela.
- Relatórios grandes abrem mais rápido com a proteção ativa.
- Inclui as novidades da 1.7.0, que não chegou a ser publicada: telas customizadas (cartões, grades sem tabela, campos com rótulo em cima ou ao lado, tooltip, eixo de gráfico), consultas das telas 2.0 funcionando com o bloqueio ligado e o atalho Alt+Shift+R para reaplicar a máscara sem desligar.

## [1.6.1](https://github.com/matheusBirolo/generic-mask/releases/tag/v1.6.1): Chave do painel menor e guia rápido

- Chave de ativar/desativar no topo do painel ficou menor.
- Guia rápido em PDF (2 páginas, com prints) anexado à versão.

## [1.6.0](https://github.com/matheusBirolo/generic-mask/releases/tag/v1.6.0): Ocultar tela, bloqueio de PDF/downloads e alertas mascarados

- `Alt+Shift+O` (ou ícone > Ocultar tela, ou botão direito) borra a tela do ERP na hora, com o aviso "Tela pausada". Funciona com a proteção ativa ou não.
- Com "Bloquear PDF e downloads" marcado, o relatório em PDF do ERP fica oculto e os downloads vindos do ERP (Excel, CSV, PDF) são cancelados.
- As mensagens de alerta e confirmação do ERP saem mascaradas (nomes já vistos na tela, CPF, CNPJ, telefone...).
- Nova permissão "gerenciar downloads": o Chrome pede para aceitar.

## [1.5.2](https://github.com/matheusBirolo/generic-mask/tree/v1.5.2): Mais sinônimos de títulos de coluna

- Reconhece mais títulos e abreviações de coluna e campo (Material, Insumo, Ração, Embalagem, Marca, entre outros).
- Correção: "Nome do Produto" era tratado como pessoa e mascarado mesmo com Produtos desligado.

## [1.5.1](https://github.com/matheusBirolo/generic-mask/tree/v1.5.1): Painel reformulado, início protegido e categoria Produtos

- Painel redesenhado na paleta Agrosys, com termos de apresentação e chamada: Ativar proteção, Bloquear alterações no ERP, Destacar dados mascarados, Ajustes manuais, Categorias de dados, Substituições e memória.
- O painel avisa quando falta a permissão do site.
- Início protegido: a tela do ERP fica oculta até a máscara ser aplicada. Se a máscara não for aplicada em 3 s, aparece um aviso com Recarregar e Mostrar sem proteção.
- Nova categoria Produtos (Produto, Item, Mercadoria) em qualquer tela, desligada de fábrica.

## [1.5.0](https://github.com/matheusBirolo/generic-mask/tree/v1.5.0): Atualização de segurança

- A extensão só carrega nas telas do ERP (`/webpro/`, `/sistema/`), em `*.agrosys.com.br` e nos sites liberados. Gmail, Teams, banco e outros sites não recebem a extensão.
- "Liberar este site" pede permissão do Chrome só para aquele endereço.
- Com o bloqueio ativo, todo envio ao servidor do ERP (POST: formulário, ajax, login) é barrado, mesmo sem botão de gravar.
- O bloqueio também é feito por regra de rede do Chrome, não só na página.
- Os nomes reais aprendidos ficam só na memória da sessão e somem ao fechar o navegador.
- Consultas com cabeçalho fixo passam a ter a coluna reconhecida.

## [1.4.2](https://github.com/matheusBirolo/generic-mask/tree/v1.4.2): Versão base

Primeira versão distribuída à equipe.

- Troca dado de cliente na tela por valor fictício numerado (Cliente 1, Motorista 1, CPF 000.000.000-01, placa AAA0001), em telas, iframes e pop-ups do ERP, inclusive após F5.
- Categorias: pessoa, empresa, local, documento, contato, placa, dados bancários, senha, nascimento, valores (desligado de fábrica) e logo do cliente.
- Visão PCP mascarada.
- Botão direito > Mascarar isto / Não mascarar isto, valendo para a coluna em todas as telas.
- Destaque do que foi trocado, para conferência.
- Bloqueio de gravação no ERP (Gravar, Excluir, p_grava..., pExclui...).
- Atalho `Alt+Shift+M`.
