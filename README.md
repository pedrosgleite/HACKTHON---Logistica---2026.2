

# ARGOS IA Logistic — Front-end

> Este README único consolida a documentação do **front-end**, do **Motor de Triagem** e da **Central de Notas Fiscais para ERPs**. Ele reúne requisitos, configuração, comandos de execução, endpoints principais, regras de alocação de notas em tickets e o manual de operação do sistema.

> **Atenção:** a **Central de Notas Fiscais para ERPs** é um simulador. Os dados e os XMLs são fictícios e **não são documentos fiscais válidos ou autorizados pela SEFAZ**. A API também não possui autenticação configurada; **não a exponha publicamente** sem proteger os endpoints.

---

## 1. Visão geral

O **ARGOS IA Logistic** acompanha uma operação logística desde a chegada da nota fiscal até o ticket de viagem, a confirmação do encoste na doca e o monitoramento da rota.

O fluxo principal é:

1. As notas fiscais chegam da **Central de Notas Fiscais para ERPs**.
2. O **Motor de Triagem** importa as NF-e, armazena os itens de produto e mantém os metadados de triagem, incluindo a placa associada, quando existente.
3. O **front-end** combina as notas da Triagem com os veículos da **Portaria** no painel **Tickets de Viagem**.
4. O usuário registra a chegada do veículo, analisa o risco quando necessário, confirma o cadastro do condutor pelo WhatsApp, direciona o veículo à doca e confirma o encoste.
5. O sistema cria ou atualiza o ticket automaticamente com base nas notas elegíveis, nos produtos extraídos e no veículo encostado.
6. A operação é acompanhada em **Tickets de Viagem**, **GPS & Rotas** e **Visão 3D**.

> **Importante:** não há um painel separado de notas. As notas são consultadas dentro do painel **Tickets de Viagem**.

---

## 2. Serviços, portas e responsabilidades

| Serviço | Pasta | Porta padrão | Responsabilidade |
|---|---|---:|---|
| Front-end | `front-end` | `3000` | Interface do usuário: Tickets de Viagem, Portaria, Gerenciamento de Risco, fluxo de WhatsApp, GPS & Rotas, Visão 3D, Setores & Docas |
| Motor de Triagem | `back-end\motor-triagem-nota` | `3001` | Importa/processa notas, armazena itens, mantém metadados de triagem e expõe a API usada pelo front-end |
| Central de Notas Fiscais para ERPs | `back-end\central-nota-emitida-erp` | `4001` | Simula a emissão de notas pelos ERPs `ERP_PLANNER` e `ERP_SUMMER`, persiste os dados e disponibiliza XMLs |

Fluxo resumido:

```text
ERPs simulados (Planner / Summer)
        |
        v
Central de Notas Fiscais
        |
        |  notas, XMLs, confirmação de consumo
        v
Motor de Triagem
        |
        |  notas triadas, itens, placas, metadados
        v
Front-end ARGOS IA Logistic
```

---

## 3. Tecnologias e requisitos

- Node.js **20.19** ou superior
- npm
- PostgreSQL
- NestJS **12**
- Prisma ORM
  - A Central usa **Prisma 6.19.3**
  - Mantenha `prisma` e `@prisma/client` na mesma versão
- Swagger / OpenAPI para a Central de Notas
- Front-end iniciado com `npm run dev`
- Motor de Triagem iniciado com `npm run start:dev`
- Central de Notas iniciada com `npm run start:dev`

Recomendações de operação local:

- PostgreSQL acessível para os back-ends
- Arquivos `.env` configurados por serviço
- Portas livres: `3000`, `3001` e `4001`

---

## 4. Estrutura recomendada

```text
front-end/
back-end/
  motor-triagem-nota/
  central-nota-emitida-erp/
```

Diretórios principais:

- `front-end`: aplicação de interface do usuário
- `back-end\motor-triagem-nota`: Motor de Triagem
- `back-end\central-nota-emitida-erp`: Central de Notas Fiscais para ERPs
- `prisma/` dentro de cada back-end: schema e arquivos do Prisma

---

## 5. Configuração e execução local

