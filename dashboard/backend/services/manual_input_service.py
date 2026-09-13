from threading import Lock
from typing import Dict, Optional


class ManualInputService:
    def __init__(self):
        self._lock = Lock()
        self._manual_values: Optional[Dict] = None
        self._manual_mode = False

    def set_manual_mode(self, enabled: bool) -> None:
        with self._lock:
            self._manual_mode = enabled

    def is_manual_mode_enabled(self) -> bool:
        with self._lock:
            return self._manual_mode

    def set_manual_values(self, values: Dict) -> None:
        with self._lock:
            self._manual_values = values

    def get_manual_values(self) -> Optional[Dict]:
        with self._lock:
            return dict(self._manual_values) if self._manual_values else None

    def clear(self) -> None:
        with self._lock:
            self._manual_values = None
