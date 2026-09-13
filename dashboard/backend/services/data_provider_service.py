from typing import Dict, Optional

from services.dataset_service import DatasetService
from services.manual_input_service import ManualInputService


class DataProviderService:
    def __init__(self, dataset_service: DatasetService, manual_input_service: ManualInputService):
        self.dataset_service = dataset_service
        self.manual_input_service = manual_input_service

    def get_live_data(self) -> Dict:
        if self.manual_input_service.is_manual_mode_enabled():
            manual_values = self.manual_input_service.get_manual_values()
            if manual_values:
                payload = dict(manual_values)
                payload['source'] = 'manual'
                return payload

        dataset_row = self.dataset_service.get_next_row()
        if dataset_row:
            payload = self._normalize_dataset_row(dataset_row)
            payload['source'] = 'dataset'
            return payload

        return {
            'HeartRate': 72,
            'SpO2': 98,
            'BodyTemperature': 36.7,
            'BloodPressure': '120/80',
            'Humidity': 45,
            'AirQualityIndex': 70,
            'ECGValue': 0.0,
            'Prediction': 'Normal',
            'Recommendation': 'All vitals are within normal range.',
            'source': 'dataset',
        }

    def _normalize_dataset_row(self, row: Dict) -> Dict:
        systolic = row.get('Systolic Blood Pressure (mmHg)', 120)
        diastolic = row.get('Diastolic Blood Pressure (mmHg)', 80)
        return {
            'HeartRate': int(row.get('Heart Rate', 72)),
            'SpO2': int(row.get('SpO2', 98)),
            'BodyTemperature': float(row.get('Body Temperature (°C)', 36.7)),
            'BloodPressure': f"{int(systolic)}/{int(diastolic)}",
            'Humidity': int(row.get('Humidity', 45)) if 'Humidity' in row else 45,
            'AirQualityIndex': int(row.get('Air Quality Index', 70)) if 'Air Quality Index' in row else 70,
            'ECGValue': float(row.get('ECG Value', 0.0)) if 'ECG Value' in row else 0.0,
            'Prediction': row.get('Predicted Disease', 'Normal'),
            'Recommendation': 'Dataset simulation active.',
        }
