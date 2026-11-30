# ARGOS IA Logistic — Front-end

## Alocação automática de notas em Tickets de Viagem

Não há um painel separado de notas. O Motor de Triagem importa as NF-e, armazena os itens de produto, e o front-end combina essas notas com os veículos da Portaria no **Painel de Tickets de Viagem**.

1. Configure o banco e as variáveis do Motor usando `back-end\motor-triagem-nota\.env.example`. O Motor usa a porta `3001` por padrão.
2. No diretório `back-end\motor-triagem-nota`, atualize o banco/client Prisma conforme as instruções do README desse serviço e inicie o Motor:

   ```powershell
   npm run start:dev
   ```

3. Configure `front-end\.env` com base em `.env.example`. O endpoint padrão é:

   ```env
   MOTOR_TRIAGEM_API_URL="http://localhost:3001/painel-transporte/notas"
   ```

4. No diretório `front-end`, inicie o sistema:

   ```powershell
   npm run dev
   ```

O ticket só é criado quando existem notas elegíveis no Motor de Triagem e um veículo com placa exatamente correspondente está encostado na doca. A sincronização ocorre ao confirmar o encoste e, enquanto o Painel de Tickets estiver aberto, a cada 30 segundos. Várias notas do mesmo veículo são reunidas em um ticket. Produtos, peso bruto, destino e números das NF-e vêm das notas; motorista, veículo, doca, categoria da carga e temperatura vêm da Portaria. Notas sem placa correspondente ou sem itens extraídos aguardam; não geram tickets independentes. Tickets sem vínculo com notas da Triagem não aparecem nas viagens disponíveis, e a criação manual de tickets foi desativada.

O ticket mostra os produtos, o peso e os números das NF-e vinculadas. O Motor também tenta extrair os itens de notas antigas que já estavam no banco; para isso, a Central ERP precisa continuar disponível para fornecer os XMLs.

No Painel de Tickets, expanda **Associar placas da Portaria às notas** para escolher uma placa do cadastro de frota da Portaria para uma nota pendente. Essa placa é gravada no registro da Triagem e usada na alocação automática; o XML fiscal original não é modificado. Para habilitar a operação, configure o mesmo valor secreto em `MOTOR_TRIAGEM_API_TOKEN` nos arquivos `.env` do front-end e do Motor.
