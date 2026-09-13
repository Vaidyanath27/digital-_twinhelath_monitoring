import os
from typing import Dict, Optional

import pandas as pd


class DatasetService:
    def __init__(self, excel_path: Optional[str] = None):
        self.excel_path = excel_path or os.path.join(
            os.path.dirname(os.path.dirname(__file__)),
            'patients_data_with_alerts.xlsx',
        )
        self._rows = []
        self._current_index = 0
        self._load_rows()

    def _load_rows(self) -> None:
        print(f"[DatasetService] Loading Excel file from: {self.excel_path}")
        if not os.path.exists(self.excel_path):
            print(f"[DatasetService] Excel file not found at: {self.excel_path}")
            self._rows = []
            return

        try:
            df = pd.read_excel(self.excel_path, engine='openpyxl')
            self._rows = df.to_dict(orient='records')
            print(f"[DatasetService] Loaded {len(self._rows)} rows from dataset successfully.")
        except Exception as e:
            print(f"[DatasetService] Failed to load Excel file: {e}")
            self._rows = []

    def get_next_row(self) -> Optional[Dict]:
        if not self._rows:
            return None

        row = self._rows[self._current_index]
        self._current_index = (self._current_index + 1) % len(self._rows)
        return row

    def reset(self) -> None:
        self._current_index = 0
