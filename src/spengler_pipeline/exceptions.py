"""Eigene Exception-Hierarchie der Pipeline.

Aufrufende Codes (CLI, spätere Spring-Boot-Integration via Subprocess
o.ä.) können so gezielt auf Datenqualitätsprobleme vs. Infrastruktur-
probleme reagieren, statt jede Exception gleich zu behandeln.
"""


class PipelineError(Exception):
    """Basisklasse für alle erwarteten Fehler der Pipeline."""


class ConfigError(PipelineError):
    """Das Column-Mapping oder die Rink-Konfiguration ist ungültig oder
    unvollständig."""


class DataValidationError(PipelineError):
    """Rohdaten entsprechen nicht dem erwarteten Schema (z.B. Pflichtfeld
    fehlt, unbekannter event_type, Koordinate ausserhalb der Eisfläche).
    Enthält, wie viele von wie vielen Zeilen betroffen waren."""

    def __init__(self, message: str, *, failed_rows: int, total_rows: int):
        super().__init__(message)
        self.failed_rows = failed_rows
        self.total_rows = total_rows
