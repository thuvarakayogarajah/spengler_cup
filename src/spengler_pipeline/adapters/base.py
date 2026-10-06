"""Abstrakte Schnittstelle fuer Datenquellen.

Die Pipeline kennt nur dieses Protocol, nicht CSV/Pandas konkret. Liefern
die Organisatoren spaeter z.B. eine REST-API, schreibt man eine neue Klasse,
die EventSource/PlayerSource erfuellt – services/ und domain/ bleiben gleich.
"""

from __future__ import annotations

from typing import Protocol

from spengler_pipeline.domain.models import Player, RawEvent


class EventSource(Protocol):
    def load_events(self) -> list[RawEvent]: ...


class PlayerSource(Protocol):
    def load_players(self) -> list[Player]: ...