A ordem recomendada para desenvolvimento local é:

1. Configurar e iniciar a **Central de Notas**
2. Configurar e iniciar o **Motor de Triagem**
3. Configurar e iniciar o **Front-end**

---

### 5.1 Banco de dados

Cada back-end que utiliza Prisma precisa de uma conexão PostgreSQL válida.

No `.env` correspondente, confirme que `DATABASE_URL` aponta para o banco correto.

Exemplo genérico:

```env
DATABASE_URL="postgresql://USUARIO:SENHA@HOST:5432/NOME_DO_BANCO?schema=public"
```

> Não versione ou compartilhe o arquivo `.env`.

---

### 5.2 Central de Notas Fiscais para ERPs

Entre na pasta do projeto e instale as dependências:

```powershell
cd back-end\central-nota-emitida-erp
npm install
```

Copie o exemplo de variáveis de ambiente:

```powershell
Copy-Item .env.example .env
```

#### Variáveis principais

| Variável | Obrigatória | Padrão | Descrição |
|---|---|---|---|
| `DATABASE_URL` | Sim | — | URL de conexão PostgreSQL |
| `PORT` | Não | `4001` | Porta da API da Central |
| `DEMO_NOTA_INTERVALO_SEGUNDOS` | Não | `60` | Intervalo inicial usado no seed para emissão automática |
| `OBSERVE_APP_KEY` | Não | — | Chave opcional para observabilidade |
| `OBSERVE_APP_SECRET` | Não | — | Segredo opcional para observabilidade |

A aplicação carrega o `.env` durante a inicialização.

#### Sincronizar banco e inserir dados de demonstração

Depos de configurar `DATABASE_URL` e confirmar que o PostgreSQL está acessível, execute:

```powershell
npx prisma db push
npm run db:seed
npm run start:dev
```

Observações:

- `npx prisma db push` sincroniza o banco diretamente com o schema.
- Esse fluxo é adequado para desenvolvimento.
- Para produção, prefira um fluxo versionado com **Prisma Migrate**.
- Se o comando detectar operações destrutivas ou pedir para resetar o banco, **não confirme** sem revisar os dados.

#### Seed

O comando `npm run db:seed`:

- cria os ERPs fictícios `ERP_PLANNER` e `ERP_SUMMER`
- cria um tipo de nota ativo para cada um
- é repetível
- não sobrescreve configurações existentes
- define um intervalo inicial de 60 segundos por padrão

Para usar outro intervalo inicial, configure `DEMO_NOTA_INTERVALO_SEGUNDOS` no `.env` **antes** de executar o seed.

Como o seed é explícito, nenhum dado de demonstração é inserido automaticamente em produção.

#### Inicialização dos ERPs

Ao iniciar a Central, cada ERP ativo precisa:

- existir no banco
- ter ao menos um tipo de nota ativo

Por isso:

1. Execute o seed antes de iniciar a API.
2. Se a API já estiver rodando, reinicie-a depois do seed.
3. A primeira nota automática é emitida somente depois que o intervalo configurado passar.

Para gerar uma nota imediatamente, use:

```http
POST /api/v1/notas/simular-agora/planner
```

ou

```http
POST /api/v1/notas/simular-agora/summer
```

#### Documentação da Central

Com a aplicação em execução, abra:

- Swagger UI: `http://localhost:4001/docs`
- OpenAPI JSON: `http://localhost:4001/docs-json`

#### Comandos adicionais

```powershell
npm run build
npm run start:prod
npm test
npm run test:e2e
npm run lint
```

Os testes unitários e o teste end-to-end atual usam mocks do Prisma e não precisam de conexão com o banco. Para executar as rotas que emitem ou consultam notas de forma real, é necessário PostgreSQL acessível, schema sincronizado e os registros de ERP criados no seed.

---

### 5.3 Motor de Triagem

Entre na pasta do Motor:

```powershell
cd back-end\motor-triagem-nota
npm install
```

Copie o exemplo de variáveis de ambiente:

```powershell
Copy-Item .env.example .env
```

