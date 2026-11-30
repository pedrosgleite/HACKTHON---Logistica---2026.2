# Manual do Usuário — ARGOS IA Logistic

Este manual explica como acessar o sistema e acompanhar uma operação desde a chegada da nota fiscal até a doca, o ticket de viagem e o monitoramento da rota.

Para consultar a arquitetura técnica, veja também [DiagramaProjeto.md](./DiagramaProjeto.md).

## 1. Fluxo geral

1. As notas fiscais chegam da Central ERP e são processadas pelo Motor de Triagem.
2. No painel **Tickets de Viagem**, associe antecipadamente as notas às placas quando possível.
3. Registre a chegada do veículo em **Portaria**.
4. Para veículos terceirizados, o **Gerenciamento de Risco** analisa e libera ou bloqueia a entrada.
5. No fluxo de WhatsApp, associe uma nota ativa da Triagem ao condutor. A mesma nota pode ser associada a vários condutores.
6. A Portaria coloca o veículo na fila, direciona-o a uma doca e confirma o encoste.
7. Com a nota, os produtos extraídos e o veículo encostado correspondentes, o sistema cria ou atualiza o ticket automaticamente.
8. Acompanhe a operação em **Tickets de Viagem**, **GPS & Rotas** e **Visão 3D**.

> As notas de transporte são consultadas dentro do painel **Tickets de Viagem**; não há um painel separado de notas.

## 2. Acessar o sistema

1. Abra o endereço fornecido pela equipe. Em ambiente local, normalmente é `http://localhost:3000/`.
2. No primeiro acesso, se aparecer **Configurar administrador**, informe nome, setor, e-mail corporativo e uma senha de pelo menos 8 caracteres. Clique em **Definir administrador**.
3. Nos acessos seguintes, informe e-mail e senha e clique em **Entrar**.
4. Para criar outro usuário, use **Criar uma conta** na tela de acesso, se essa opção estiver habilitada.
5. Para sair, use o botão de encerramento de sessão na barra superior.

## 3. Preparar as notas da Triagem

Associar a placa antecipadamente ajuda o sistema a encontrar a nota automaticamente quando o veículo encostar. Esta etapa é opcional: uma nota ativa também pode ser associada ao condutor dentro do cadastro de WhatsApp.

1. Abra **Tickets de Viagem**.
2. Expanda **Associar placas da Portaria às notas**.
3. Localize a nota fiscal que corresponde à carga.
4. Escolha a placa correta da lista e confirme a associação.
5. Repita para cada nota que será transportada por aquela placa.

O número da nota e os produtos vêm da Triagem. Notas canceladas e concluídas não ficam disponíveis. Uma nota pode ser associada a vários condutores; selecionar uma nota no WhatsApp não altera a placa gravada na Triagem.

## 4. Registrar a chegada na Portaria

1. Abra **Portaria**.
2. Na área **Câmera LPR — Leitura de Placa na Chegada**, selecione a câmera.
3. Digite a placa ou use um botão de simulação de leitura, se estiver testando o sistema.
4. Escolha o tipo de frota e informe se o veículo está com carreta. Se estiver, informe também a placa da carreta.
5. Confira ou preencha os dados do condutor, WhatsApp e transportadora.
6. Clique no botão de registro de chegada.

Veículos terceirizados seguem para análise de risco. Veículos da frota própria podem entrar diretamente na fila, conforme as regras da operação.

## 5. Analisar e liberar o veículo no Gerenciamento de Risco

1. Abra **Gerenc. Risco** ou use **Abrir Análise GR** no registro do veículo.
2. Confira o cavalo mecânico, a carreta quando aplicável, o condutor, a transportadora e os itens da lista de verificação.
3. Para liberar, complete a verificação e clique em **Aprovar e Emitir Liberação (SMS + WhatsApp)**.
4. Para bloquear, informe o motivo e clique em **Reprovar e Bloquear Entrada**.
5. Volte à **Portaria** para acompanhar o estado do veículo.

Um veículo bloqueado não deve avançar para a fila até que a pendência seja resolvida e a análise seja refeita.

## 6. Confirmar o cadastro do condutor pelo WhatsApp

