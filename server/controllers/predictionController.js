// controllers/predictionController.js
import path from 'path';
import { spawn } from 'child_process';
import { fetchAQIHistoricalData } from '../services/aqiServices.js';
import { processPredictionOutput } from "../utils/aqi.js";
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const handlePrediction = async (req, res) => {
  const { location } = req.query || {};

  if (!location) {
    return res.status(400).json({ error: "Location parameter is required." });
  }

  try {
    const timeRange = 29;

    const inputData = await fetchAQIHistoricalData(timeRange, { location });

    if (!inputData || inputData.length === 0) {
      return res.status(404).json({ error: "No AQI data available for this location." });
    }

    // Prepare data for Python (header + rows)
    const headers = ['date', 'AQI', 'CO', 'NO', 'NO2', 'O3', 'SO2', 'PM2_5', 'PM10', 'NH3'];
    const formattedInputData = inputData.map(entry => [
      entry.date,
      entry.AQI,
      entry.CO,
      entry.NO,
      entry.NO2,
      entry.O3,
      entry.SO2,
      entry.PM2_5,
      entry.PM10,
      entry.NH3
    ]);
    formattedInputData.unshift(headers);

    // Python script path
    const scriptPath = path.join(__dirname, '../config/predict.py');
    console.log("Python script path:", scriptPath);

    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    const pythonProcess = spawn(pythonCmd, [scriptPath], { stdio: ['pipe', 'pipe', 'pipe'] });

    pythonProcess.on('error', (err) => {
      console.error("Failed to start python process:", err);
      return res.status(500).json({ error: "Failed to start prediction process", details: err.message });
    });

    const PY_TIMEOUT_MS = 60 * 1000;
    const killTimer = setTimeout(() => {
      try { pythonProcess.kill(); } catch (e) {}
    }, PY_TIMEOUT_MS);

    let output = '';
    let errorOutput = '';

    // Send JSON to Python stdin
    pythonProcess.stdin.write(JSON.stringify(formattedInputData));
    pythonProcess.stdin.end();

    pythonProcess.stdout.on('data', data => output += data.toString());
    pythonProcess.stderr.on('data', data => errorOutput += data.toString());

    pythonProcess.on('close', code => {
      clearTimeout(killTimer);

      if (code !== 0) {
        console.error("Python script failed. Code:", code);
        console.error("Python stderr:", errorOutput);
        return res.status(500).json({ error: "Prediction script failed", details: errorOutput || `exit code ${code}` });
      }

      try {
        // Parse JSON output safely
        const parsedOutput = JSON.parse(output);
        const processed = processPredictionOutput(parsedOutput);
        return res.json(processed);
      } catch (err) {
        console.error("Error parsing Python output:", err);
        console.error("Raw Python output:", output);
        return res.status(500).json({ error: "Invalid response from Python script", details: output });
      }
    });

  } catch (error) {
    console.error("Error fetching data:", error);
    return res.status(500).json({ error: "Error fetching AQI data", details: error?.message || String(error) });
  }
};