Configure o banco e as variáveis do Motor usando `back-end\motor-triagem-nota\.env.example`. O Motor usa a porta `3001` por padrão.

#### Variáveis principais

| Variável | Obrigatória | Padrão | Descrição |
|---|---|---|---|
| `DATABASE_URL` | Sim, conforme `.env.example` | — | URL de conexão PostgreSQL do Motor |
| `PORT` | Não | `3001` | Porta padrão do Motor |
| `MOTOR_TRIAGEM_API_TOKEN` | Recomendado para escrita | — | Token usado pelo front-end para operações protegidas |
| `OBSERVE_APP_KEY` | Não | — | Chave opcional para observabilidade |
| `OBSERVE_APP_SECRET` | Não | — | Segredo opcional para observabilidade |

> Configure também as variáveis usadas pelo Motor para consumir a Central de Notas, conforme o `.env.example` do serviço.

#### Inicializar

```powershell
npx prisma db push
npx prisma generate
npm run start:dev
```

#### Atualizar instalação existente após mudança de schema

Se o schema foi alterado e o Motor estiver em execução:

1. Pare o Motor.
2. Execute os comandos abaixo na pasta `back-end\motor-triagem-nota`:

```powershell
npx prisma db push
npx prisma generate
```

3. Reinicie o Motor:

```powershell
npm run start:dev
```

#### Itens das notas

O Motor salva os itens de cada NF-e no campo `itens`, incluindo:

- `cProd`
- descrição
- quantidade
- unidade
- valor

Notas que já estavam armazenadas sem itens podem ser enriquecidas automaticamente. Para isso, a Central ERP precisa permanecer acessível para fornecer o XML da chave de acesso.

---

### 5.4 Front-end

Entre na pasta do front-end:

```powershell
cd front-end
npm install
```

Configure o `.env` com base no `.env.example`:

```powershell
Copy-Item .env.example .env
```

#### Variáveis principais

| Variável | Obrigatória | Padrão | Descrição |
|---|---|---|---|
| `MOTOR_TRIAGEM_API_URL` | Sim | `http://localhost:3001/painel-transporte/notas` | Endpoint do Motor consumido pelo front-end para notas da Triagem |
| `MOTOR_TRIAGEM_API_TOKEN` | Recomendado para escrita | — | Token que deve ser igual ao configurado no Motor |

Exemplo:

```env
MOTOR_TRIAGEM_API_URL="http://localhost:3001/painel-transporte/notas"
MOTOR_TRIAGEM_API_TOKEN="SEU_TOKEN_SECRETO"
```

#### Iniciar

```powershell
npm run dev
```

Em ambiente local, o front-end normalmente fica disponível em:

```text
http://localhost:3000/
```

---

## 6. Alocação automática de notas em Tickets de Viagem

Não há um painel separado de notas. O **Motor de Triagem** importa as NF-e, armazena os itens de produto, e o front-end combina essas notas com os veículos da Portaria no **Painel de Tickets de Viagem**.

### Configuração específica para essa funcionalidade

1. Configure o banco e as variáveis do Motor usando:

   ```text
   back-end\motor-triagem-nota\.env.example
   ```

   O Motor usa a porta `3001` por padrão.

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

### Regras de criação de ticket

O ticket só é criado quando existem:

- notas elegíveis no Motor de Triagem
- um veículo com placa exatamente correspondente
- veículo encostado na doca

A sincronização ocorre:

- ao confirmar o encoste
- enquanto o Painel de Tickets estiver aberto, a cada 30 segundos

Regras adicionais:

- Várias notas do mesmo veículo podem ser reunidas em um ticket.
- Produtos, peso bruto, destino e números das NF-e vêm das notas.
- Motorista, veículo, doca, categoria da carga e temperatura vêm da Portaria.
- Notas sem placa correspondente ou sem itens extraídos aguardam; não geram tickets independentes.
- Tickets sem vínculo com notas da Triagem não aparecem nas viagens disponíveis.
- A criação manual de tickets foi desativada.
- Uma NF gera no máximo um ticket, mesmo que esteja associada a mais de um condutor.

### Itens de notas antigas

