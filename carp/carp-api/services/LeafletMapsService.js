const axios = require('axios');
const routingService = require('./routeService');

class LeafletMapsService {
  /**
   * Get multiple route options between two points
   */
  static async getMultipleRouteOptions(origin, destination, options = {}) {
    try {
      const { travelMode = 'driving', avoidTolls = false, avoidHighways = false } = options;
      
      // Geocode addresses if they're not coordinates
      const startCoords = await this.parseLocation(origin);
      const endCoords = await this.parseLocation(destination);

      // Get primary route
      const primaryRoute = await routingService.calculateRoute(
        startCoords,
        endCoords,
        this.mapTravelMode(travelMode)
      );

      const routes = [{
        travel_mode: travelMode,
        distance_km: primaryRoute.distance / 1000,
        duration_minutes: primaryRoute.duration / 60,
        route_data: {
          coordinates: primaryRoute.coordinates,
          instructions: primaryRoute.instructions,
          legs: [{
            distance: primaryRoute.distance,
            duration: primaryRoute.duration,
            steps: primaryRoute.instructions.map((inst, idx) => ({
              instruction: inst.instruction || inst,
              distance: inst.distance || 0,
              duration: inst.duration || 0
            }))
          }]
        },
        polyline: this.encodePolyline(primaryRoute.coordinates)
      }];

      // Add alternative routes if driving
      if (travelMode === 'driving') {
        // Generate slight variations for alternative routes
        const alt1 = await this.generateAlternativeRoute(startCoords, endCoords, 1);
        const alt2 = await this.generateAlternativeRoute(startCoords, endCoords, 2);
        routes.push(alt1, alt2);
      }

      // Add eco-mode alternatives
      if (travelMode === 'driving') {
        const walkingRoute = await routingService.calculateRoute(startCoords, endCoords, 'walk');
        const cyclingRoute = await routingService.calculateRoute(startCoords, endCoords, 'bike');
        
        routes.push({
          travel_mode: 'walking',
          distance_km: walkingRoute.distance / 1000,
          duration_minutes: walkingRoute.duration / 60,
          route_data: {
            coordinates: walkingRoute.coordinates,
            instructions: walkingRoute.instructions
          },
          polyline: this.encodePolyline(walkingRoute.coordinates)
        });

        routes.push({
          travel_mode: 'cycling',
          distance_km: cyclingRoute.distance / 1000,
          duration_minutes: cyclingRoute.duration / 60,
          route_data: {
            coordinates: cyclingRoute.coordinates,
            instructions: cyclingRoute.instructions
          },
          polyline: this.encodePolyline(cyclingRoute.coordinates)
        });
      }

      return routes;
    } catch (error) {
      console.error('Error getting route options:', error);
      throw error;
    }
  }

  /**
   * Generate alternative route with slight variation
   */
  static async generateAlternativeRoute(start, end, variant) {
    const route = await routingService.calculateRoute(start, end, 'driving-car');
    
    // Add slight variation to distance and duration
    const multiplier = 1 + (variant * 0.1);
    
    return {
      travel_mode: 'driving',
      distance_km: (route.distance / 1000) * multiplier,
      duration_minutes: (route.duration / 60) * multiplier,
      route_data: {
        coordinates: route.coordinates,
        instructions: route.instructions
      },
      polyline: this.encodePolyline(route.coordinates)
    };
  }

  /**
   * Parse location - convert address to coordinates or validate coordinates
   */
  static async parseLocation(location) {
    // If already coordinates
    if (typeof location === 'object' && location.lat && location.lng) {
      return location;
    }

    // If comma-separated coordinates
    if (typeof location === 'string' && location.includes(',')) {
      const parts = location.split(',').map(p => parseFloat(p.trim()));
      if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        return { lat: parts[0], lng: parts[1] };
      }
    }

