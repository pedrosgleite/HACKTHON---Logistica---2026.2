```mermaid
flowchart LR
    %% ==========================================
    %% RAIA 1: RECEBIMENTO DE XML E TRIAGEM
    %% ==========================================
    subgraph R1 ["RAIA 1 | Recebimento de XML e Triagem"]
        direction LR
        SAP["SAP"] --> XML["Recebimento de XML / NF-e"]
        TOTVS["TOTVS"] --> XML
        XML --> Triagem{"Motor de Triagem<br/>Automática"}
        Triagem --> RegraClass["Identifica Frota (Própria/Terceiro)<br/>e Operação (Transf./Distrib./Filial)"]
    end

    %% ==========================================
    %% RAIA 2: RECEBIMENTO E ADM LOGÍSTICO
    %% ==========================================
    subgraph R2 ["RAIA 2 | Recebimento e ADM (Colaborador Logístico)"]
        direction LR
        TicketAuto["Ticket Gerado<br/>Automaticamente"] --> PainelADM["Painel Central<br/>(Tickets de Viagem / Operação)"]
        Colab["Colaborador Logístico"] --> TicketManual["Cria Ticket Manual<br/>(Solicitação de Frete)"]
        TicketManual --> PainelADM
        PainelADM --> DecisaoFrota{"Tipo de Frota?"}
    end

    %% ==========================================
    %% RAIA 3: LOGÍSTICA DA VIAGEM
    %% ==========================================
    subgraph R3 ["RAIA 3 | Logística da Viagem"]
        direction LR
        GPS["Localização em Tempo Real<br/>(Veículo da Casa)"] --> ETA["Cálculo de Estimativa<br/>de Chegada (ETA)"]
        Transito["Monitoramento da Viagem<br/>em Trânsito"] --> Encerra["Encerramento do<br/>Ticket de Viagem"]
    end

    %% ==========================================
    %% RAIA 4: SISTEMA DE PORTARIA (COMPLETO)
    %% ==========================================
    subgraph R4 ["RAIA 4 | Sistema de Portaria (Completo)"]
        direction LR
        Chegada{"Chegada na Portaria"}
        
        %% Frota Própria
        Chegada -- "Próprio" --> CercaIn["Cerca Eletrônica:<br/>Marca Entrada Automática"]
        
        %% Terceiro
        Chegada -- "Terceiro" --> Porteiro["Porteiro Lança Placa<br/>e Consulta Veículo"]
        Porteiro --> CheckCavalo{"É Cavalo Mecânico?"}
        CheckCavalo -- "Não / Só Cavalo" --> ColetaTel["Coleta Telefone<br/>do Condutor"]
        CheckCavalo -- "Com Carreta" --> PlacaCarreta["Informa Placa<br/>da Carreta"] --> ColetaTel
        
        %% Retorno pós-GR
        EnviaLink["Dispara SMS e WhatsApp<br/>com Link do Sistema"] --> CondutorLink["Condutor Finaliza no Link<br/>e Recebe Direcionamento"]
        
        %% Saída
        SaidaPortaria["Registro de Saída<br/>(Cerca Eletrônica / Baixa)"]
    end

    %% ==========================================
    %% RAIA 5: GERENCIAMENTO DE RISCO
    %% ==========================================
    subgraph R5 ["RAIA 5 | Gerenciamento de Risco"]
        direction LR
        ValidacaoGR{"Análise de Risco<br/>(Cavalo, Carreta e Condutor)"}
        ValidacaoGR -- "Reprovado" --> BloqueioGR["Bloqueia Entrada e<br/>Notifica ADM Logístico"]
        ValidacaoGR -- "Aprovado" --> AprovadoGR["Liberação de Risco<br/>Emitida"]
        MonitorGR["Monitoramento Preventivo<br/>de Risco em Rota"]
    end

    %% ==========================================
    %% RAIA 6: SISTEMA DE GERENCIAMENTO DAS DOCAS
    %% ==========================================
    subgraph R6 ["RAIA 6 | Gerenciamento das Docas (10 Docas)"]
        direction LR
        TipoDoca{"Operação no Pátio?"}
        TipoDoca -- "Coleta" --> DocaColeta["Aloca Doca de Coleta Livre<br/>(Pool: 7 Docas)"]
        TipoDoca -- "Entrega / Receb." --> DocaReceb["Aloca Doca de Recebimento Livre<br/>(Pool: 3 Docas)"]
        DocaColeta --> ExecDoca["Carga / Descarga<br/>na Doca Direcionada"]
        DocaReceb --> ExecDoca
        ExecDoca --> LiberaDoca["Libera Doca<br/>no Painel"]
    end

    %% ==========================================
    %% CONEXÕES ENTRE AS RAIAS
    %% ==========================================
    RegraClass --> TicketAuto

    DecisaoFrota -- "Própria (Da Casa)" --> GPS
    DecisaoFrota -- "Terceirizada" --> Chegada
    ETA --> Chegada

    ColetaTel --> ValidacaoGR
    BloqueioGR -.-> PainelADM
    AprovadoGR --> EnviaLink

    CercaIn --> TipoDoca
    CondutorLink --> TipoDoca

    LiberaDoca --> SaidaPortaria
    SaidaPortaria --> Transito
    SaidaPortaria --> MonitorGR
    MonitorGR -.-> Encerra

    %% Estilização das Raias
    style R1 fill:transparent,stroke:#0284C7,stroke-width:2px
    style R2 fill:transparent,stroke:#10B981,stroke-width:2px
    style R3 fill:transparent,stroke:#8B5CF6,stroke-width:2px
    style R4 fill:transparent,stroke:#D97706,stroke-width:2px
    style R5 fill:transparent,stroke:#EF4444,stroke-width:2px
    style R6 fill:transparent,stroke:#0D9488,stroke-width:2px
```