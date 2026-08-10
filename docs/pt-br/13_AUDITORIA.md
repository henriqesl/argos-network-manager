# Histórico de auditoria

O ARGOS registra eventos de segurança e ações dos operadores na tabela
incremental `audit_events`. O registro é confirmado na mesma transação da
alteração correspondente, portanto uma ação revertida não gera um falso evento
de sucesso.

## Eventos registrados

| Evento | Descrição |
| --- | --- |
| `login_succeeded` | Um usuário iniciou uma sessão autenticada |
| `login_failed` | O login falhou por usuário desconhecido, conta inativa ou bloqueada, ou credenciais inválidas |
| `logout` | Uma sessão persistida foi revogada pelo logout |
| `user_created` | Um administrador criou uma conta |
| `user_updated` | Um administrador alterou uma conta ou redefiniu uma senha |
| `router_created` | Um administrador cadastrou um dispositivo RouterOS validado |
| `router_updated` | Um administrador alterou um roteador |
| `router_deactivated` | Um administrador desativou um roteador |
| `poll_requested` | Um operador ou administrador solicitou polling geral ou individual |

A coleta automática não gera auditoria em todos os ciclos. A auditoria cobre
ações humanas de segurança e controle; a telemetria contínua permanece no
estado operacional dos roteadores e workers.

## Campos do evento

Cada evento inclui:

- tipo estável e resultado de sucesso ou falha;
- ID, nome e papel do usuário responsável, quando disponíveis;
- endereço do par de rede observado diretamente pela API;
- tipo, ID e identificação opcional do alvo;
- metadados mínimos específicos da ação;
- data de criação no banco.

Nome e papel do usuário são copiados para manter o histórico legível mesmo se a
conta for renomeada ou removida. A chave estrangeira opcional usa
`ON DELETE SET NULL`.

Senhas, hashes, credenciais RouterOS criptografadas, headers de autorização,
valores CSRF e tokens de sessão nunca devem aparecer. O repositório rejeita
chaves de metadados associadas a credenciais, segredos, senhas ou tokens como
uma segunda camada de proteção.

## Acesso e filtros

Somente administradores podem abrir a área **Auditoria** ou chamar:

```text
GET /api/audit
```

O endpoint é somente leitura e aceita:

```text
offset
limit
event_type
outcome
actor_user_id
target_type
```

Os registros são ordenados do mais novo para o mais antigo. A página máxima tem
200 eventos; o frontend usa 25. Não existem endpoints para alterar ou excluir
eventos de auditoria.

## Endereço de origem

`source_ip` registra o par imediato visto pelo FastAPI e não confia em headers
de encaminhamento enviados pelo cliente. Atrás do Nginx incluído, esse valor
pode ser o endereço do container proxy. Preserve os endereços originais nos
logs do proxy TLS confiável até que a API tenha uma política explícita de proxy.

## Retenção e backup

A retenção automática ainda não foi implementada. O histórico cresce conforme
a atividade administrativa e as falhas de login. Monitore o tamanho do banco
SQLite e inclua `audit_events` nos backups normais.

Não apague registros manualmente como manutenção rotineira. Antes de qualquer
expurgo, defina período de retenção, procedimento de exportação e autorização.
Testes de restauração devem confirmar a preservação dos eventos e datas.
