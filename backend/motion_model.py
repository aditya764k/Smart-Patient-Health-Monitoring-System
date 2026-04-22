import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier

class MotionStateModel:
    def __init__(self):
        self.model = None
        self.states = ["RESTING", "SITTING", "ACTIVE", "FALL"]
        self.feature_names = ["x_mean", "x_var", "y_mean", "y_var", "z_mean", "z_var"]
        self._train()

    def _generate_training_data(self, n=1000):
        np.random.seed(42)
        X = []
        y = []
        
        for _ in range(n):
            state_idx = np.random.randint(0, 4)
            state = self.states[state_idx]
            
            # Generate 10 readings window
            if state == "RESTING":
                x = np.random.normal(0, 0.02, 10)
                y_val = np.random.normal(0, 0.02, 10)
                z = np.random.normal(1, 0.02, 10)
            elif state == "SITTING":
                x = np.random.normal(0.2, 0.1, 10)
                y_val = np.random.normal(0.1, 0.1, 10)
                z = np.random.normal(0.9, 0.1, 10)
            elif state == "ACTIVE":
                x = np.random.normal(0.5, 0.4, 10)
                y_val = np.random.normal(0.3, 0.4, 10)
                z = np.random.normal(0.8, 0.5, 10)
            elif state == "FALL":
                x = np.concatenate([np.random.normal(0, 0.02, 5), np.random.normal(3, 0.5, 2), np.random.normal(0, 0.05, 3)])
                y_val = np.concatenate([np.random.normal(0, 0.02, 5), np.random.normal(3, 0.5, 2), np.random.normal(1, 0.05, 3)])
                z = np.concatenate([np.random.normal(1, 0.02, 5), np.random.normal(0, 0.5, 2), np.random.normal(0, 0.05, 3)])
            
            features = [
                np.mean(x), np.var(x),
                np.mean(y_val), np.var(y_val),
                np.mean(z), np.var(z)
            ]
            X.append(features)
            y.append(state)
            
        return pd.DataFrame(X, columns=self.feature_names), pd.Series(y)

    def _train(self):
        X, y = self._generate_training_data(1000)
        self.model = RandomForestClassifier(n_estimators=50, random_state=42)
        self.model.fit(X, y)
        print("[ML Model] MotionStateModel Trained")

    def predict(self, window_x, window_y, window_z):
        if self.model is None or len(window_x) == 0:
            return "RESTING"
        features = pd.DataFrame([[
            np.mean(window_x), np.var(window_x),
            np.mean(window_y), np.var(window_y),
            np.mean(window_z), np.var(window_z)
        ]], columns=self.feature_names)
        return self.model.predict(features)[0]
