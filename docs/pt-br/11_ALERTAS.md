# Alertas operacionais

O ARGOS deriva alertas dos resultados de polling aceitos. A avaliação e a
persistência do estado do roteador compartilham a mesma transação, portanto um
alerta nunca representa um resultado que não foi persistido.

## Condições

| Tipo | Gatilho padrão | Severidade | Resolução |
| --- | --- | --- | --- |
| `router_offline` | Falha na conexão RouterOS | Crítica | Próximo polling online |
| `polling_failures` | 3 pollings consecutivos com falha | Crítica | Próximo polling bem-sucedido |
| `cpu_high` | CPU igual ou superior a 85% | Aviso | Polling online abaixo de 85% |
| `memory_high` | Memória igual ou superior a 90% | Aviso | Polling online abaixo de 90% |
| `certificate_expiring` | Certificado expira em até 30 dias | Aviso | Validade ultrapassa o limite |
| `routeros_outdated` | Versão abaixo do mínimo configurado | Aviso | Versão atende ao mínimo |
| `wireguard_peer_inactive` | Peer habilitado sem handshake recente | Aviso | Todos os peers habilitados têm handshake recente |

Os limites usam `ALERT_CPU_THRESHOLD_PERCENT`,
`ALERT_MEMORY_THRESHOLD_PERCENT` e `ALERT_CONSECUTIVE_FAILURES_THRESHOLD`.
Certificados e versões usam `ALERT_CERTIFICATE_EXPIRY_DAYS` e
`ROUTEROS_MINIMUM_VERSION`. Alertas de recurso e conformidade não são
resolvidos durante uma falha de polling, pois a observação estaria desatualizada.

A validade é obtida do certificado usado pela mesma conexão API-SSL já
verificada com a CA e o IP de gerenciamento. O ARGOS nunca desativa a
verificação de certificado ou hostname para coletar esse dado.

`ROUTEROS_MINIMUM_VERSION` é uma política operacional. O administrador deve
alterá-la apenas depois de validar a versão desejada; o ARGOS não atualiza o
RouterOS automaticamente.

## Ciclo de vida

Um incidente começa como `open`. Operadores e administradores podem movê-lo
para `acknowledged`; novos pollings com a mesma falha atualizam o incidente sem
descartar o reconhecimento. Quando o gatilho desaparece, o poller muda o alerta
para `resolved`. Desativar o roteador também resolve seus alertas ativos.

Incidentes resolvidos permanecem disponíveis no histórico. Uma recorrência
cria outro incidente, enquanto o banco impede alertas ativos duplicados do
mesmo tipo para o mesmo roteador.

## API e acesso

`GET /api/alerts` aceita `status`, `alert_type`, `severity`, `router_id`,
`active_only`, `offset` e `limit`. Todos os usuários autenticados podem consultar.

`POST /api/alerts/{alert_id}/acknowledge` exige operador ou administrador e um
token CSRF válido. O reconhecimento é registrado na auditoria imutável como
`alert_acknowledged`.

## Entrega por webhook

O ARGOS pode enviar eventos de abertura e resolução para um webhook HTTPS. A
outbox persistente impede que falhas do receptor revertam o estado do roteador
ou bloqueiem a transação do polling.

A entrega fica desativada quando `ALERT_WEBHOOK_URL` está vazio. Para ativá-la,
configure os dois valores no ambiente da API e do poller:

```text
ALERT_WEBHOOK_URL=https://alerts.example.com/hooks/argos
ALERT_WEBHOOK_SECRET=substitua-por-um-segredo-longo-e-aleatorio
```

Em produção, a URL deve usar HTTPS. HTTP simples é aceito somente para localhost
em desenvolvimento ou teste. O poller entrega o evento; a API grava a outbox na
mesma transação da mudança do alerta.

As requisições usam `POST`, `Content-Type: application/json` e os headers:

```text
X-ARGOS-Delivery-ID: 42
X-ARGOS-Signature: sha256=<resumo hexadecimal>
```

A assinatura é o HMAC-SHA256 do corpo exato usando `ALERT_WEBHOOK_SECRET`. O
receptor deve verificá-la antes de interpretar o payload e usar o ID de entrega
como chave de idempotência. O corpo contém `event` (`alert.opened` ou
`alert.resolved`), `occurred_at` e uma representação não sensível do alerta.
Credenciais, endereços de gerenciamento, chaves e endpoints WireGuard nunca são
incluídos.

Falhas usam backoff exponencial limitado. Depois de
`ALERT_WEBHOOK_MAX_ATTEMPTS`, o registro muda para `dead`; respostas `2xx` o
marcam como `delivered`. Timeout, tamanho do lote e intervalo do worker usam
`ALERT_WEBHOOK_TIMEOUT_SECONDS`, `ALERT_WEBHOOK_BATCH_SIZE` e
`ALERT_WEBHOOK_TICK_SECONDS`.

E-mail e serviços de mensagem continuam como integrações futuras.
