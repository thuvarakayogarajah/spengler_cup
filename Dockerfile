FROM python:3.12-slim

WORKDIR /app

COPY pyproject.toml README.md ./
COPY src/ ./src/
COPY config/ ./config/

RUN pip install --no-cache-dir .

# Daten werden beim Start gemountet: docker run -v "$(pwd)/data:/app/data" ...
ENTRYPOINT ["spengler-pipeline"]
