# Autenticação e controle de acesso

O ARGOS usa sessões persistentes e revogáveis no navegador. Não existem
credenciais padrão, e os tokens de sessão não são armazenados no
`localStorage`.

## Criar o primeiro administrador

Depois de aplicar as migrations, execute o comando em um terminal confiável:

```powershell
cd backend
python -m alembic upgrade head
python -m app.commands.create_admin --username admin --display-name "Administrador ARGOS"
```

Com Docker Compose:

```powershell
docker compose up --build -d
docker compose exec api python -m app.commands.create_admin --username admin --display-name "Administrador ARGOS"
```

O comando solicita duas vezes uma senha de 12 a 128 caracteres. Ele não recebe
a senha por argumento, não mostra a senha e não cria uma conta padrão. Execute-o
somente em um host confiável ou dentro do container da API.

Depois do login, administradores gerenciam as contas em **Configurações >
Contas e permissões**.

## Matriz de permissões

| Capacidade | Visualizador | Operador | Administrador |
| --- | :---: | :---: | :---: |
| Visualizar dashboard e métricas | Sim | Sim | Sim |
| Visualizar monitoramento e configurações | Sim | Sim | Sim |
| Solicitar polling geral ou individual | Não | Sim | Sim |
| Cadastrar, editar ou desativar roteadores | Não | Não | Sim |
| Criar e gerenciar contas | Não | Não | Sim |

O backend aplica todas as permissões. Ocultar um controle no frontend é apenas
uma decisão de interface e não constitui a barreira de autorização.

## Segurança das sessões

- As senhas usam hash Argon2id por meio do `pwdlib`.
- O login cria um cookie de sessão opaco e criptograficamente aleatório.
- Somente o hash SHA-256 de cada token de sessão é persistido.
- O cookie de sessão usa `HttpOnly` e `SameSite=Strict`.
- Requisições que alteram estado exigem cookie CSRF e o header
  `X-CSRF-Token` correspondente.
- As sessões possuem limites configuráveis de inatividade e duração absoluta.
- Logout, redefinição de senha e desativação da conta revogam as sessões.
- Falhas repetidas de login bloqueiam temporariamente a conta.
- Os erros de login não revelam se o usuário existe ou está inativo.

Frontend e API devem compartilhar a mesma origem. Por isso, tanto o Vite em
desenvolvimento quanto o Nginx em produção encaminham `/api` para o backend.

## Checklist de produção

1. Termine o TLS antes de as requisições chegarem ao frontend do ARGOS.
2. Configure `ARGOS_SESSION_COOKIE_SECURE=true` no ambiente Docker.
3. Restrinja `ARGOS_CORS_ORIGINS` à origem HTTPS exata.
4. Restrinja o acesso direto à porta da API com regras de firewall.
5. Mantenha o tráfego de gerenciamento do ARGOS e RouterOS na rede WireGuard.
6. Mantenha `.env`, banco SQLite e backups fora do controle de versão.
7. Guarde apenas o certificado público da CA RouterOS em `backend/certs`.
8. Crie contas nominais em vez de compartilhar credenciais administrativas.
9. Use uma conta administrativa somente para tarefas administrativas.
10. Faça backups e teste a restauração regularmente.

`SESSION_COOKIE_SECURE=false` existe apenas para desenvolvimento local por
HTTP. Cookies seguros não são enviados por conexões HTTP simples.

## Verificação do ambiente

Com o Compose em execução, rode:

```powershell
.\scripts\check-runtime.ps1 -Username admin
```

O script solicita a senha de forma segura, verifica frontend, acesso
autenticado à API e estado do poller e encerra a sessão temporária.

## Recuperação de conta

Um administrador pode redefinir a senha de outra conta nas Configurações. Se
todas as credenciais administrativas forem perdidas, use o acesso confiável ao
host para criar outro administrador com um nome diferente. Entre com essa conta
de recuperação e redefina ou desative as contas inacessíveis. O comando de
criação não sobrescreve usuários existentes.

Os eventos operacionais e de segurança estão disponíveis para administradores
na área Auditoria. Consulte [Histórico de auditoria](./13_AUDITORIA.md).