O ticket mostra os produtos, o peso e os números das NF-e vinculadas.

O Motor também tenta extrair os itens de notas antigas que já estavam no banco. Para isso, a Central ERP precisa continuar disponível para fornecer os XMLs.

### Associação de placa da Portaria às notas

No Painel de Tickets, expanda:

> **Associar placas da Portaria às notas**

Escolha uma placa do cadastro de frota da Portaria para uma nota pendente. Essa placa é gravada no registro da Triagem e usada na alocação automática. O XML fiscal original não é modificado.

A placa é armazenada como metadado no registro da Triagem; o XML fiscal recebido da Central ERP permanece inalterado.

Para habilitar a operação de escrita, configure o mesmo valor secreto em `MOTOR_TRIAGEM_API_TOKEN` nos arquivos `.env` do front-end e do Motor.

---

## 7. Endpoints principais

### 7.1 Endpoints da Central de Notas

#### ERP Planner e ERP Summer

Ambos os ERPs oferecem:

| Método | Rota | Descrição |
|---|---|---|
| `POST` | `/erp-planner/emitir` | Emite uma nota manualmente para o Planner |
| `PATCH` | `/erp-planner/intervalo` | Atualiza o intervalo automático do Planner |
| `GET` | `/erp-planner/notas/pendentes` | Lista notas pendentes do Planner |
| `POST` | `/erp-summer/emitir` | Emite uma nota manualmente para o Summer |
| `PATCH` | `/erp-summer/intervalo` | Atualiza o intervalo automático do Summer |
| `GET` | `/erp-summer/notas/pendentes` | Lista notas pendentes do Summer |

O corpo de `PATCH .../intervalo` deve conter um inteiro positivo em segundos:

```json
{
  "segundos": 1200
}
```

Ao iniciar, cada serviço configura seu agendador a partir do `intervaloSegundos` do ERP correspondente no banco.