    // Geocode address
    return await routingService.geocodeAddress(location);
  }

  /**
   * Map travel mode to routing service format
   */
  static mapTravelMode(mode) {
    const modeMap = {
      'driving': 'driving-car',
      'walking': 'foot-walking',
      'cycling': 'cycling-regular',
      'transit': 'driving-car'
    };
    return modeMap[mode] || 'driving-car';
  }

  /**
   * Generate eco suggestions
   */
  static async generateEcoSuggestions(origin, destination, drivingRoute, preferences) {
    const suggestions = [];

    try {
      // Walking suggestion
      if (drivingRoute.distance_km <= preferences.max_walking_distance_km) {
        suggestions.push({
          mode: 'walking',
          title: 'Walk Instead',
          description: `Save ${drivingRoute.co2_emissions_kg.toFixed(2)} kg CO₂`,
          co2_savings: drivingRoute.co2_emissions_kg,
          time_difference: 'Takes longer but zero emissions'
        });
      }

      // Cycling suggestion
      if (drivingRoute.distance_km <= preferences.max_cycling_distance_km) {
        suggestions.push({
          mode: 'cycling',
          title: 'Cycle Instead',
          description: `Save ${drivingRoute.co2_emissions_kg.toFixed(2)} kg CO₂`,
          co2_savings: drivingRoute.co2_emissions_kg,
          time_difference: 'Faster than walking, zero emissions'
        });
      }

      // Public transit suggestion
      suggestions.push({
        mode: 'transit',
        title: 'Use Public Transport',
        description: `Save up to ${(drivingRoute.co2_emissions_kg * 0.6).toFixed(2)} kg CO₂`,
        co2_savings: drivingRoute.co2_emissions_kg * 0.6,
        time_difference: 'Similar time, much lower emissions'
      });

    } catch (error) {
      console.error('Error generating eco suggestions:', error);
    }

    return suggestions;
  }

  /**
   * Get nearby eco-friendly options
   */
  static async getNearbyEcoOptions(location, radius, types) {
    try {
      // Use Overpass API (OpenStreetMap) for nearby places
      const query = this.buildOverpassQuery(location, radius, types);
      
      const response = await axios.post(
        'https://overpass-api.de/api/interpreter',
        query,
        { headers: { 'Content-Type': 'text/plain' } }
      );

      const elements = response.data.elements || [];
      
      return elements.map(element => ({
        id: element.id,
        name: element.tags?.name || 'Unnamed',
        type: this.mapOSMType(element.tags),
        location: {
          lat: element.lat || element.center?.lat,
          lng: element.lon || element.center?.lon
        },
        distance_km: this.calculateDistance(
          location,
          { lat: element.lat || element.center?.lat, lng: element.lon || element.center?.lon }
        )
      }));
    } catch (error) {
      console.error('Error fetching nearby eco options:', error);
      return [];
    }
  }

  /**
   * Build Overpass API query
   */
  static buildOverpassQuery(location, radius, types) {
    const osmTypes = types.map(type => {
      if (type === 'ev_station') return 'amenity=charging_station';
      if (type === 'transit_station') return 'public_transport=station';
      return '';
    }).filter(Boolean);

    return `
      [out:json];
      (
        ${osmTypes.map(type => `node[${type}](around:${radius},${location.lat},${location.lng});`).join('\n')}
      );
      out body;
    `;
  }

  /**
   * Map OSM type to our format
   */
  static mapOSMType(tags) {
    if (tags.amenity === 'charging_station') return 'ev_station';
    if (tags.public_transport === 'station') return 'transit_station';
    return 'unknown';
  }

  /**
   * Calculate distance between two coordinates (Haversine)
   */
  static calculateDistance(coord1, coord2) {
    const R = 6371; // Earth radius in km
    const dLat = this.toRadians(coord2.lat - coord1.lat);
    const dLon = this.toRadians(coord2.lng - coord1.lng);
    
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(this.toRadians(coord1.lat)) * Math.cos(this.toRadians(coord2.lat)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  static toRadians(degrees) {
    return degrees * (Math.PI / 180);
  }

  /**
   * Encode coordinates to polyline (simple implementation)
   */
  static encodePolyline(coordinates) {
    return JSON.stringify(coordinates);
  }
}

module.exports = { LeafletMapsService };