1. Na **Portaria**, localize o veículo com liberação de risco e clique em **Concluir via WhatsApp**.
2. Na seção de notas da Triagem, escolha a NF correta. As notas com a placa atual aparecem primeiro; se a nota ainda não foi associada no painel de Tickets, também é possível escolhê-la ali. A opção mostra o número, a série e, quando disponível, um produto.
3. Ao selecionar a nota, o sistema preenche o produto, o peso e o destino com os dados da Triagem.
4. Confira os dados do condutor e complete os campos restantes, como documento, origem, categoria, temperatura e prioridade.
5. Clique em **Concluir Cadastro e Entrar na Fila**.
6. Confira o histórico de mensagens do veículo. A confirmação informa o número e a série da nota selecionada.

O vínculo nota-condutor é registrado no cadastro da Portaria, sem substituir a placa da nota na Triagem. A mesma NF pode ser associada a vários condutores.

**Se nenhuma nota aparecer:** não confirme um cadastro sem nota. Atualize as notas da Triagem ou peça à equipe responsável para verificar a conexão com a Central ERP.

## 7. Direcionar o veículo para uma doca

1. Na **Portaria**, acompanhe os indicadores de docas livres e veículos na fila.
2. Quando houver doca disponível, use **Chamar para Doca** no veículo desejado ou a ação de chamada da fila.
3. Aguarde o veículo chegar fisicamente à doca indicada.
4. Clique em **Confirmar Encoste** somente depois que o veículo estiver encostado.
5. A sincronização da Triagem verifica as notas vinculadas à placa e os produtos extraídos para criar ou atualizar o ticket.

Um ticket pode não ser criado imediatamente se a nota não tiver placa, se os produtos ainda não tiverem sido extraídos, se o veículo não estiver encostado ou se houver mais de um registro ativo com a mesma placa.

## 8. Acompanhar os Tickets de Viagem

1. Abra **Tickets de Viagem** para consultar as viagens geradas a partir das notas elegíveis da Triagem.
2. Use a pesquisa, os filtros e os controles de paginação para localizar um ticket.
3. Confira a placa, os produtos, o destino e os números das notas associados.
4. Use a ação disponível no ticket para avançar a operação: **Carregar**, **Despachar** ou **Concluir**. Se o ticket estiver em alerta, verifique a ocorrência antes de usar **Normalizar**.
5. Use **Atualizar API** para buscar os dados atualizados.

Os tickets operacionais são derivados das notas da Triagem e da associação com veículos da Portaria; não crie um ticket separado para substituir uma nota ausente. Para evitar duplicar a carga, uma NF gera no máximo um ticket, mesmo que esteja associada a mais de um condutor.

## 9. Consultar rotas, setores e docas

- **GPS & Rotas:** consulte os veículos, rotas e informações de acompanhamento disponíveis no mapa.
- **Visão 3D:** visualize a operação, os veículos e as docas no cenário tridimensional.
- **Setores & Docas:** consulte a organização dos setores e a disponibilidade das docas.
- **Portaria:** use **Ver Portaria em 3D** para abrir a visualização da área da portaria.

## 10. Solução de problemas

| Situação | O que fazer |
|---|---|
| Não aparece nenhuma nota no cadastro do WhatsApp | Atualize as notas da Triagem e verifique a conexão com a Central ERP. |
| A nota não aparece para associação | Verifique se a nota está ativa na Triagem; notas canceladas ou concluídas não ficam disponíveis. |
| A nota aparece, mas o ticket não é criado | Confira se a placa da nota corresponde à placa do veículo encostado e se os itens da nota foram extraídos. |
| Notas novas não chegam da Central ERP | Peça à equipe responsável para verificar a conexão da Central ERP com o Motor de Triagem. |
| O sistema informa que não consegue conectar | Verifique se o endereço do sistema e os serviços estão disponíveis; se persistir, contate o administrador. |
| A nota foi associada ao condutor, mas não gera um ticket | Confirme o encoste na doca e aguarde a extração dos produtos. Uma NF gera somente um ticket para evitar duplicar carga. |

O painel registra o histórico de mensagens do fluxo. O envio efetivo para um aparelho depende da integração de WhatsApp configurada para o ambiente.