#### API central de notas

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/v1/notas` | Lista até 50 notas, sem incluir o XML |
| `GET` | `/api/v1/notas/:chaveAcesso/xml` | Retorna o XML da nota |
| `POST` | `/api/v1/notas/:chaveAcesso/confirmar-consumo` | Marca uma nota como consumida |
| `POST` | `/api/v1/notas/simular-agora/:erp` | Emite imediatamente para `planner` ou `summer` |

A listagem aceita filtros opcionais:

| Parâmetro | Valores | Descrição |
|---|---|---|
| `erp` | Identificador do ERP | Filtra por ERP |
| `tipo` | Valor de `codigoTipo` | Filtra por tipo de nota |
| `status` | `PENDENTE`, `CONSUMIDA` ou `ERRO` | Filtra por status |

Exemplo:

```text
GET /api/v1/notas?erp=ERP_PLANNER&tipo=VENDA_PADRAO&status=PENDENTE
```

Para disparar uma emissão imediata:

```text
POST /api/v1/notas/simular-agora/planner
POST /api/v1/notas/simular-agora/summer
```

---

### 7.2 Endpoints do Motor de Triagem usados pelo front-end

O front-end utiliza `MOTOR_TRIAGEM_API_URL` para consumir as notas da Triagem. O valor padrão é:

```text
http://localhost:3001/painel-transporte/notas
```

Endpoint de escrita conhecido:

| Método | Rota | Descrição |
|---|---|---|
| `PATCH` | `/painel-transporte/notas/:id/placa` | Associa uma placa do cadastro de frota da Portaria a uma nota pendente |

Para proteger essa operação de escrita, configure o mesmo `MOTOR_TRIAGEM_API_TOKEN` no `.env` do Motor e do front-end.

---

## 8. Manual do usuário

Esta seção explica como acessar o sistema e acompanhar uma operação desde a chegada da nota fiscal até a doca, o ticket de viagem e o monitoramento da rota.

---

### 8.1 Fluxo geral

1. As notas fiscais chegam da Central ERP e são processadas pelo Motor de Triagem.
2. No painel **Tickets de Viagem**, associe antecipadamente as notas às placas quando possível.
3. Registre a chegada do veículo em **Portaria**.
4. Para veículos terceirizados, o **Gerenciamento de Risco** analisa e libera ou bloqueia a entrada.
5. No fluxo de WhatsApp, associe uma nota ativa da Triagem ao condutor. A mesma nota pode ser associada a vários condutores.
6. A Portaria coloca o veículo na fila, direciona-o a uma doca e confirma o encoste.
7. Com a nota, os produtos extraídos e o veículo encostado correspondentes, o sistema cria ou atualiza o ticket automaticamente.
8. Acompanhe a operação em **Tickets de Viagem**, **GPS & Rotas** e **Visão 3D**.

> As notas de transporte são consultadas dentro do painel **Tickets de Viagem**; não há um painel separado de notas.

---

### 8.2 Acessar o sistema

1. Abra o endereço fornecido pela equipe. Em ambiente local, normalmente é:

   ```text
   http://localhost:3000/
   ```

2. No primeiro acesso, se aparecer **Configurar administrador**, informe:
   - nome
   - setor
   - e-mail corporativo
   - senha com pelo menos 8 caracteres

   Clique em **Definir administrador**.

3. Nos acessos seguintes, informe e-mail e senha e clique em **Entrar**.

4. Para criar outro usuário, use **Criar uma conta** na tela de acesso, se essa opção estiver habilitada.

5. Para sair, use o botão de encerramento de sessão na barra superior.

---

### 8.3 Preparar as notas da Triagem

Associar a placa antecipadamente ajuda o sistema a encontrar a nota automaticamente quando o veículo encostar. Essa etapa é opcional: uma nota ativa também pode ser associada ao condutor dentro do cadastro de WhatsApp.

1. Abra **Tickets de Viagem**.
2. Expanda **Associar placas da Portaria às notas**.
3. Localize a nota fiscal que corresponde à carga.
4. Escolha a placa correta da lista e confirme a associação.
5. Repita para cada nota que será transportada por aquela placa.

Observações:

- O número da nota e os produtos vêm da Triagem.
- Notas canceladas e concluídas não ficam disponíveis.
- Uma nota pode ser associada a vários condutores.
- Selecionar uma nota no WhatsApp não altera a placa gravada na Triagem.

---

### 8.4 Registrar a chegada na Portaria

1. Abra **Portaria**.
2. Na área **Câmera LPR — Leitura de Placa na Chegada**, selecione a câmera.
3. Digite a placa ou use um botão de simulação de leitura, se estiver testando o sistema.
4. Escolha o tipo de frota e informe se o veículo está com carreta.
   - Se estiver com carreta, informe também a placa da carreta.
5. Confira ou preencha os dados do condutor, WhatsApp e transportadora.
6. Clique no botão de registro de chegada.

Veículos terceirizados seguem para análise de risco. Veículos da frota própria podem entrar diretamente na fila, conforme as regras da operação.

---

### 8.5 Analisar e liberar o veículo no Gerenciamento de Risco

1. Abra **Gerenc. Risco** ou use **Abrir Análise GR** no registro do veículo.
2. Confira:
   - cavalo mecânico
   - carreta, quando aplicável
   - condutor
   - transportadora
   - itens da lista de verificação
3. Para liberar:
   - complete a verificação
   - clique em **Aprovar e Emitir Liberação (SMS + WhatsApp)**
4. Para bloquear:
   - informe o motivo
   - clique em **Reprovar e Bloquear Entrada**
5. Volte à **Portaria** para acompanhar o estado do veículo.

Um veículo bloqueado não deve avançar para a fila até que a pendência seja resolvida e a análise seja refeita.

---

### 8.6 Confirmar o cadastro do condutor pelo WhatsApp

1. Na **Portaria**, localize o veículo com liberação de risco e clique em **Concluir via WhatsApp**.
2. Na seção de notas da Triagem, escolha a NF correta.
   - As notas com a placa atual aparecem primeiro.
   - Se a nota ainda não foi associada no painel de Tickets, também é possível escolhê-la ali.
   - A opção mostra o número, a série e, quando disponível, um produto.
3. Ao selecionar a nota, o sistema preenche o produto, o peso e o destino com os dados da Triagem.
4. Confira os dados do condutor e complete os campos restantes, como:
   - documento
   - origem
   - categoria
   - temperatura
   - prioridade
5. Clique em **Concluir Cadastro e Entrar na Fila**.
6. Confira o histórico de mensagens do veículo. A confirmação informa o número e a série da nota selecionada.

O vínculo nota-condutor é registrado no cadastro da Portaria, sem substituir a placa da nota na Triagem. A mesma NF pode ser associada a vários condutores.

**Se nenhuma nota aparecer:** não confirme um cadastro sem nota. Atualize as notas da Triagem ou peça à equipe responsável para verificar a conexão com a Central ERP.

---

### 8.7 Direcionar o veículo para uma doca

1. Na **Portaria**, acompanhe os indicadores de docas livres e veículos na fila.
2. Quando houver doca disponível, use **Chamar para Doca** no veículo desejado ou a ação de chamada da fila.
3. Aguarde o veículo chegar fisicamente à doca indicada.
4. Clique em **Confirmar Encoste** somente depois que o veículo estiver encostado.
5. A sincronização da Triagem verifica as notas vinculadas à placa e os produtos extraídos para criar ou atualizar o ticket.

Um ticket pode não ser criado imediatamente se:

- a nota não tiver placa
- os produtos ainda não tiverem sido extraídos
- o veículo não estiver encostado
- houver mais de um registro ativo com a mesma placa

---

### 8.8 Acompanhar os Tickets de Viagem

1. Abra **Tickets de Viagem** para consultar as viagens geradas a partir das notas elegíveis da Triagem.
2. Use a pesquisa, os filtros e os controles de paginação para localizar um ticket.
3. Confira:
   - placa
   - produtos
   - destino
   - números das notas associados
4. Use a ação disponível no ticket para avançar a operação:
   - **Carregar**
   - **Despachar**
   - **Concluir**
   - Se o ticket estiver em alerta, verifique a ocorrência antes de usar **Normalizar**
5. Use **Atualizar API** para buscar os dados atualizados.

Regras importantes:

- Os tickets operacionais são derivados das notas da Triagem e da associação com veículos da Portaria.
- Não crie um ticket separado para substituir uma nota ausente.
- Para evitar duplicar a carga, uma NF gera no máximo um ticket, mesmo que esteja associada a mais de um condutor.

---

### 8.9 Consultar rotas, setores e docas

- **GPS & Rotas:** consulte os veículos, rotas e informações de acompanhamento disponíveis no mapa.
- **Visão 3D:** visualize a operação, os veículos e as docas no cenário tridimensional.
- **Setores & Docas:** consulte a organização dos setores e a disponibilidade das docas.
- **Portaria:** use **Ver Portaria em 3D** para abrir a visualização da área da portaria.

---

## 9. Manutenção, testes e observabilidade

### 9.1 Prisma e banco de dados

Para desenvolvimento, `npx prisma db push` pode ser suficiente. Para produção, prefira migrações versionadas com Prisma Migrate.

Antes de confirmar qualquer operação destrutiva:

- revise o impacto no banco
- faça backup, quando aplicável
- confirme se os dados podem ser restaurados

---

### 9.2 Comandos comuns

#### Central de Notas

```powershell
cd back-end\central-nota-emitida-erp

