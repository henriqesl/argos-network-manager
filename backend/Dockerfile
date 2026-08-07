FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

RUN groupadd --system argos \
    && useradd --system --gid argos --home-dir /app argos \
    && mkdir -p /var/lib/argos /app/certs \
    && chown -R argos:argos /app /var/lib/argos

COPY --chown=argos:argos requirements.txt ./
RUN python -m pip install --upgrade pip \
    && python -m pip install -r requirements.txt

COPY --chown=argos:argos alembic.ini ./
COPY --chown=argos:argos migrations ./migrations
COPY --chown=argos:argos app ./app

USER argos

CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
