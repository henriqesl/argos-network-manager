from dataclasses import dataclass
from datetime import datetime
from math import ceil

from app.models.observability import RouterMetricSample
from app.services.routeros import WireGuardPeerSnapshot


@dataclass(frozen=True, slots=True)
class WireGuardSummary:
    peer_count: int
    active_peer_count: int
    rx_bytes: int
    tx_bytes: int


def is_wireguard_peer_active(
    *, disabled: bool, last_handshake_seconds: int | None, threshold: int
) -> bool:
    return (
        not disabled
        and last_handshake_seconds is not None
        and last_handshake_seconds <= threshold
    )


def summarize_wireguard_peers(
    peers: tuple[WireGuardPeerSnapshot, ...], *, active_threshold: int
) -> WireGuardSummary:
    enabled = [peer for peer in peers if not peer.disabled]
    return WireGuardSummary(
        peer_count=len(enabled),
        active_peer_count=sum(
            is_wireguard_peer_active(
                disabled=peer.disabled,
                last_handshake_seconds=peer.last_handshake_seconds,
                threshold=active_threshold,
            )
            for peer in enabled
        ),
        rx_bytes=sum(peer.rx_bytes for peer in enabled),
        tx_bytes=sum(peer.tx_bytes for peer in enabled),
    )


def _average(values: list[float | int | None]) -> float | None:
    present = [float(value) for value in values if value is not None]
    return round(sum(present) / len(present), 2) if present else None


def downsample_metric_samples(
    samples: list[RouterMetricSample], *, max_points: int
) -> list[dict[str, object]]:
    """Aggregate ordered samples into a bounded number of chart points."""

    if not samples:
        return []

    bucket_size = max(1, ceil(len(samples) / max_points))
    points: list[dict[str, object]] = []
    for start in range(0, len(samples), bucket_size):
        bucket = samples[start : start + bucket_size]
        online_count = sum(sample.status == "online" for sample in bucket)
        latest = bucket[-1]
        points.append(
            {
                "collected_at": latest.collected_at,
                "availability_percent": round(
                    online_count / len(bucket) * 100, 2
                ),
                "cpu_usage_percent": _average(
                    [sample.cpu_usage_percent for sample in bucket]
                ),
                "memory_usage_percent": _average(
                    [sample.memory_usage_percent for sample in bucket]
                ),
                "uptime_seconds": latest.uptime_seconds,
                "poll_duration_ms": _average(
                    [sample.poll_duration_ms for sample in bucket]
                ),
                "wireguard_peer_count": latest.wireguard_peer_count,
                "wireguard_active_peer_count": (
                    latest.wireguard_active_peer_count
                ),
                "wireguard_rx_bytes": latest.wireguard_rx_bytes,
                "wireguard_tx_bytes": latest.wireguard_tx_bytes,
            }
        )
    return points
