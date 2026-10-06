.PHONY: install test lint typecheck run clean

install:
	pip install -e ".[dev]"

test:
	pytest

lint:
	ruff check src/ tests/

typecheck:
	mypy src/

check: lint typecheck test

run:
	spengler-pipeline

clean:
	find . -type d -name "__pycache__" -exec rm -rf {} + 2>/dev/null || true
	rm -rf .pytest_cache .ruff_cache .mypy_cache .coverage htmlcov
