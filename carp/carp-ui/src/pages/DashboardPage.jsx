import {
  BarChart as BarChartIcon,
  ElectricBolt as BoltIcon,
  CalendarToday as CalendarIcon,
  DirectionsCar as CarIcon,
  Nature as EcoIcon,
  LocationOn as LocationIcon,
  AttachMoney as MoneyIcon,
  Route as RouteIcon,
  Star as StarIcon,
  AccessTime as TimeIcon,
  TrendingDown as TrendingDownIcon,
  TrendingUp as TrendingUpIcon,
} from '@mui/icons-material';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  LinearProgress,
  Paper,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { useQuery } from 'react-query';
import { Link } from 'react-router-dom';
import LeafletMap from "../components/LeafletMap/LeafletMap";
import LoadingSpinner from '../components/ui/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import { analyticsAPI } from '../services/api';

const DashboardPage = () => {
  const isMobile = useMediaQuery('(max-width:959px)');
  const { user } = useAuth();

  // Fetch dashboard data
  const { data: dashboardData, isLoading: dashboardLoading } = useQuery(
    'userDashboard',
    () => analyticsAPI.getDashboard(),
    {
      retry: 1,
      refetchOnWindowFocus: false,
    }
  );

  // Fetch carbon savings data
  const { data: savingsData } = useQuery(
    'carbonSavings',
    () => analyticsAPI.getCarbonSavings(),
    {
      retry: 1,
      refetchOnWindowFocus: false,
    }
  );

  // Process dashboard data
  const rawStats = dashboardData?.data?.dashboard?.stats || {};
  const travelModeDistribution = dashboardData?.data?.dashboard?.travel_mode_distribution || [];
  const rawRecentTrips = dashboardData?.data?.dashboard?.recent_trips || [];

  const stats = {
    total_trips: rawStats.total_trips || 0,
    total_distance_km: rawStats.total_distance || 0,
    total_co2_emitted_kg: rawStats.total_co2 || 0,
    total_co2_saved_kg: savingsData?.data?.total_co2_saved_kg || 0,
    average_co2_per_trip_kg: rawStats.avg_co2_per_trip || 0,
    trips_by_mode: travelModeDistribution.reduce((acc, item) => {
      acc[item.travel_mode] = parseInt(item.count);
      return acc;
    }, {}),
  };

  const recentTrips = rawRecentTrips.map((trip) => ({
    id: trip.id,
    from_location: trip.origin_name,
    to_location: trip.destination_name,
    distance_km: trip.distance_km,
    co2_emissions_kg: trip.co2_emissions_kg,
    travel_mode: trip.travel_mode,
    created_at: trip.created_at,
    eco_rating: trip.travel_mode === 'walking' || trip.travel_mode === 'cycling' ? 5 :
                trip.travel_mode === 'transit' ? 4 : 2,
  }));

  const achievements = [
    {
      title: 'Green Pioneer',
      description: 'Completed 50 eco-friendly trips',
      progress: 94,
      icon: EcoIcon,
      color: '#10b981',
    },
    {
      title: 'Carbon Warrior',
      description: 'Saved 20kg of CO₂ this month',
      progress: 80,
      icon: BoltIcon,
      color: '#1976d2',
    },
    {
      title: 'Eco Explorer',
      description: 'Tried 5 different transport modes',
      progress: 60,
      icon: RouteIcon,
      color: '#f59e0b',
    },
  ];

  const quickActions = [
    {
      title: 'Plan Route',
      description: 'Find eco-friendly routes',
      icon: RouteIcon,
      href: '/routes',
      color: '#1976d2',
    },
    {
      title: 'Add Vehicle',
      description: 'Register a new vehicle',
      icon: CarIcon,
      href: '/vehicles',
      color: '#3b82f6',
    },
    {
      title: 'View Analytics',
      description: 'Check your progress',
      icon: BarChartIcon,
      href: '/analytics',
      color: '#f59e0b',
    },
    {
      title: 'Trip History',
      description: 'Review past journeys',
      icon: CalendarIcon,
      href: '/trips',
      color: '#8b5cf6',
    },
  ];

  const getEcoRatingStars = (rating) => {
    return [...Array(5)].map((_, i) => (
      <StarIcon
        key={i}
        sx={{
          fontSize: 16,
          color: i < rating ? '#1976d2' : '#e0e0e0',
        }}
      />
    ));
  };

  const StatCard = ({
    title,
    value,
    change,
    changeType,
    icon: Icon,
    color
  }) => (
    <Card
      sx={{
        height: '100%',
        borderLeft: 4,
        borderLeftColor: color,
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: 3,
        },
        transition: 'all 0.3s ease-in-out',
      }}
    >
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Avatar
            sx={{
              bgcolor: color,
              color: 'white',
              width: 48,
              height: 48,
            }}
          >
            <Icon />
          </Avatar>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {changeType === 'positive' ? (
              <TrendingUpIcon sx={{ color: '#10b981', fontSize: 20 }} />
            ) : (
              <TrendingDownIcon sx={{ color: '#ef4444', fontSize: 20 }} />
            )}
            <Typography
              variant="body2"
              sx={{
                color: changeType === 'positive' ? '#10b981' : '#ef4444',
                fontWeight: 600,
              }}
            >
              {change}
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

  if (dashboardLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ p: { xs: 2, md: 0 } }}>
      {/* Welcome Section */}
      <Paper
        elevation={2}
        sx={{
          p: 4,
          mb: 4,
          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
          color: 'white',
          borderRadius: 3,
        }}
      >
        <Grid container spacing={3} alignItems="center">
          <Grid item xs={12} md={8}>
            <Typography variant="h4" sx={{ fontWeight: 'bold', mb: 1 }}>
              Welcome back, {user?.first_name || 'User'}! 🌱
            </Typography>
            <Typography variant="h6" sx={{ opacity: 0.9 }}>
              You've saved {stats.total_co2_saved_kg.toFixed(1)} kg of CO₂ this month. Keep up the great work!
            </Typography>
          </Grid>
          {!isMobile && (
            <Grid item xs={12} md={4}>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h3" sx={{ fontWeight: 'bold', mb: 0.5 }}>
                  {Object.values(stats.trips_by_mode).reduce((a, b) => a + b, 0) - (stats.trips_by_mode.driving || 0)}
                </Typography>
                <Typography variant="body1" sx={{ opacity: 0.9 }}>
                  Eco Trips
                </Typography>
              </Box>
            </Grid>
          )}
        </Grid>
      </Paper>

      {/* Stats Grid */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} lg={3}>
          <StatCard
            title="Total CO₂ Saved"
            value={`${stats.total_co2_saved_kg.toFixed(1)} kg`}
            change="+12%"
            changeType="positive"
            icon={EcoIcon}
            color="#10b981"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <StatCard
            title="Eco-Friendly Trips"
            value={`${Object.values(stats.trips_by_mode).reduce((a, b) => a + b, 0) - (stats.trips_by_mode.driving || 0)}`}
            change="+8"
            changeType="positive"
            icon={RouteIcon}
            color="#1976d2"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <StatCard
            title="Total Distance"
            value={`${stats.total_distance_km.toFixed(1)} km`}
            change="+15%"
            changeType="positive"
            icon={BoltIcon}
            color="#f59e0b"
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={3}>
          <StatCard
            title="Avg CO₂ per Trip"
            value={`${stats.average_co2_per_trip_kg.toFixed(1)} kg`}
            change="-5%"
            changeType="positive"
            icon={MoneyIcon}
            color="#3b82f6"
          />
        </Grid>
      </Grid>

      {/* LeafletMap Section */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Typography variant="h5" sx={{ fontWeight: 'bold', mb: 3 }}>
            Your Trip Locations
          </Typography>
          <LeafletMap
            center={{ lat: 40.7128, lng: -74.0060 }}
            zoom={10}
            sx={{ height: '400px' }}
          />
        </CardContent>
      </Card>

      <Grid container spacing={4}>
        {/* Recent Trips */}
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
                <Typography variant="h5" sx={{ fontWeight: 'bold' }}>
                  Recent Trips
                </Typography>
                <Button component={Link} to="/trips" color="primary">
                  View All
                </Button>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {recentTrips.map((trip) => {
                  const tripDate = new Date(trip.created_at).toLocaleString('en-US', {
                    weekday: 'short',
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: 'numeric',
                  });
                  return (
                  <Paper
                    key={trip.id}
                    sx={{
                      p: 3,
                      border: 1,
                      borderColor: 'grey.200',
                      '&:hover': {
                        borderColor: 'primary.main',
                        boxShadow: 1,
                      },
                      transition: 'all 0.3s ease-in-out',
                    }}
                  >
                    <Grid container spacing={2} alignItems="center">
                      <Grid item xs={12} sm={8}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
                          <Avatar
                            sx={{
                              bgcolor: '#1976d2',
                              width: 40,
                              height: 40,
                            }}
                          >
                            <LocationIcon />
                          </Avatar>
                          <Box>
                            <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                              {trip.from_location} → {trip.to_location}
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 0.5 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <TimeIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                                <Typography variant="caption" color="text.secondary">
                                  {tripDate}
                                </Typography>
                              </Box>
                              <Typography variant="caption" color="text.secondary">
                                {trip.distance_km} km
                              </Typography>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <EcoIcon sx={{ fontSize: 16, color: '#1976d2' }} />
                                <Typography variant="caption" color="text.secondary">
                                  {trip.co2_emissions_kg} kg
                                </Typography>
                              </Box>
                            </Box>
                          </Box>
                        </Box>
                      </Grid>
                      <Grid item xs={12} sm={4}>
                        <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
                          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                            {trip.travel_mode}
                          </Typography>
                          <Box sx={{ display: 'flex', justifyContent: { xs: 'flex-start', sm: 'flex-end' } }}>
                            {getEcoRatingStars(trip.eco_rating)}
                          </Box>
                        </Box>
                      </Grid>
                    </Grid>
                  </Paper>
                  );
                })}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Achievements */}
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Typography variant="h5" sx={{ fontWeight: 'bold', mb: 3 }}>
                Achievements
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {achievements.map((achievement, index) => (
                  <Box key={index}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
              <Avatar
                sx={{
                  bgcolor: achievement.color,
                  width: 40,
                  height: 40,
                }}
              >
                <achievement.icon />
              </Avatar>
                      <Box sx={{ flexGrow: 1 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                          {achievement.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {achievement.description}
                        </Typography>
                      </Box>
                    </Box>
                    <Box sx={{ mb: 1 }}>
                      <LinearProgress
                        variant="determinate"
                        value={achievement.progress}
                        sx={{
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: 'grey.200',
                          '& .MuiLinearProgress-bar': {
                            backgroundColor: achievement.color,
                            borderRadius: 4,
                          },
                        }}
                      />
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {achievement.progress}% complete
                    </Typography>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Quick Actions */}
      <Box sx={{ mt: 4 }}>
        <Typography variant="h5" sx={{ fontWeight: 'bold', mb: 3 }}>
          Quick Actions
        </Typography>
        <Grid container spacing={3}>
          {quickActions.map((action, index) => (
            <Grid item xs={12} sm={6} lg={3} key={index}>
              <Card
                component={Link}
                to={action.href}
                sx={{
                  textDecoration: 'none',
                  height: '100%',
                  '&:hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: 4,
                  },
                  transition: 'all 0.3s ease-in-out',
                }}
              >
                <CardContent sx={{ textAlign: 'center', p: 3 }}>
                  <Avatar
                    sx={{
                      bgcolor: action.color,
                      width: 56,
                      height: 56,
                      mx: 'auto',
                      mb: 2,
                    }}
                  >
                    <action.icon sx={{ fontSize: 28 }} />
                  </Avatar>
                  <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>
                    {action.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {action.description}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>
    </Box>
  );
};

export default DashboardPage;