npm install
npx prisma db push
npm run db:seed
npm run start:dev

npm run build
npm run start:prod
npm test
npm run test:e2e
npm run lint
```

#### Motor de Triagem

```powershell
cd back-end\motor-triagem-nota

npm install
npx prisma db push
npx prisma generate
npm run start:dev
```

#### Front-end

```powershell
cd front-end

npm install
npm run dev
```

---

### 9.3 Observabilidade

Para conectar o NestJS Observe a um serviço instrumentado, execute na pasta do projeto:

```powershell
npx @nestjs/observe link
```

O processo configura `OBSERVE_APP_KEY` e `OBSERVE_APP_SECRET` no `.env`.

Alternativa manual:

1. Crie uma aplicação e uma API key no NestJS Observe.
2. Configure no ambiente de execução:

   ```env
   OBSERVE_APP_KEY=...
   OBSERVE_APP_SECRET=...
   ```

A observabilidade pode ajudar com:

- tracing distribuído
- análise de performance
- métricas
- logs correlacionados
- rastreamento de erros
- monitoramento de SLA
- alertas

---

## 10. Segurança e boas práticas

- Não versione o arquivo `.env`.
- Não compartilhe credenciais de banco, tokens ou segredos de observabilidade.
- A Central de Notas não possui autenticação; não a exponha publicamente.
- Use o mesmo `MOTOR_TRIAGEM_API_TOKEN` no front-end e no Motor para operações de escrita.
- Para produção:
  - use variáveis de ambiente seguras
  - prefira Prisma Migrate
  - proteja todos os endpoints com autenticação/autorização adequadas
  - use HTTPS
  - monitore logs, métricas e erros
  - valide permissões de usuários do front-end

---

## 11. Solução de problemas

| Situação | O que fazer |
|---|---|
| O front-end não abre em `http://localhost:3000` | Verifique se `npm run dev` está funcionando, se o `.env` está configurado e se a porta `3000` está livre |
| O Motor não abre em `http://localhost:3001` | Verifique `npm run start:dev`, o `.env`, o banco e se a porta `3001` está livre |
| A Central não abre em `http://localhost:4001` | Verifique `npm run start:dev`, o `DATABASE_URL`, o banco e se a porta `4001` está livre |
| A Central não inicia | Confira se `DATABASE_URL` está correta, se o PostgreSQL está acessível e se o schema foi sincronizado com `npx prisma db push` |
| Nenhuma nota é gerada automaticamente | Verifique se o seed foi executado, se os ERPs estão ativos, se cada ERP tem tipo de nota ativo e se o intervalo configurado já passou |
| Quer gerar nota imediatamente | Use `POST /api/v1/notas/simular-agora/planner` ou `POST /api/v1/notas/simular-agora/summer` |
| ERPs não aparecem após seed | Reinicie a Central após executar o seed |
| Notas novas não chegam da Central ERP | Verifique se a Central está devida, se os ERPs estão emitindo e se a conexão com o Motor está correta |
| Notas antigas não têm itens | Verifique se a Central está acessível para fornecer o XML, execute `npx prisma db push` e `npx prisma generate` no Motor e reinicie o Motor |
| Não aparece nenhuma nota no cadastro do WhatsApp | Atualize as notas da Triagem e verifique a conexão com a Central ERP |
| A nota não aparece para associação | Verifique se a nota está ativa na Triagem; notas canceladas ou concluídas não ficam disponíveis |
| A nota aparece, mas o ticket não é criado | Confira se a placa da nota corresponde à placa do veículo encostado e se os itens da nota foram extraídos |
| A nota foi associada ao condutor, mas não gera um ticket | Confirme o encoste na doca e aguarde a extração dos produtos. Uma NF gera somente um ticket para evitar duplicar carga |
| Associação de placa falha | Verifique se o token está configurado igual no front-end e no Motor e se a nota está ativa |
| O sistema informa que não consegue conectar | Verifique se o endereço do sistema e os serviços estão disponíveis; se persistir, contate o administrador |
| Porta em uso | Identifique o processo usando a porta e inicie apenas um serviço por porta |

---

## 12. Resumo operacional

Para iniciar localmente:

```powershell
# 1. Central de Notas
cd back-end\central-nota-emitida-erp
npm install
Copy-Item .env.example .env
npx prisma db push
npm run db:seed
npm run start:dev

# 2. Motor de Triagem
cd ..\motor-triagem-nota
npm install
Copy-Item .env.example .env
npx prisma db push
npx prisma generate
npm run start:dev

# 3. Front-end
cd ..\..
cd front-end
npm install
Copy-Item .env.example .env
npm run dev
```

Depois, acesse:

- Front-end: `http://localhost:3000/`
- Motor de Triagem: porta `3001`
- Central de Notas: `http://localhost:4001`
- Swagger da Central: `http://localhost:4001/docs`
