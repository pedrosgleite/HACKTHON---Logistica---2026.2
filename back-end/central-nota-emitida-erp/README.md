# Central de Notas Fiscais para ERPs

API NestJS para simular a emissão de notas fiscais por ERPs integrados, persistir os dados em PostgreSQL e disponibilizar os registros e seus XMLs para consumo.

> **Atenção:** esta aplicação é um simulador. Os dados e XMLs são fictícios e não são documentos fiscais válidos ou autorizados pela SEFAZ. A API também não possui autenticação configurada; não a exponha publicamente sem proteger os endpoints.

## Tecnologias e requisitos

- Node.js 20.19 ou superior
- npm
- PostgreSQL
- NestJS 12
- Swagger / OpenAPI
- Prisma ORM 6.19.3

O projeto está configurado para Prisma 6. Mantenha `prisma` e `@prisma/client` na mesma versão; nesta configuração, a URL do banco fica no bloco `datasource` de [schema.prisma](./prisma/schema.prisma).

## Configuração

No PowerShell, entre na pasta do projeto e instale as dependências:

```powershell
cd back-end\central-nota-emitida-erp
npm install
```

Copie o exemplo para `.env` na raiz do projeto e substitua os valores de exemplo pelos dados do seu banco:

```powershell
Copy-Item .env.example .env
```

`DATABASE_URL` é obrigatório e deve ser a URL de conexão PostgreSQL fornecida pelo seu provedor/driver. `PORT` é opcional e assume `4001`. `OBSERVE_APP_KEY` e `OBSERVE_APP_SECRET` são opcionais e usados apenas para observabilidade. Nunca compartilhe ou versione o arquivo `.env`.

O projeto carrega o `.env` durante a inicialização da aplicação.

## Banco de dados e Prisma

Depois de configurar `DATABASE_URL` e confirmar que o PostgreSQL está acessível, sincronize as tabelas com o schema e inicie a API:

```powershell
npx prisma db push
npm run db:seed
npm run start:dev
```

`db push` sincroniza o banco diretamente com [schema.prisma](./prisma/schema.prisma), sem criar histórico de migrações. É adequado para desenvolvimento; para produção, prefira um fluxo versionado com Prisma Migrate. Se o comando detectar operações destrutivas ou pedir para resetar o banco, não confirme sem revisar os dados.

O comando `npm run db:seed` cria os ERPs fictícios `ERP_PLANNER` e `ERP_SUMMER` e um tipo de nota ativo para cada um. Ele é repetível e não sobrescreve configurações existentes. O intervalo inicial dos novos ERPs é 60 segundos; configure `DEMO_NOTA_INTERVALO_SEGUNDOS` no `.env` antes de executar o seed para usar outro valor. Como o seed é explícito, nenhum dado de demonstração é inserido automaticamente em produção.

O [PrismaModule](./src/prisma/prisma.module.ts) fornece o client à aplicação. Ao iniciar, cada ERP ativo precisa existir no banco e ter ao menos um tipo de nota ativo para que seu timer seja registrado. Por isso, execute o seed antes de iniciar a API; se a API já estiver rodando, reinicie-a depois do seed para carregar os ERPs. A primeira nota automática é emitida depois que o intervalo configurado passa. Para gerar uma nota imediatamente, use `POST /api/v1/notas/simular-agora/planner` ou `POST /api/v1/notas/simular-agora/summer`.

## Executar

Após sincronizar o banco e executar o seed, inicie com `npm run start:dev`. Com a aplicação em execução, abra `http://localhost:4001/docs` para usar o Swagger UI ou `http://localhost:4001/docs-json` para obter o documento OpenAPI em JSON.

Outros comandos:

```powershell
npm run build
npm run start:prod
npm test
npm run test:e2e
npm run lint
```

Os testes unitários e o teste end-to-end atual usam mocks do Prisma e não precisam de conexão com o banco. Para executar as rotas que emitem ou consultam notas, é necessário PostgreSQL acessível, schema migrado e os registros de ERP descritos acima.

## Endpoints

### ERP Planner e ERP Summer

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

### API central de notas

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/v1/notas` | Lista até 50 notas, sem incluir o XML |
| `GET` | `/api/v1/notas/:chaveAcesso/xml` | Retorna o XML da nota |
| `POST` | `/api/v1/notas/:chaveAcesso/confirmar-consumo` | Marca uma nota como consumida |
| `POST` | `/api/v1/notas/simular-agora/:erp` | Emite imediatamente para `planner` ou `summer` |

A listagem aceita filtros opcionais `erp`, `tipo` (valor de `codigoTipo`) e `status` (`PENDENTE`, `CONSUMIDA` ou `ERRO`), por exemplo:

```text
GET /api/v1/notas?erp=ERP_PLANNER&tipo=VENDA_PADRAO&status=PENDENTE
```

Para disparar uma emissão imediata:

```text
POST /api/v1/notas/simular-agora/planner
POST /api/v1/notas/simular-agora/summer
```

## Organização do código

- [src/erp-planner](./src/erp-planner) e [src/erp-summer](./src/erp-summer): serviços e rotas dos dois ERPs.
- [src/notas-core](./src/notas-core): geração de notas, XML, agendamento e API central.
- [src/prisma](./src/prisma): client e módulo Prisma.
- [prisma](./prisma): schema e migrações do banco.

## Observabilidade

Para conectar o NestJS Observe, execute `npx @nestjs/observe link` na pasta do projeto e siga a autorização exibida. O processo configura `OBSERVE_APP_KEY` e `OBSERVE_APP_SECRET` no `.env`.
