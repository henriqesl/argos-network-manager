# Execução local diária

Este roteiro parte de uma instalação já preparada, com `.venv`, dependências do
frontend, `backend/.env` e a conta administrativa existentes. Para a preparação
inicial, consulte [Configuração única](./!_02_CONFIGURACAO_UNICA.md).

## Iniciar o ARGOS

Abra três terminais PowerShell na raiz do repositório.

### Terminal 1: API

```powershell
cd backend
$Host.UI.RawUI.WindowTitle = "ARGOS - Backend API"
$env:DEBUG = "false"
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Terminal 2: poller

```powershell
cd backend
$Host.UI.RawUI.WindowTitle = "ARGOS - Backend Poller"
$env:DEBUG = "false"
.\.venv\Scripts\python.exe -m app.workers.poller_main
```

### Terminal 3: frontend

```powershell
cd frontend
$Host.UI.RawUI.WindowTitle = "ARGOS - Frontend"
npm run dev -- --host 127.0.0.1 --port 5173
```

## Acessar

| Recurso | Endereço |
| --- | --- |
| Aplicação | <http://127.0.0.1:5173> |
| Documentação da API | <http://127.0.0.1:8000/docs> |
| Estado da API | <http://127.0.0.1:8000/health> |

Use o usuário `admin` e a senha definida na criação da conta. O ARGOS não possui
senha padrão e não consegue exibir a senha existente, pois armazena somente seu
hash.

## Exibir em uma TV

No dashboard, clique no botão **Ativar modo TV** no cabeçalho. O ARGOS tenta
abrir o navegador em tela cheia, remove a navegação, amplia os indicadores e
mantém esse layout após recarregar a página. Use `Esc` ou **Sair do modo TV**
para retornar ao workspace.

## Validar um MikroTik

1. Confirme que dashboard, API e poller estão disponíveis.
2. Prepare o equipamento conforme [Cadastro de um MikroTik](./!_03_CADASTRO_MIKROTIK.md).
3. Cadastre o endereço privado WireGuard e a porta API-SSL `8729`.
4. Solicite um polling manual e aguarde sua conclusão.
5. Confira estado, CPU, memória, uptime, identidade e versão RouterOS.
6. Em **Monitoramento**, confira os gráficos e peers WireGuard.
7. Em **Alertas**, confira incidentes abertos, reconhecidos e resolvidos.
8. Consulte [Diagnóstico rápido](./20_DIAGNOSTICO.md) se algo falhar.

As métricas históricas começam no primeiro polling após a migration; não existe
preenchimento retroativo. O teste de webhook exige um receptor HTTPS configurado
conforme [Alertas operacionais](./11_ALERTAS.md#entrega-por-webhook).

## Encerrar

Pressione `Ctrl+C` em cada um dos três terminais. Espere o poller informar que
foi encerrado antes de fechar a janela.
