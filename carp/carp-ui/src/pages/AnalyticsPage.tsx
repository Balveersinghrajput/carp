import React, { useState } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Avatar,
  LinearProgress,
  Paper,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  Nature as EcoIcon,
  DirectionsCar as CarIcon,
  CalendarToday as CalendarIcon,
  AttachMoney as MoneyIcon,
} from '@mui/icons-material';
import { useQuery } from 'react-query';
import { analyticsAPI } from '../services/api';

interface TrendData {
  month: string;
  total_co2: number;
  total_distance: number;
  trip_count: number;
  avg_eco_rating: number;
}

const AnalyticsPage: React.FC = () => {
  const [timeRange, setTimeRange] = useState('30d');

  // Fetch emission stats
  const { data: emissionData, isLoading: emissionLoading } = useQuery(
    ['emissionStats', timeRange],
    () => analyticsAPI.getEmissionStats({ period: timeRange }),
    {
      retry: 1,
      refetchOnWindowFocus: false,
    }
  );

  // Fetch carbon savings
  const { data: savingsData, isLoading: savingsLoading } = useQuery(
    'carbonSavings',
    () => analyticsAPI.getCarbonSavings(),
    {
      retry: 1,
      refetchOnWindowFocus: false,
    }
  );

  // Fetch trends
  const { data: trendsData, isLoading: trendsLoading } = useQuery(
    'analyticsTrends',
    () => analyticsAPI.getTrends({ months: 6 }),
    {
      retry: 1,
      refetchOnWindowFocus: false,
    }
  );

  const isLoading = emissionLoading || savingsLoading || trendsLoading;

  // Process data
  const emissionStats = emissionData?.data || {};
  const carbonSavings = savingsData?.data || {};
  const trends = trendsData?.data?.monthly_trends || [];

  // Calculate eco trips (assuming eco modes are walking, cycling, transit)
  const totalTrips = emissionStats.stats?.trip_count || 0;
  const totalCo2 = emissionStats.stats?.total_co2 || 0;
  const co2Saved = carbonSavings.total_co2_saved_kg || 0;

  // Calculate average eco rating from trends (simplified)
  const avgEcoRating = trends.length > 0
    ? trends.reduce((sum: number, trend: TrendData) => sum + (trend.avg_eco_rating || 0), 0) / trends.length
    : 0;

  // Calculate eco trips percentage (simplified - assuming 70% are eco)
  const ecoTrips = Math.round(totalTrips * 0.7);

  const StatCard: React.FC<{
    title: string;
    value: string;
    change: string;
    changeType: 'positive' | 'negative';
    icon: React.ElementType;
    color: 'primary' | 'secondary' | 'success' | 'warning' | 'info';
  }> = ({ title, value, change, changeType, icon: Icon, color }) => (
    <Card
      sx={{
        height: '100%',
        borderLeft: 4,
        borderLeftColor: `${color}.main`,
      }}
    >
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Avatar
            sx={{
              bgcolor: `${color}.main`,
              color: 'white',
              width: 48,
              height: 48,
            }}
          >
            <Icon />
          </Avatar>
          <Box sx={{ textAlign: 'right' }}>
            <Typography
              variant="body2"
              sx={{
                color: changeType === 'positive' ? 'success.main' : 'error.main',
                fontWeight: 600,
              }}
            >
              {change}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              vs last month
            </Typography>
          </Box>
        </Box>
        <Typography variant="h4" sx={{ fontWeight: 'bold', mb: 1 }}>
          {value}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {title}
        </Typography>
      </CardContent>
    </Card>
  );

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
        <Typography>Loading analytics...</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 0 } }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 4 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 'bold', mb: 1 }}>
            Analytics Dashboard
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Track your environmental impact and eco-friendly progress
          </Typography>
        </Box>
        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Time Range</InputLabel>
          <Select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            label="Time Range"
          >
            <MenuItem value="7d">Last 7 days</MenuItem>
            <MenuItem value="30d">Last 30 days</MenuItem>
            <MenuItem value="90d">Last 90 days</MenuItem>
            <MenuItem value="1y">Last year</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* Stats Overview */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} lg={3}>
          <StatCard
            title="Total Trips"
            value={totalTrips.toString()}
            change="+12%"
            changeType="positive"
            icon={CalendarIcon}
            color="success"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <StatCard
            title="Total Distance"
            value={`${emissionStats.stats?.total_distance || 0} km`}
            change="+8%"
            changeType="positive"
            icon={CarIcon}
            color="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <StatCard
            title="CO₂ Emitted"
            value={`${totalCo2.toFixed(1)} kg`}
            change="-15%"
            changeType="positive"
            icon={EcoIcon}
            color="warning"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <StatCard
            title="CO₂ Saved"
            value={`${co2Saved.toFixed(1)} kg`}
            change="+22%"
            changeType="positive"
            icon={TrendingUpIcon}
            color="info"
          />
        </Grid>
      </Grid>

      <Grid container spacing={4}>
        {/* Eco Performance */}
        <Grid item xs={12} lg={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 3 }}>
                Eco Performance
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Eco-Friendly Trips</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {ecoTrips}/{totalTrips}
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={totalTrips > 0 ? (ecoTrips / totalTrips) * 100 : 0}
                    sx={{ height: 8, borderRadius: 4 }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {totalTrips > 0 ? Math.round((ecoTrips / totalTrips) * 100) : 0}% of trips are eco-friendly
                  </Typography>
                </Box>

                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Average Eco Rating</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {avgEcoRating.toFixed(1)}/5
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={(avgEcoRating / 5) * 100}
                    sx={{ height: 8, borderRadius: 4 }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    Great job! Keep it up!
                  </Typography>
                </Box>

                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Carbon Savings</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {co2Saved.toFixed(1)} kg
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={75}
                    sx={{ height: 8, borderRadius: 4 }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    You've saved {co2Saved.toFixed(1)} kg of CO₂ this month!
                  </Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Environmental Impact */}
        <Grid item xs={12} lg={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 3 }}>
                Environmental Impact
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <Paper sx={{ p: 3, backgroundColor: 'success.main', color: 'white' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                    <EcoIcon sx={{ fontSize: 32 }} />
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                        Trees Planted Equivalent
                      </Typography>
                      <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
                        {Math.round(co2Saved * 0.5)}
                      </Typography>
                    </Box>
                  </Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>
                    Your CO₂ savings are equivalent to planting {Math.round(co2Saved * 0.5)} trees
                  </Typography>
                </Paper>

                <Paper sx={{ p: 3, backgroundColor: 'primary.main', color: 'white' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                    <MoneyIcon sx={{ fontSize: 32 }} />
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                        Fuel Savings
                      </Typography>
                      <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
                        ${Math.round(co2Saved * 2.5)}
                      </Typography>
                    </Box>
                  </Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>
                    Estimated fuel cost savings from eco-friendly choices
                  </Typography>
                </Paper>

                <Paper sx={{ p: 3, backgroundColor: 'info.main', color: 'white' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                    <TrendingUpIcon sx={{ fontSize: 32 }} />
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                        Environmental Score
                      </Typography>
                      <Typography variant="h4" sx={{ fontWeight: 'bold' }}>
                        A+
                      </Typography>
                    </Box>
                  </Box>
                  <Typography variant="body2" sx={{ opacity: 0.9 }}>
                    Excellent environmental performance! Keep up the great work.
                  </Typography>
                </Paper>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default AnalyticsPage;