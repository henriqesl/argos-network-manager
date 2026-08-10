from datetime import datetime

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.observability import RouterMetricSample, WireGuardPeerState
from app.services.routeros import WireGuardPeerSnapshot


class ObservabilityRepository:
    """Persist and query historical metrics and current peer state."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def add_metric_sample(
        self,
        *,
        router_id: int,
        collected_at: datetime,
        status: str,
        cpu_usage_percent: float | None,
        memory_usage_percent: float | None,
        uptime_seconds: int | None,
        poll_duration_ms: int,
        wireguard_peer_count: int | None,
        wireguard_active_peer_count: int | None,
        wireguard_rx_bytes: int | None,
        wireguard_tx_bytes: int | None,
    ) -> RouterMetricSample:
        sample = RouterMetricSample(
            router_id=router_id,
            collected_at=collected_at,
            status=status,
            cpu_usage_percent=cpu_usage_percent,
            memory_usage_percent=memory_usage_percent,
            uptime_seconds=uptime_seconds,
            poll_duration_ms=poll_duration_ms,
            wireguard_peer_count=wireguard_peer_count,
            wireguard_active_peer_count=wireguard_active_peer_count,
            wireguard_rx_bytes=wireguard_rx_bytes,
            wireguard_tx_bytes=wireguard_tx_bytes,
        )
        self._session.add(sample)
        await self._session.flush()
        return sample

    async def list_metric_samples(
        self,
        *,
        router_id: int,
        since: datetime,
    ) -> list[RouterMetricSample]:
        result = await self._session.scalars(
            select(RouterMetricSample)
            .where(
                RouterMetricSample.router_id == router_id,
                RouterMetricSample.collected_at >= since,
            )
            .order_by(RouterMetricSample.collected_at, RouterMetricSample.id)
        )
        return list(result)

    async def prune_metric_samples(self, *, before: datetime) -> int:
        result = await self._session.execute(
            delete(RouterMetricSample).where(
                RouterMetricSample.collected_at < before
            )
        )
        return int(result.rowcount or 0)

    async def replace_wireguard_peers(
        self,
        *,
        router_id: int,
        peers: tuple[WireGuardPeerSnapshot, ...],
        collected_at: datetime,
    ) -> None:
        result = await self._session.scalars(
            select(WireGuardPeerState).where(
                WireGuardPeerState.router_id == router_id
            )
        )
        existing = {peer.peer_reference: peer for peer in result}
        current_references: set[str] = set()

        for snapshot in peers:
            current_references.add(snapshot.peer_reference)
            peer = existing.get(snapshot.peer_reference)
            if peer is None:
                peer = WireGuardPeerState(
                    router_id=router_id,
                    peer_reference=snapshot.peer_reference,
                    display_name=snapshot.display_name,
                    collected_at=collected_at,
                )
                self._session.add(peer)
            peer.display_name = snapshot.display_name
            peer.interface_name = snapshot.interface_name
            peer.disabled = snapshot.disabled
            peer.last_handshake_seconds = snapshot.last_handshake_seconds
            peer.rx_bytes = snapshot.rx_bytes
            peer.tx_bytes = snapshot.tx_bytes
            peer.collected_at = collected_at

        stale_references = set(existing) - current_references
        if stale_references:
            await self._session.execute(
                delete(WireGuardPeerState).where(
                    WireGuardPeerState.router_id == router_id,
                    WireGuardPeerState.peer_reference.in_(stale_references),
                )
            )
        await self._session.flush()

    async def list_wireguard_peers(
        self, *, router_id: int
    ) -> list[WireGuardPeerState]:
        result = await self._session.scalars(
            select(WireGuardPeerState)
            .where(WireGuardPeerState.router_id == router_id)
            .order_by(
                WireGuardPeerState.disabled,
                WireGuardPeerState.display_name,
            )
        )
        return list(result)
