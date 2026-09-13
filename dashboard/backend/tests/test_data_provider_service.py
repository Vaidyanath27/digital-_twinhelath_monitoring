import os
import tempfile
import unittest

import pandas as pd

from services.dataset_service import DatasetService
from services.manual_input_service import ManualInputService
from services.data_provider_service import DataProviderService


class DataProviderServiceTests(unittest.TestCase):
    def setUp(self):
        with tempfile.NamedTemporaryFile(suffix='.xlsx', delete=False) as tmp:
            self.excel_path = tmp.name

        df = pd.DataFrame([
            {
                'Heart Rate': 72,
                'SpO2': 98,
                'Body Temperature (°C)': 36.7,
                'Systolic Blood Pressure (mmHg)': 118,
                'Diastolic Blood Pressure (mmHg)': 78,
                'Predicted Disease': 'Normal',
            }
        ])
        df.to_excel(self.excel_path, index=False)

        self.dataset_service = DatasetService(self.excel_path)
        self.manual_input_service = ManualInputService()
        self.provider = DataProviderService(self.dataset_service, self.manual_input_service)

    def tearDown(self):
        if os.path.exists(self.excel_path):
            os.remove(self.excel_path)

    def test_manual_mode_prefers_manual_values(self):
        manual_values = {
            'HeartRate': 80,
            'SpO2': 97,
            'Prediction': 'Manual Entry',
            'Recommendation': 'Reviewed manually',
        }
        self.manual_input_service.set_manual_mode(True)
        self.manual_input_service.set_manual_values(manual_values)

        result = self.provider.get_live_data()

        self.assertEqual(result['HeartRate'], 80)
        self.assertEqual(result['SpO2'], 97)
        self.assertEqual(result['source'], 'manual')

    def test_manual_mode_falls_back_to_dataset_when_manual_missing(self):
        self.manual_input_service.set_manual_mode(True)
        self.manual_input_service.clear()

        result = self.provider.get_live_data()

        self.assertEqual(result['HeartRate'], 72)
        self.assertEqual(result['source'], 'dataset')


if __name__ == '__main__':
    unittest.main()
