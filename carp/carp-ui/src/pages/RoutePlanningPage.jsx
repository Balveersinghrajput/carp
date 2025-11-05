import {
  Check as CheckIcon,
  Nature as EcoIcon,
  LocationOn as LocationIcon,
  Map as MapIcon,
  Navigation as NavigationIcon,
  Route as RouteIcon,
  Save as SaveIcon,
  Share as ShareIcon,
  Star as StarIcon,
  AccessTime as TimeIcon,
} from '@mui/icons-material';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  Grid,
  IconButton,
  InputLabel,
  LinearProgress,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Paper,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useMutation, useQuery } from 'react-query';
import LeafletMap from '../components/LeafletMap/LeafletMap';
import { routesAPI, vehiclesAPI } from '../services/api';

const RoutePlanningPage = () => {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selectedVehicle, setSelectedVehicle] = useState('');
  const [travelMode, setTravelMode] = useState('driving');
  const mapRef = useRef(null);

  // Fetch vehicles for selection
  const { data: vehicles = [], isLoading: vehiclesLoading, error: vehiclesError } = useQuery(
    'vehicles',
    async () => {
      const response = await vehiclesAPI.getVehicles();
      return response.data.data.vehicles;
    },
    {
      retry: 1,
      refetchOnWindowFocus: false,
    }
  );

  const [routeOptions, setRouteOptions] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [allRoutes, setAllRoutes] = useState([]);
  
  // Share dialog state
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [routeToShare, setRouteToShare] = useState(null);

  // Save route dialog state
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [routeToSave, setRouteToSave] = useState(null);
  const [routeName, setRouteName] = useState('');

  const planRouteMutation = useMutation(
    async (params) => {
      const response = await routesAPI.planRoute(params);
      return response.data;
    },
    {
      onSuccess: (data) => {
        // Map backend response to frontend format
        const mappedRoutes = (data.data.routes || []).map((route, index) => ({
          id: index + 1,
          name: `${route.travel_mode.charAt(0).toUpperCase() + route.travel_mode.slice(1)} Route`,
          distance: `${route.distance_km.toFixed(1)} km`,
          duration: `${Math.floor(route.duration_minutes / 60)}h ${Math.floor(route.duration_minutes % 60)}m`,
          co2: `${route.co2_emissions_kg.toFixed(2)} kg`,
          ecoRating: Math.round(route.eco_score / 20), // Convert 0-100 scale to 1-5 stars
          description: `${route.travel_mode} route with ${route.co2_emissions_kg.toFixed(1)} kg CO₂ emissions`,
          instructions: route.route_data?.legs?.[0]?.steps?.map((step) => step.instructions || step.html_instructions || step.instruction || '') || ['Route details not available'],
          highlights: [
            route.travel_mode === 'walking' || route.travel_mode === 'cycling' ? 'Zero emissions' : 'Eco-friendly option',
            route.eco_score > 80 ? 'Highly recommended' : 'Good choice',
            route.co2_emissions_kg < 1 ? 'Very low carbon footprint' : 'Moderate emissions'
          ].filter(Boolean),
          mode: route.travel_mode,
          rawData: route // Keep original data for map display
        }));

        setRouteOptions(mappedRoutes);
        setAllRoutes(data.data.routes || []); // Store all raw routes for map
        if (mappedRoutes.length > 0) {
          setSelectedRoute(mappedRoutes[0].rawData); // Select first route by default
          // Scroll to map
          setTimeout(() => {
            mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 300);
        }
        toast.success('Route planned successfully!');
      },
      onError: (error) => {
        const axiosError = error;
        toast.error(axiosError.response?.data?.error || 'Failed to plan route');
      },
    }
  );

  const saveRouteMutation = useMutation(
    async (routeData) => {
      const response = await routesAPI.saveTrip(routeData);
      return response.data;
    },
    {
      onSuccess: () => {
        toast.success('Route saved successfully!');
        setSaveDialogOpen(false);
        setRouteName('');
      },
      onError: (error) => {
        toast.error(error.response?.data?.error || 'Failed to save route');
      },
    }
  );

  const handlePlanRoute = () => {
    if (!from || !to) {
      toast.error('Please enter both origin and destination');
      return;
    }

    planRouteMutation.mutate({
      origin: from,
      destination: to,
      vehicle_id: selectedVehicle,
      travel_mode: travelMode,
    });
  };

  // View route on map - scroll to map and highlight route
  const handleViewOnMap = (route) => {
    setSelectedRoute(route.rawData);
    // Smooth scroll to map
    setTimeout(() => {
      mapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
    toast.success('Route displayed on map');
  };

  // Share route functionality
  const handleShare = (route) => {
    setRouteToShare(route);
    setShareDialogOpen(true);
  };

  const handleCopyShareLink = () => {
    const shareData = {
      from: from,
      to: to,
      distance: routeToShare?.distance,
      duration: routeToShare?.duration,
      co2: routeToShare?.co2,
      mode: routeToShare?.mode
    };
    
    const shareText = `🗺️ Route: ${from} → ${to}\n📏 Distance: ${shareData.distance}\n⏱️ Duration: ${shareData.duration}\n🌱 CO₂: ${shareData.co2}\n🚗 Mode: ${shareData.mode}\n\nPlanned with Carbon-Aware Route Planner`;
    
    // Copy to clipboard
    navigator.clipboard.writeText(shareText).then(() => {
      toast.success('Route details copied to clipboard!');
      setShareDialogOpen(false);
    }).catch(() => {
      toast.error('Failed to copy to clipboard');
    });
  };

  const handleShareNative = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Carbon-Aware Route',
          text: `Route from ${from} to ${to} - ${routeToShare?.distance}, ${routeToShare?.co2} CO₂`,
          url: window.location.href
        });
        toast.success('Route shared successfully!');
        setShareDialogOpen(false);
      } catch (error) {
        if (error.name !== 'AbortError') {
          toast.error('Failed to share route');
        }
      }
    } else {
      handleCopyShareLink();
    }
  };

  // Use this route - save and start navigation
  const handleUseRoute = (route) => {
    setRouteToSave(route);
    setRouteName(`${from} to ${to}`);
    setSaveDialogOpen(true);
  };

  const handleSaveRoute = () => {
    if (!routeName.trim()) {
      toast.error('Please enter a route name');
      return;
    }

    const routeData = {
      origin_name: from,
      destination_name: to,
      origin_lat: routeToSave.rawData.route_data?.coordinates?.[0]?.lat || 0,
      origin_lng: routeToSave.rawData.route_data?.coordinates?.[0]?.lng || 0,
      destination_lat: routeToSave.rawData.route_data?.coordinates?.[routeToSave.rawData.route_data?.coordinates?.length - 1]?.lat || 0,
      destination_lng: routeToSave.rawData.route_data?.coordinates?.[routeToSave.rawData.route_data?.coordinates?.length - 1]?.lng || 0,
      route_data: routeToSave.rawData.route_data,
      distance_km: routeToSave.rawData.distance_km,
      duration_minutes: routeToSave.rawData.duration_minutes,
      co2_emissions_kg: routeToSave.rawData.co2_emissions_kg,
      travel_mode: routeToSave.rawData.travel_mode,
      vehicle_id: selectedVehicle || null,
    };

    saveRouteMutation.mutate(routeData);
  };

  const getEcoRatingStars = (rating) => {
    return [...Array(5)].map((_, i) => (
      <StarIcon
        key={`star-${i}`}
        sx={{
          fontSize: 16,
          color: i < rating ? '#1976d2' : '#f5f5f5',
        }}
      />
    ));
  };

  // Get map center from selected route or default
  const getMapCenter = () => {
    if (selectedRoute?.route_data?.coordinates && selectedRoute.route_data.coordinates.length > 0) {
      const firstCoord = selectedRoute.route_data.coordinates[0];
      return { lat: firstCoord.lat, lng: firstCoord.lng };
    }
    return { lat: 12.9716, lng: 77.5946 }; // Default center (Bengaluru)
  };

  // Get markers for start and end points
  const getMarkers = () => {
    if (!selectedRoute?.route_data?.coordinates || selectedRoute.route_data.coordinates.length === 0) {
      return [];
    }

    const coords = selectedRoute.route_data.coordinates;
    const markers = [];

    // Start marker
    markers.push({
      lat: coords[0].lat,
      lng: coords[0].lng,
      popup: `<strong>Start</strong><br/>${from || 'Starting point'}`,
      color: 'green'
    });

    // End marker
    markers.push({
      lat: coords[coords.length - 1].lat,
      lng: coords[coords.length - 1].lng,
      popup: `<strong>Destination</strong><br/>${to || 'End point'}`,
      color: 'red'
    });

    return markers;
  };

  return (
    <Box sx={{ p: { xs: 2, md: 0 } }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 'bold', mb: 1 }}>
          Route Planning
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Plan eco-friendly routes and reduce your carbon footprint
        </Typography>
      </Box>

      <Grid container spacing={4}>
        {/* Route Planning Form */}
        <Grid item xs={12} lg={4}>
          <Card sx={{ height: 'fit-content', position: 'sticky', top: 20 }}>
            <CardContent>
              <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 3 }}>
                Plan Your Route
              </Typography>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {/* From Location */}
                <TextField
                  fullWidth
                  label="From"
                  placeholder="Enter starting location"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  InputProps={{
                    startAdornment: <LocationIcon sx={{ mr: 1, color: 'text.secondary' }} />,
                  }}
                />

                {/* To Location */}
                <TextField
                  fullWidth
                  label="To"
                  placeholder="Enter destination"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  InputProps={{
                    startAdornment: <LocationIcon sx={{ mr: 1, color: 'text.secondary' }} />,
                  }}
                />

                {/* Vehicle Selection */}
                <FormControl fullWidth>
                  <InputLabel>Vehicle</InputLabel>
                  <Select
                    value={selectedVehicle}
                    onChange={(e) => {
                      const value = e.target.value;
                      setSelectedVehicle(value === '' ? '' : Number(value));
                    }}
                    label="Vehicle"
                    disabled={vehiclesLoading || travelMode !== 'driving'}
                  >
                    {vehiclesLoading ? (
                      <MenuItem disabled>Loading vehicles...</MenuItem>
                    ) : vehiclesError ? (
                      <MenuItem disabled>Error loading vehicles</MenuItem>
                    ) : Array.isArray(vehicles) && vehicles.length > 0 ? (
                      vehicles.map((vehicle) => (
                        <MenuItem key={vehicle.id} value={vehicle.id}>
                          {vehicle.make} {vehicle.model} ({vehicle.vehicle_type})
                          {vehicle.is_default && ' - Default'}
                        </MenuItem>
                      ))
                    ) : (
                      <MenuItem disabled>No vehicles available</MenuItem>
                    )}
                  </Select>
                </FormControl>

                {/* Travel Mode Selection */}
                <FormControl fullWidth>
                  <InputLabel>Travel Mode</InputLabel>
                  <Select
                    value={travelMode}
                    onChange={(e) => {
                      setTravelMode(e.target.value);
                      if (e.target.value !== 'driving') {
                        setSelectedVehicle('');
                      }
                    }}
                    label="Travel Mode"
                  >
                    <MenuItem value="driving">Driving</MenuItem>
                    <MenuItem value="walking">Walking</MenuItem>
                    <MenuItem value="cycling">Cycling</MenuItem>
                    <MenuItem value="transit">Public Transit</MenuItem>
                  </Select>
                </FormControl>

                {/* Plan Route Button */}
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  startIcon={planRouteMutation.isLoading ? undefined : <NavigationIcon />}
                  onClick={handlePlanRoute}
                  disabled={!from || !to || planRouteMutation.isLoading}
                  sx={{ py: 1.5 }}
                >
                  {planRouteMutation.isLoading ? (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <LinearProgress sx={{ width: 100 }} />
                      <Typography variant="body2">Planning...</Typography>
                    </Box>
                  ) : (
                    'Plan Route'
                  )}
                </Button>
              </Box>

              {/* Quick Tips */}
              <Paper
                sx={{
                  mt: 4,
                  p: 3,
                  backgroundColor: 'primary.main',
                  color: 'white',
                  borderRadius: 2,
                }}
              >
                <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
                  💡 Eco Tips
                </Typography>
                <List dense sx={{ py: 0 }}>
                  <ListItem sx={{ px: 0 }}>
                    <ListItemText
                      primary="Choose routes with bike lanes when cycling"
                      primaryTypographyProps={{ fontSize: '0.875rem' }}
                    />
                  </ListItem>
                  <ListItem sx={{ px: 0 }}>
                    <ListItemText
                      primary="Avoid highways during rush hour"
                      primaryTypographyProps={{ fontSize: '0.875rem' }}
                    />
                  </ListItem>
                  <ListItem sx={{ px: 0 }}>
                    <ListItemText
                      primary="Consider public transport for longer distances"
                      primaryTypographyProps={{ fontSize: '0.875rem' }}
                    />
                  </ListItem>
                  <ListItem sx={{ px: 0 }}>
                    <ListItemText
                      primary="Carpool when possible"
                      primaryTypographyProps={{ fontSize: '0.875rem' }}
                    />
                  </ListItem>
                </List>
              </Paper>
            </CardContent>
          </Card>
        </Grid>

        {/* Route Options */}
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
                <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                  Route Options
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {routeOptions.length} routes found
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {routeOptions.map((route) => (
                  <Paper
                    key={route.id}
                    sx={{
                      p: 3,
                      border: 1,
                      borderColor: selectedRoute === route.rawData ? 'primary.main' : 'grey.200',
                      borderRadius: 2,
                      '&:hover': {
                        borderColor: 'primary.main',
                        boxShadow: 2,
                        transform: 'translateY(-2px)',
                      },
                      transition: 'all 0.3s ease-in-out',
                    }}
                  >
                    {/* Route Header */}
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Avatar sx={{ bgcolor: 'primary.main' }}>
                          <RouteIcon />
                        </Avatar>
                        <Box>
                          <Typography variant="h6" sx={{ fontWeight: 600 }}>
                            {route.name}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {route.description}
                          </Typography>
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {getEcoRatingStars(route.ecoRating)}
                      </Box>
                    </Box>

                    {/* Route Stats */}
                    <Grid container spacing={2} sx={{ mb: 3 }}>
                      <Grid item xs={4}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <RouteIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
                          <Box>
                            <Typography variant="body2" color="text.secondary">
                              Distance
                            </Typography>
                            <Typography variant="body1" sx={{ fontWeight: 600 }}>
                              {route.distance}
                            </Typography>
                          </Box>
                        </Box>
                      </Grid>
                      <Grid item xs={4}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <TimeIcon sx={{ fontSize: 20, color: 'text.secondary' }} />
                          <Box>
                            <Typography variant="body2" color="text.secondary">
                              Duration
                            </Typography>
                            <Typography variant="body1" sx={{ fontWeight: 600 }}>
                              {route.duration}
                            </Typography>
                          </Box>
                        </Box>
                      </Grid>
                      <Grid item xs={4}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <EcoIcon sx={{ fontSize: 20, color: 'primary.main' }} />
                          <Box>
                            <Typography variant="body2" color="text.secondary">
                              CO₂
                            </Typography>
                            <Typography variant="body1" sx={{ fontWeight: 600 }}>
                              {route.co2}
                            </Typography>
                          </Box>
                        </Box>
                      </Grid>
                    </Grid>

                    {/* Route Highlights */}
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Highlights:
                      </Typography>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                        {route.highlights.map((highlight, index) => (
                          <Chip
                            key={index}
                            label={highlight}
                            size="small"
                            color="primary"
                            variant="outlined"
                          />
                        ))}
                      </Box>
                    </Box>

                    {/* Route Instructions */}
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        Directions:
                      </Typography>
                      <List dense>
                        {route.instructions.slice(0, 5).map((instruction, index) => (
                          <ListItem key={index} sx={{ px: 0 }}>
                            <ListItemIcon sx={{ minWidth: 32 }}>
                              <Avatar
                                sx={{
                                  width: 24,
                                  height: 24,
                                  bgcolor: 'primary.main',
                                  fontSize: '0.75rem',
                                }}
                              >
                                {index + 1}
                              </Avatar>
                            </ListItemIcon>
                            <ListItemText
                              primary={instruction || 'Continue on route'}
                              primaryTypographyProps={{ fontSize: '0.875rem' }}
                            />
                          </ListItem>
                        ))}
                        {route.instructions.length > 5 && (
                          <ListItem sx={{ px: 0 }}>
                            <ListItemText
                              primary={`... and ${route.instructions.length - 5} more steps`}
                              primaryTypographyProps={{ fontSize: '0.875rem', fontStyle: 'italic', color: 'text.secondary' }}
                            />
                          </ListItem>
                        )}
                      </List>
                    </Box>

                    {/* Action Buttons */}
                    <Divider sx={{ my: 2 }} />
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                      <Button
                        variant={selectedRoute === route.rawData ? 'contained' : 'outlined'}
                        startIcon={selectedRoute === route.rawData ? <CheckIcon /> : <MapIcon />}
                        size="small"
                        onClick={() => handleViewOnMap(route)}
                        aria-label="View this route on map"
                      >
                        {selectedRoute === route.rawData ? 'Viewing on Map' : 'View on Map'}
                      </Button>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <IconButton 
                          size="small" 
                          color="primary" 
                          aria-label="Share route"
                          onClick={() => handleShare(route)}
                          sx={{
                            '&:hover': {
                              backgroundColor: 'primary.light',
                              color: 'white',
                            }
                          }}
                        >
                          <ShareIcon />
                        </IconButton>
                        <Button
                          variant="contained"
                          size="small"
                          startIcon={<SaveIcon />}
                          aria-label="Use this route for navigation"
                          onClick={() => handleUseRoute(route)}
                        >
                          Use This Route
                        </Button>
                      </Box>
                    </Box>
                  </Paper>
                ))}
              </Box>

              {routeOptions.length === 0 && (
                <Box sx={{ textAlign: 'center', py: 6 }}>
                  <MapIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
                  <Typography variant="h6" color="text.secondary" sx={{ mb: 1 }}>
                    No routes found
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Enter origin and destination to plan your eco-friendly route
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Route Map */}
      <Card sx={{ mt: 4 }} ref={mapRef}>
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 'bold', mb: 3 }}>
            Route Map
          </Typography>
          <Box sx={{ height: 500, borderRadius: 2, overflow: 'hidden' }}>
            {selectedRoute ? (
              <LeafletMap
                center={getMapCenter()}
                zoom={13}
                routes={[selectedRoute]}
                markers={getMarkers()}
                sx={{ height: '100%', borderRadius: 2 }}
              />
            ) : (
              <Box
                sx={{
                  height: '100%',
                  backgroundColor: 'grey.100',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <MapIcon sx={{ fontSize: 48, color: 'text.secondary' }} />
                <Typography variant="body1" color="text.secondary">
                  Plan a route to see it on the map
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Enter origin and destination above, then click "Plan Route"
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ mt: 2 }}>
                  Powered by OpenStreetMap & Leaflet
                </Typography>
              </Box>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Share Dialog */}
      <Dialog open={shareDialogOpen} onClose={() => setShareDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Share Route</DialogTitle>
        <DialogContent>
          <Box sx={{ py: 2 }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Share your eco-friendly route:
            </Typography>
            <Paper sx={{ p: 2, mt: 2, bgcolor: 'grey.50' }}>
              <Typography variant="body2" sx={{ fontFamily: 'monospace', whiteSpace: 'pre-line' }}>
                🗺️ Route: {from} → {to}{'\n'}
                📏 Distance: {routeToShare?.distance}{'\n'}
                ⏱️ Duration: {routeToShare?.duration}{'\n'}
                🌱 CO₂: {routeToShare?.co2}{'\n'}
                🚗 Mode: {routeToShare?.mode}
              </Typography>
            </Paper>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShareDialogOpen(false)}>Cancel</Button>
          <Button onClick={handleCopyShareLink} variant="outlined">
            Copy to Clipboard
          </Button>
          {navigator.share && (
            <Button onClick={handleShareNative} variant="contained" startIcon={<ShareIcon />}>
              Share
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Save Route Dialog */}
      <Dialog open={saveDialogOpen} onClose={() => setSaveDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Save Route</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Give your route a memorable name:
            </Typography>
            <TextField
              autoFocus
              margin="dense"
              label="Route Name"
              fullWidth
              value={routeName}
              onChange={(e) => setRouteName(e.target.value)}
              placeholder="e.g., Daily Commute, Weekend Trip"
              sx={{ mt: 2 }}
            />
            <Paper sx={{ p: 2, mt: 2, bgcolor: 'grey.50' }}>
              <Typography variant="body2" fontWeight={600} gutterBottom>
                Route Details:
              </Typography>
              <Typography variant="body2" color="text.secondary">
                From: {from}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                To: {to}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Distance: {routeToSave?.distance}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                CO₂: {routeToSave?.co2}
              </Typography>
            </Paper>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSaveDialogOpen(false)}>Cancel</Button>
          <Button 
            onClick={handleSaveRoute} 
            variant="contained" 
            startIcon={<SaveIcon />}
            disabled={saveRouteMutation.isLoading || !routeName.trim()}
          >
            {saveRouteMutation.isLoading ? 'Saving...' : 'Save Route'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default RoutePlanningPage;