// services/aqiServices.js
import axios from "axios";
import axiosRetry from "axios-retry";
import https from "https";
import { getCoordinatesFromOSM, getUnixRange } from '../utils/aqi.js';


// Axios client
const client = axios.create({
  timeout: 60000, // 60 seconds: increased to avoid timeouts for bigger chunks
  httpsAgent: new https.Agent({ keepAlive: false }), // avoid stale socket reuse; ok for moderate rate
  headers: {
    Accept: "application/json",
    "User-Agent": "aqi-service/1.0"
  }
});

// axios-retry with timeout-reset on each retry
axiosRetry(client, {
  retries: 3,
  retryDelay: axiosRetry.exponentialDelay,
  shouldResetTimeout: true,
  retryCondition: (error) =>
    axiosRetry.isNetworkOrIdempotentRequestError(error) ||
    error.code === "ECONNRESET" ||
    error.code === "ECONNABORTED"
});

// aggregate hourly -> daily
export const aggregateToDailyData = (data = [], latitude, longitude) => {
  const groupedData = {};

  data.forEach((item) => {
    const date = new Date(item.dt * 1000).toISOString().split("T")[0];
    if (!groupedData[date]) {
      groupedData[date] = {
        count: 0,
        AQI: 0, CO: 0, NO: 0, NO2: 0, O3: 0, SO2: 0,
        PM2_5: 0, PM10: 0, NH3: 0
      };
    }

    groupedData[date].count++;
    groupedData[date].AQI += item.main?.aqi || 0;
    groupedData[date].CO += item.components?.co || 0;
    groupedData[date].NO += item.components?.no || 0;
    groupedData[date].NO2 += item.components?.no2 || 0;
    groupedData[date].O3 += item.components?.o3 || 0;
    groupedData[date].SO2 += item.components?.so2 || 0;
    groupedData[date].PM2_5 += item.components?.pm2_5 || 0;
    groupedData[date].PM10 += item.components?.pm10 || 0;
    groupedData[date].NH3 += item.components?.nh3 || 0;
  });

  return Object.keys(groupedData).map((date) => {
    const d = groupedData[date];
    const c = Math.max(d.count, 1);
    return {
      date,
      AQI: d.AQI / c,
      CO: d.CO / c,
      NO: d.NO / c,
      NO2: d.NO2 / c,
      O3: d.O3 / c,
      SO2: d.SO2 / c,
      PM2_5: d.PM2_5 / c,
      PM10: d.PM10 / c,
      NH3: d.NH3 / c,
      latitude,
      longitude
    };
  });
};

// fetch AQI history with chunking & retries
export const fetchAQIHistoricalData = async (days, { location, latitude, longitude }) => {
  try {
    let coords;
    if (location) {
      coords = await getCoordinatesFromOSM(location);
      if (!coords) throw new Error("Failed to geocode location");
    } else if (latitude && longitude) {
      coords = { lat: Number(latitude), lon: Number(longitude) };
    } else {
      throw new Error("Either location or coordinates must be provided");
    }

    const { start, end } = getUnixRange(days);
    console.log(`📍 Location: ${location || "coords provided"}`);
    console.log(`🌍 Lat: ${coords.lat}, Lon: ${coords.lon}`);
    console.log(`📆 Range (seconds): ${start} -> ${end}`);

    // choose chunk size: smaller if days large
    const chunkSize = days > 14 ? 3 * 24 * 3600 : 7 * 24 * 3600; // 3 days if >14 else 7 days
    let allData = [];

    for (let s = start; s < end; s += chunkSize) {
      const chunkEnd = Math.min(s + chunkSize - 1, end);

      console.log(`Fetching chunk: ${s} -> ${chunkEnd} (chunkSize ${chunkSize}s)`);

      const res = await client.get("https://api.openweathermap.org/data/2.5/air_pollution/history", {
        params: {
          lat: coords.lat,
          lon: coords.lon,
          start: s,
          end: chunkEnd,
          appid: process.env.OPENWEATHER_API_KEY || "d79463e5057c72a90084c7fa379fc999"
        },
        timeout: 60000 // 60s per chunk
      });

      if (res.data?.list?.length) {
        allData.push(...res.data.list);
      } else {
        console.warn("⚠️ No data returned for this chunk (may be empty or outside dataset)");
      }
    }

    console.log("✅ All chunks fetched, total hourly points:", allData.length);
    const dailyData = aggregateToDailyData(allData, coords.lat, coords.lon);
    return dailyData;

  } catch (error) {
    console.error("❌ Error fetching AQI data:", error.code || error.message);
    if (error.response) {
      console.error("Response status:", error.response.status, "data:", error.response.data);
    }
    throw error;
  }
};
