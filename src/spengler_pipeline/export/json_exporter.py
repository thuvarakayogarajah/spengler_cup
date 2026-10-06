"""Schreibt Domain-Modelle als JSON. Nutzt pydantics eigene
JSON-Serialisierung statt manuellem dict-Bauen – Enums und
Optional-Felder werden dadurch automatisch korrekt (de)serialisiert."""

from __future__ import annotations

import json
import logging
from collections.abc import Sequence
from pathlib import Path

from pydantic import BaseModel

logger = logging.getLogger(__name__)


def export_models(models: Sequence[BaseModel], out_path: Path) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    records = [m.model_dump(mode="json") for m in models]
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(records, f, ensure_ascii=False, indent=2)
    logger.info("%d Datensätze nach %s exportiert", len(records), out_path)
    return out_path
