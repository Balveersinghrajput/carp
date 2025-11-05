import { Alert, Box, CircularProgress } from '@mui/material';
import 'leaflet/dist/leaflet.css';
import React, { useEffect, useRef, useState } from 'react';

interface LeafletMapProps {
  center: { lat: number; lng: number };
  zoom: number;
  routes?: any[];
  markers?: any[];
  sx?: any;
}

const LeafletMap: React.FC<LeafletMapProps> = ({ center, zoom, routes = [], markers = [], sx }) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const layersRef = useRef<any[]>([]);

  useEffect(() => {
    // Load Leaflet CSS
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css';
    document.head.appendChild(link);

    // Load Leaflet JS
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js';
    script.onload = () => setIsLoaded(true);
    script.onerror = () => setError('Failed to load map library');
    document.head.appendChild(script);

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
      }
    };
  }, []);

  useEffect(() => {
    if (isLoaded && mapRef.current && !mapInstance.current && (window as any).L) {
      try {
        const L = (window as any).L;
        
        const map = L.map(mapRef.current).setView([center.lat, center.lng], zoom);
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© OpenStreetMap contributors',
          maxZoom: 19
        }).addTo(map);

        mapInstance.current = map;
      } catch (err) {
        console.error('Error initializing map:', err);
        setError('Failed to initialize map');
      }
    }
  }, [isLoaded, center.lat, center.lng, zoom]);

  // Update routes
  useEffect(() => {
    if (mapInstance.current && (window as any).L && routes.length > 0) {
      const L = (window as any).L;
      
      // Clear existing layers
      layersRef.current.forEach(layer => layer.remove());
      layersRef.current = [];

      // Add new routes
      routes.forEach((route, idx) => {
        const coordinates = route.route_data?.coordinates || [];
        if (coordinates.length > 0) {
          const polyline = L.polyline(
            coordinates.map((c: any) => [c.lat, c.lng]),
            {
              color: idx === 0 ? '#10b981' : '#94a3b8',
              weight: idx === 0 ? 4 : 2,
              opacity: 0.7
            }
          ).addTo(mapInstance.current);

          polyline.bindPopup(`
            <strong>${route.travel_mode}</strong><br/>
            Distance: ${route.distance_km?.toFixed(2)} km<br/>
            CO₂: ${route.co2_emissions_kg?.toFixed(2)} kg
          `);

          layersRef.current.push(polyline);
        }
      });

      // Fit bounds to show all routes
      if (layersRef.current.length > 0) {
        const group = L.featureGroup(layersRef.current);
        mapInstance.current.fitBounds(group.getBounds(), { padding: [50, 50] });
      }
    }
  }, [routes]);

  // Update markers
  useEffect(() => {
    if (mapInstance.current && (window as any).L && markers.length > 0) {
      const L = (window as any).L;
      
      markers.forEach((markerData: any) => {
        const marker = L.marker([markerData.lat, markerData.lng]).addTo(mapInstance.current);
        if (markerData.popup) {
          marker.bindPopup(markerData.popup);
        }
        layersRef.current.push(marker);
      });
    }
  }, [markers]);

  if (error) {
    return (
      <Box sx={{ width: '100%', height: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center', ...sx }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  if (!isLoaded) {
    return (
      <Box sx={{ width: '100%', height: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center', ...sx }}>
        <CircularProgress />
      </Box>
    );
  }

  return <Box ref={mapRef} sx={{ width: '100%', height: '400px', ...sx }} />;
};

export default LeafletMap;