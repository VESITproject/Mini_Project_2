import axios from 'axios';

// Function to fetch latitude and longitude using OpenStreetMap's Nominatim API
export async function getCoordinatesFromOSM(location) {
  const endpoint = "https://nominatim.openstreetmap.org/search";

  const client = axios.create({
    timeout: 30000, // Increased timeout to 30 seconds
    headers: {
      "User-Agent": "AQMS-App/1.0 (support@example.com)", // Required by OSM
      Accept: "application/json"
    }
  });

  let attempts = 0;
  while (attempts < 3) {
    try {
      const response = await client.get(endpoint, {
        params: {
          q: location,
          format: "json",
          addressdetails: 1,
          limit: 1
        }
      });

      if (response.data.length > 0) {
        const { lat, lon } = response.data[0];
        console.log(`📍 Coordinates found: ${lat}, ${lon}`);
        return { lat, lon };
      } else {
        throw new Error("No location results found");
      }

    } catch (error) {
      attempts++;
      console.warn(`⚠️ Attempt ${attempts} to fetch coordinates failed:`, error.message);
      if (attempts >= 3) {
        console.error("❌ Failed to geocode location after 3 attempts");
        throw new Error("Failed to geocode location");
      }
      // Wait 1 second before retry
      await new Promise(res => setTimeout(res, 1000));
    }
  }
}

// Example usage
getCoordinatesFromOSM('Mumbai');

export const unixToDateTime = (unixTimestamp) => {
  const date = new Date(unixTimestamp * 1000);
  return date.toISOString().replace('T', ' ').split('.')[0]; // Format: "YYYY-MM-DD HH:mm:ss"
};

export const getUnixRange = (durationInDays) => {
  const now = Math.floor(Date.now() / 1000); // Current timestamp in seconds
  const past = now - durationInDays * 24 * 60 * 60; // Subtract days in seconds
  return { start: past, end: now };
};

export const processPredictionOutput = (output) => {
  // Ensure output is an array
  if (!Array.isArray(output)) {
    console.error("Invalid prediction output:", output);
    return []; // return empty array instead of crashing
  }

  const headers = ['CO', 'NO', 'NO2', 'O3', 'SO2', 'PM2_5', 'PM10', 'NH3', 'AQI'];

  // Generate dates from today + 1 to today + 7
  const today = new Date();
  const dateRange = [];
  for (let i = 1; i <= 7; i++) {
    const nextDate = new Date(today);
    nextDate.setDate(today.getDate() + i);
    dateRange.push(nextDate.toISOString().split('T')[0]); // YYYY-MM-DD
  }

  return output.map((row, index) => {
    const rowData = {};
    headers.forEach((header, headerIndex) => {
      rowData[header] = Array.isArray(row) ? row[headerIndex] : null;
    });
    rowData["date"] = dateRange[index] || "";
    return rowData;
  });
};
