# Conclusão do MVP do ARGOS

O MVP do ARGOS está completo quando um operador confiável consegue implantar a
aplicação, autenticar-se, cadastrar dispositivos RouterOS pela rede privada de
gerenciamento, monitorar a frota e agir sobre o estado operacional persistido.

## Escopo incluído

- Serviços reproduzíveis de API, poller, frontend e migrations
- Cadastro validado pela API-SSL do RouterOS
- Verificação obrigatória de CA e hostname, sem fallback para API simples
- Credenciais RouterOS criptografadas e endereçamento restrito
- Polling agendado e solicitado, com leases, backoff e heartbeat do worker
- Inventário de CPU, memória, uptime, identidade, modelo e versão RouterOS
- Coleta da validade do certificado pela conexão API-SSL verificada
- Ciclo de alertas de roteador, recursos, polling e conformidade
- Perfis de visualizador, operador e administrador
- Sessões revogáveis, proteção CSRF e bloqueio de login
- Histórico imutável de segurança e operação
- Interface PT-BR e inglês para desktop e dispositivos móveis
- Backup online do SQLite e scripts de validação de produção

## Aceitação automatizada

Pull requests e atualizações de branches protegidas validam:

1. Testes do backend e compatibilidade de upgrade/downgrade do Alembic.
2. Testes do frontend, auditoria de dependências, lint e build de produção.
3. Jornadas autenticadas no Chromium para desktop e dispositivos móveis.
4. Configuração do Docker Compose e imagens de produção.

As jornadas usam banco SQLite isolado e administrador exclusivo de teste. Elas
cobrem autenticação inválida e válida, navegação protegida, auditoria, alertas,
troca de idioma, logout e detecção de overflow horizontal.

## Aceitação com dispositivo real

O teste real também exige rota WireGuard, API-SSL na porta TCP 8729, certificado
assinado pela CA configurada com o IP de gerenciamento no SAN, usuário RouterOS
restrito e regra de firewall correspondente.

A suíte automatizada não substitui esse teste específico de rede. Use o
[checklist de cadastro](./!_03_CADASTRO_MIKROTIK.md) e
`scripts/check-runtime.ps1` no ambiente de destino.

## Melhorias futuras

Gráficos históricos, webhooks assinados e telemetria segura de peers WireGuard
já fazem parte da evolução pós-MVP. Permanecem como melhorias futuras:

- Entrega de alertas por e-mail e serviços de mensagem
- Relatórios históricos exportáveis
- PostgreSQL e múltiplos pollers quando a carga justificar
- Alta disponibilidade e implantação com múltiplos nós
- SSO, provedores de identidade externos e autenticação multifator
- Retenção automática de auditoria e alertas
- Gerenciamento externo de segredos
- Atualização controlada do RouterOS
- Organizações multi-tenant e outros fabricantes de rede
