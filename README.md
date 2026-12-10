# Projeto Integrador II - MVP de Agendamento

MVP funcional do **Sistema de Gestão de Atendimento para Pequenos Negócios**, desenvolvido como entrega final do Projeto Integrador II.

## Fluxo principal implementado

A prova de conceito implementa o **gerenciamento de agendamentos**, permitindo:

- cadastrar um agendamento;
- consultar/listar agendamentos persistidos;
- buscar por cliente, serviço ou telefone;
- filtrar por data;
- editar um agendamento existente;
- excluir um agendamento;
- validar dados obrigatórios no backend;
- impedir conflito de horário para agendamentos ativos;
- persistir os dados em banco SQLite local;
- retornar respostas HTTP adequadas (`200`, `201`, `400`, `404` e `409`).

A interface não utiliza registros estáticos: os dados exibidos são carregados da API em tempo real.

## Tecnologias utilizadas no MVP

- **Frontend:** HTML5, CSS3 e JavaScript (Fetch API)
- **Backend:** Node.js 22, servidor HTTP nativo
- **Persistência:** SQLite via módulo nativo `node:sqlite`
- **Integração:** API REST em JSON

> Observação: a arquitetura-alvo documentada no projeto prevê evolução para React/TypeScript e PostgreSQL. Para a prova de conceito final foi adotada uma implementação sem dependências externas, facilitando a execução local e a demonstração do fluxo completo.

## Pré-requisitos

- Node.js **22.5 ou superior**

Confira a versão instalada:

```bash
node -v
```

## Como executar

1. Clone ou baixe este repositório.
2. Abra um terminal na pasta do projeto.
3. Execute:

```bash
npm start
```

4. Acesse no navegador:

```text
http://localhost:3000
```

O banco de dados será criado automaticamente em `data/agendamentos.db` na primeira execução.

## Rotas da API

| Método | Rota | Operação |
|---|---|---|
| GET | `/api/agendamentos` | Listar e filtrar agendamentos |
| GET | `/api/agendamentos/:id` | Consultar um agendamento |
| POST | `/api/agendamentos` | Criar um agendamento |
| PUT | `/api/agendamentos/:id` | Atualizar um agendamento |
| DELETE | `/api/agendamentos/:id` | Excluir um agendamento |

### Exemplo de criação

```json
{
  "cliente": "Cliente Exemplo",
  "telefone": "79999999999",
  "servico": "Manutenção preventiva",
  "data": "2026-12-15",
  "hora": "09:00",
  "status": "Agendado",
  "observacoes": "Primeiro atendimento"
}
```

## Estrutura do projeto

```text
pi2_mvp_agendamento/
├── data/                  # Banco SQLite criado em execução
├── public/
│   ├── index.html         # Interface principal
│   ├── styles.css         # Estilos responsivos
│   └── app.js             # Integração Frontend ↔ API
├── package.json
├── server.js              # Backend, API, regras e persistência
└── README.md
```

## Roteiro sugerido para o vídeo de 3 a 5 minutos

1. Apresentar rapidamente o objetivo do sistema e dizer que o fluxo escolhido foi **Agendamento**.
2. Mostrar o projeto aberto e explicar que o frontend consome a API do backend.
3. Iniciar o sistema com `npm start`.
4. Abrir `http://localhost:3000`.
5. Cadastrar um novo agendamento.
6. Mostrar o registro surgindo na listagem após a resposta do servidor.
7. Editar o agendamento e salvar.
8. Tentar cadastrar outro atendimento no mesmo horário para demonstrar a validação de conflito.
9. Excluir um registro e atualizar a listagem.
10. Encerrar mostrando o repositório e o `README.md`.

## Autoria acadêmica

Projeto Integrador II - Instituto Federal de Sergipe, Campus Lagarto  
Discente: **Maria de Nazaré de Andrade Santos**  
Professor: **Flaygner Matos**
