# Histórico de métricas e telemetria WireGuard

O ARGOS armazena uma amostra imutável para cada resultado de polling aceito,
inclusive falhas. Isso permite analisar tendências e disponibilidade sem
substituir os campos que representam o estado atual do roteador.

## Métricas armazenadas

Cada amostra contém data da coleta, estado do roteador, uso de CPU e memória,
uptime, duração do polling e contadores agregados do WireGuard quando
disponíveis. O poller remove amostras mais antigas que
`METRICS_RETENTION_DAYS`. O padrão é 30 dias.

A API retorna no máximo `METRICS_MAX_CHART_POINTS` pontos agregados. Os períodos
aceitos são `1h`, `24h`, `7d` e `30d`:

```text
GET /api/monitoring/routers/{router_id}/metrics?range=24h
```

Todos os usuários autenticados podem consultar o histórico.

## Peers WireGuard

O ARGOS lê `/interface/wireguard/peers` na mesma sessão RouterOS API-SSL usada
pelo polling regular. O usuário da API precisa da política documentada
`read,api`.

Somente valores operacionais são mantidos: nome de exibição, interface, estado
desabilitado, idade do handshake e contadores RX/TX. Chaves públicas,
preshared keys, endereços permitidos e endpoints atuais nunca são persistidos
ou retornados ao frontend.

Um peer habilitado está ativo quando o handshake mais recente não ultrapassa
`WIREGUARD_ACTIVE_HANDSHAKE_SECONDS`, cujo padrão é 180 segundos. Se pelo menos
um peer habilitado estiver inativo, o ARGOS abre o aviso
`wireguard_peer_inactive`.

```text
GET /api/monitoring/routers/{router_id}/wireguard
```

A telemetria WireGuard é opcional. Um dispositivo sem WireGuard, um RouterOS
antigo ou um usuário sem acesso não derruba o polling inteiro; a resposta apenas
informa que essa telemetria está indisponível.

