import pandas as pd
import numpy as np
import sys
import json
from sklearn.preprocessing import MinMaxScaler
from tensorflow.keras.models import load_model

def preprocess_data(df):
    # Use only relevant features
    features = ['CO', 'NO', 'NO2', 'O3', 'SO2', 'PM2_5', 'PM10', 'NH3', 'AQI']
    df = df[features]
    return df

def predict_air_quality(processed_data, model, scaler):
    scaled_data = scaler.transform(processed_data)
    scaled_data = scaled_data.reshape(1, 30, 9)  # 30 days, 9 features

    predictions = model.predict(scaled_data, verbose=0)
    predictions = predictions.reshape(7, 9)  # next 7 days
    predictions = scaler.inverse_transform(predictions)

    return predictions

def main(input_data, model):
    headers = input_data[0]
    rows = input_data[1:]
    df = pd.DataFrame(rows, columns=headers)

    processed_data = preprocess_data(df)

    if len(processed_data) < 30:
        raise ValueError("Insufficient data: Expected at least 30 days of history.")

    # Take last 30 days for LSTM
    processed_data = processed_data[-30:]

    # Scale features
    scaler = MinMaxScaler()
    scaler.fit(processed_data)

    predictions = predict_air_quality(processed_data, model, scaler)
    
    # Convert predictions to list and output as JSON
    return predictions.tolist()

if __name__ == "__main__":
    try:
        # Load trained LSTM model
        model_path = r'F:\Mini_Project_2-main\server\config\prediction.h5'
        model = load_model(model_path)

        # Read JSON input from stdin
        input_data = json.loads(sys.stdin.read())

        # Run prediction
        predicted_air_quality = main(input_data, model)

        # Print only JSON (no debug logs)
        print(json.dumps(predicted_air_quality))
        sys.stdout.flush()

    except Exception as e:
        # Always output valid JSON for errors
        print(json.dumps({"error": str(e)}))
        sys.stdout.flush()
