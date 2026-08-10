from fastapi import Request


def get_request_source_ip(request: Request) -> str | None:
    """Return the immediate request peer without trusting spoofable headers."""

    return request.client.host if request.client else None
