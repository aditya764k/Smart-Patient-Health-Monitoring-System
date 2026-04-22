import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error, r2_score
import math


class VirtualSensorModel:
    def __init__(self):
        self.model = None
        self.rmse = 0.0
        self.r2 = 0.0
        self.feature_names = ["heart_rate", "spo2", "temperature", "activity", "age"]
        self.feature_importance = {}
        self._train()

    def _generate_training_data(self, n=500) -> pd.DataFrame:
        np.random.seed(42)
        ages = np.random.randint(30, 80, n)
        heart_rates = np.random.uniform(55, 105, n)
        spo2s = np.random.uniform(93, 100, n)
        temps = np.random.uniform(35.5, 39.0, n)
        activities = np.random.uniform(0, 10, n)

        # Real BP formula
        real_bp = (
            110
            + (heart_rates * 0.4)
            + (ages * 0.3)
            - (activities * 0.8)
            + np.random.normal(0, 3, n)
        )

        df = pd.DataFrame(
            {
                "heart_rate": heart_rates,
                "spo2": spo2s,
                "temperature": temps,
                "activity": activities,
                "age": ages,
                "real_bp": real_bp,
            }
        )
        return df

    def _train(self):
        df = self._generate_training_data(500)
        X = df[self.feature_names]
        y = df["real_bp"]

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )

        self.model = RandomForestRegressor(n_estimators=100, random_state=42)
        self.model.fit(X_train, y_train)

        y_pred = self.model.predict(X_test)
        self.rmse = math.sqrt(mean_squared_error(y_test, y_pred))
        self.r2 = r2_score(y_test, y_pred)

        importances = self.model.feature_importances_
        self.feature_importance = {
            name: round(float(imp), 4)
            for name, imp in zip(self.feature_names, importances)
        }

        print(f"[ML Model] Trained — RMSE: {self.rmse:.2f}, R²: {self.r2:.4f}")

    def predict(
        self,
        heart_rate: float,
        spo2: float,
        temperature: float,
        activity: float,
        age: int,
    ) -> float:
        if self.model is None:
            return 0.0
        features = pd.DataFrame(
            [[heart_rate, spo2, temperature, activity, age]],
            columns=self.feature_names
        )
        return float(self.model.predict(features)[0])

    def get_accuracy(self) -> dict:
        return {
            "rmse": round(self.rmse, 3),
            "r2": round(self.r2, 4),
            "training_samples": 500,
            "feature_importance": self.feature_importance,
        }
