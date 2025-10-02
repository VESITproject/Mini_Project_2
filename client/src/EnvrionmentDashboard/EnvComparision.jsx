import React from 'react';
import {
  Box, Typography, Grid, Card, CardContent, Chip, LinearProgress, CircularProgress
} from '@mui/material';
import {
  Thermostat, Air, Visibility, Opacity, Speed, WbSunny
} from '@mui/icons-material';

// Helper functions and color palettes can be moved to a separate utils.js file later
// For now, we'll keep them here for simplicity.

const chartColors = [
  "rgb(15, 238, 238)", "rgb(255, 99, 132)", "rgb(53, 162, 235)",
  "rgb(255, 206, 86)", "rgb(75, 192, 192)", "rgb(153, 102, 255)",
  "rgb(255, 159, 64)", "rgb(231, 233, 237)",
];

const getAqiInfoFromScale = (aqi) => {
  if (aqi === null || aqi === undefined || isNaN(aqi)) {
    return { label: 'N/A', color: '#95a5a6' };
  }
  switch (aqi) {
    case 1: return { label: 'Good', color: '#27ae60' };
    case 2: return { label: 'Fair', color: '#f39c12' };
    case 3: return { label: 'Moderate', color: '#e67e22' };
    case 4: return { label: 'Poor', color: '#e74c3c' };
    case 5: return { label: 'Very Poor', color: '#8e44ad' };
    default: return { label: 'Unknown', color: '#95a5a6' };
  }
};

const getUVIndexColor = (uvIndex) => {
    if (uvIndex <= 2) return '#27ae60';
    if (uvIndex <= 5) return '#f39c12';
    if (uvIndex <= 7) return '#e67e22';
    if (uvIndex <= 10) return '#e74c3c';
    return '#8e44ad';
};

const getUVIndexLabel = (uvIndex) => {
    if (uvIndex <= 2) return 'Low';
    if (uvIndex <= 5) return 'Moderate';
    if (uvIndex <= 7) return 'High';
    if (uvIndex <= 10) return 'Very High';
    return 'Extreme';
};


// Sub-component to render all the cards for a single city
// This avoids duplicating all the card JSX
const CityColumn = ({ data }) => {
  if (!data) {
    return <CircularProgress />;
  }
  
  // Extract pollutants from the data for the breakdown
  const { date, AQI, ...pollutantsToDisplay } = data;
  const aqiInfo = getAqiInfoFromScale(AQI);

  return (
    <Grid container spacing={2}>
      {/* Temperature Card */}
      <Grid item xs={12}><Card><CardContent><Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}><Thermostat color="primary" sx={{ mr: 1 }} /><Typography variant="h6">Temperature</Typography></Box><Typography variant="h3" color="primary">{data.temperature?.toFixed(1) ?? '--'}°C</Typography><Typography variant="body2" color="text.secondary">Feels like {data.feelsLike?.toFixed(1) ?? '--'}°C</Typography></CardContent></Card></Grid>
      
      {/* Mini Cards */}
      <Grid item xs={6}><Card><CardContent><Air sx={{ mb: 1 }} /><Typography variant="h6">{data.windSpeed ?? '--'}</Typography><Typography variant="body2" color="text.secondary">Wind (m/s)</Typography></CardContent></Card></Grid>
      <Grid item xs={6}><Card><CardContent><Opacity sx={{ mb: 1 }} /><Typography variant="h6">{data.humidity ?? '--'}%</Typography><Typography variant="body2" color="text.secondary">Humidity</Typography></CardContent></Card></Grid>
      
      {/* UV Index Card */}
      <Grid item xs={12}><Card><CardContent><Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}><Box sx={{ display: 'flex', alignItems: 'center' }}><WbSunny sx={{ color: getUVIndexColor(data.uvIndex), mr: 1 }} /><Typography variant="h6">UV Index</Typography></Box><Chip label={getUVIndexLabel(data.uvIndex)} sx={{ bgcolor: getUVIndexColor(data.uvIndex), color: 'white', fontWeight: 'bold' }}/></Box><Typography variant="h4" sx={{ color: getUVIndexColor(data.uvIndex), mb: 1 }}>{data.uvIndex ?? '--'}</Typography><LinearProgress variant="determinate" value={(data.uvIndex / 11) * 100} sx={{ height: 8, borderRadius: 4 }}/></CardContent></Card></Grid>
      
      {/* AQI Breakdown Card */}
      <Grid item xs={12}>
        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
              <Typography variant="h6">Air Quality</Typography>
              <Chip label={aqiInfo.label} sx={{ bgcolor: aqiInfo.color, color: 'white', fontWeight: 500 }}/>
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              {Object.entries(pollutantsToDisplay).map(([pollutant, value], index) => (
                <Card key={pollutant} variant="outlined" sx={{ flex: '1 1 80px', textAlign: 'center', borderTop: `3px solid ${chartColors[index % chartColors.length]}` }}>
                  <CardContent sx={{ p: '8px !important' }}>
                    <Typography variant="h6" sx={{ color: chartColors[index % chartColors.length] }}>{typeof value === 'number' ? value.toFixed(1) : value}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase' }}>{pollutant}</Typography>
                  </CardContent>
                </Card>
              ))}
            </Box>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  );
};


// Main Comparison Component
function EnvComparison({ primaryCity, primaryData, comparisonCity, comparisonData }) {
  return (
    <Grid container spacing={4}>
      {/* Column for Primary City */}
      <Grid item xs={12} md={6}>
        <Typography variant="h4" component="h2" gutterBottom align="center">
          {primaryCity}
        </Typography>
        <CityColumn data={primaryData} />
      </Grid>

      {/* Column for Comparison City */}
      <Grid item xs={12} md={6}>
        <Typography variant="h4" component="h2" gutterBottom align="center">
          {comparisonCity}
        </Typography>
        <CityColumn data={comparisonData} />
      </Grid>
    </Grid>
  );
}

export default EnvComparison;