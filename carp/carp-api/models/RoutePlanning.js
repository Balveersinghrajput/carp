const { db } = require('../database/connection');
const { VehicleService } = require('../services/vehicleService');
const { calculateCO2Emissions, calculateEcoScore, getEcoModeEmissions } = require('../utils/carbonCalculation');
const { createError } = require('../middleware/errorHandler');

/**
 * @class RoutePlanning
 * @description Route planning model for carbon-aware route planning operations
 * Uses local calculations with Leaflet for visualization - No external APIs required
 */
class RoutePlanning {
  /**
   * Plan carbon-aware route
   * @param {Object} params - Route planning parameters
   * @returns {Promise<Object>} Route planning result
   */
  static async planRoute(params) {
    // Import the service - use lowercase 'l' to match filename
    // const { LeafletMapsService } = require('../services/leafletMapsService');
    const {LeafletMapsService} = require('../services/LeafletMapsService');
    
    try {
      const {
        origin,
        destination,
        vehicle_id,
        travel_mode,
        avoid_tolls,
        avoid_highways,
        prefer_eco_routes,
        userId
      } = params;

      // Get user preferences
      const preferences = await this.getUserPreferences(userId);

      // Get vehicle for emission calculation
      let vehicle = null;
      if (vehicle_id) {
        vehicle = await VehicleService.getVehicleById(vehicle_id, userId);
      } else {
        vehicle = await VehicleService.getDefaultVehicle(userId);
      }

      if (!vehicle && travel_mode !== 'walking' && travel_mode !== 'cycling' && travel_mode !== 'transit') {
        throw createError('No vehicle found. Please add a vehicle or select a non-driving travel mode.', 400);
      }

      // Get emission factors
      const emissionFactors = await this.getEmissionFactors();

      // Get route options using local calculations
      const routeOptions = await LeafletMapsService.getMultipleRouteOptions(
        origin,
        destination,
        {
          avoidTolls: avoid_tolls || preferences.avoid_tolls,
          avoidHighways: avoid_highways || preferences.avoid_highways,
          travelMode: travel_mode || preferences.default_travel_mode
        }
      );

      // Calculate emissions and eco scores for each route
      const enrichedRoutes = [];
      let totalCO2Saved = 0;

      for (const route of routeOptions) {
        let co2Emissions = 0;

        if (route.travel_mode === 'driving' && vehicle) {
          // Calculate emissions for driving
          co2Emissions = calculateCO2Emissions(
            route.distance_km,
            vehicle.vehicle_type,
            vehicle.fuel_type || 'gasoline',
            emissionFactors
          );
        } else {
          // Use eco mode emissions (walking, cycling, transit)
          co2Emissions = getEcoModeEmissions(route.distance_km, route.travel_mode);
        }

        const ecoScore = calculateEcoScore(co2Emissions, route.distance_km, route.travel_mode);

        enrichedRoutes.push({
          ...route,
          co2_emissions_kg: co2Emissions,
          eco_score: ecoScore
        });

        // Calculate total CO2 savings (compared to driving)
        if (route.travel_mode !== 'driving') {
          const drivingRoute = enrichedRoutes.find(r => r.travel_mode === 'driving');
          if (drivingRoute) {
            totalCO2Saved += Math.max(0, drivingRoute.co2_emissions_kg - co2Emissions);
          }
        }
      }

      // Generate eco suggestions
      const drivingRoute = enrichedRoutes.find(r => r.travel_mode === 'driving');
      const ecoSuggestions = drivingRoute ?
        await LeafletMapsService.generateEcoSuggestions(
          origin,
          destination,
          drivingRoute,
          preferences
        ) : [];

      return {
        origin,
        destination,
        routes: enrichedRoutes.sort((a, b) => b.eco_score - a.eco_score), // Sort by eco_score descending
        eco_suggestions: ecoSuggestions,
        total_co2_saved_kg: totalCO2Saved
      };
    } catch (error) {
      console.error('Route planning error:', error);
      throw error;
    }
  }

  /**
   * Get route alternatives with emissions and eco scores
   * @param {Object} params - Route parameters
   * @returns {Promise<Object>} Route alternatives with emissions data
   */
  static async getRouteAlternatives(params) {
    const {LeafletMapsService} = require('../services/LeafletMapsService');
    
    try {
      const {
        origin,
        destination,
        vehicle_id,
        travel_mode,
        avoid_tolls,
        avoid_highways,
        userId
      } = params;

      // Get user preferences
      const preferences = await this.getUserPreferences(userId);

      // Get vehicle for emission calculation
      let vehicle = null;
      if (vehicle_id) {
        vehicle = await VehicleService.getVehicleById(vehicle_id, userId);
      } else {
        vehicle = await VehicleService.getDefaultVehicle(userId);
      }

      // Get emission factors
      const emissionFactors = await this.getEmissionFactors();

      // Get route options using local calculations
      const routeOptions = await LeafletMapsService.getMultipleRouteOptions(
        origin,
        destination,
        {
          avoidTolls: avoid_tolls || preferences.avoid_tolls,
          avoidHighways: avoid_highways || preferences.avoid_highways,
          travelMode: travel_mode || preferences.default_travel_mode
        }
      );

      // Calculate emissions and eco scores for each route
      const alternatives = [];

      for (const route of routeOptions) {
        let co2Emissions = 0;

        if (route.travel_mode === 'driving' && vehicle) {
          // Calculate emissions for driving
          co2Emissions = calculateCO2Emissions(
            route.distance_km,
            vehicle.vehicle_type,
            vehicle.fuel_type || 'gasoline',
            emissionFactors
          );
        } else {
          // Use eco mode emissions
          co2Emissions = getEcoModeEmissions(route.distance_km, route.travel_mode);
        }

        const ecoScore = calculateEcoScore(co2Emissions, route.distance_km, route.travel_mode);

        alternatives.push({
          ...route,
          co2_emissions_kg: co2Emissions,
          eco_score: ecoScore
        });
      }

      return {
        origin,
        destination,
        alternatives: alternatives.sort((a, b) => b.eco_score - a.eco_score)
      };
    } catch (error) {
      console.error('Get route alternatives error:', error);
      throw error;
    }
  }

  /**
   * Get route history with pagination and filters
   * @param {number} userId - User ID
   * @param {Object} options - Query options
   * @returns {Promise<Object>} Route history with pagination
   */
  static async getRouteHistory(userId, options = {}) {
    try {
      let query = db('trips')
        .where('user_id', userId)
        .where('is_saved', true);

      let countQuery = db('trips')
        .where('user_id', userId)
        .where('is_saved', true)
        .count('id as count');

      // Apply filters
      if (options.travel_mode) {
        query = query.where('travel_mode', options.travel_mode);
        countQuery = countQuery.where('travel_mode', options.travel_mode);
      }

      if (options.date_from) {
        query = query.where('created_at', '>=', options.date_from);
        countQuery = countQuery.where('created_at', '>=', options.date_from);
      }

      if (options.date_to) {
        query = query.where('created_at', '<=', options.date_to);
        countQuery = countQuery.where('created_at', '<=', options.date_to);
      }

      // Get total count
      const totalResult = await countQuery.first();
      const total = parseInt(totalResult?.count) || 0;

      // Apply pagination
      const page = options.page || 1;
      const limit = options.limit || 10;
      const offset = (page - 1) * limit;

      query = query
        .orderBy('created_at', 'desc')
        .limit(limit)
        .offset(offset);

      const trips = await query;

      // Parse route_data JSON strings
      const parsedTrips = trips.map(trip => ({
        ...trip,
        route_data: typeof trip.route_data === 'string' ? JSON.parse(trip.route_data) : trip.route_data
      }));

      return {
        trips: parsedTrips,
        total_count: total,
        pagination: {
          page,
          limit,
          total_pages: Math.ceil(total / limit),
          has_next: page * limit < total,
          has_prev: page > 1
        }
      };
    } catch (error) {
      console.error('Get route history error:', error);
      throw error;
    }
  }

  /**
   * Save a trip
   * @param {number} userId - User ID
   * @param {Object} tripData - Trip data
   * @returns {Promise<Object>} Saved trip
   */
  static async saveTrip(userId, tripData) {
    try {
      const [tripId] = await db('trips').insert({
        user_id: userId,
        vehicle_id: tripData.vehicle_id || null,
        origin_name: tripData.origin_name,
        destination_name: tripData.destination_name,
        origin_lat: tripData.origin_lat,
        origin_lng: tripData.origin_lng,
        destination_lat: tripData.destination_lat,
        destination_lng: tripData.destination_lng,
        route_data: JSON.stringify(tripData.route_data),
        distance_km: tripData.distance_km,
        duration_minutes: tripData.duration_minutes,
        co2_emissions_kg: tripData.co2_emissions_kg,
        travel_mode: tripData.travel_mode,
        is_saved: true,
        planned_date: tripData.planned_date ? new Date(tripData.planned_date) : null
      });

      const trip = await this.getTripById(tripId, userId);
      if (!trip) {
        throw createError('Failed to save trip', 500);
      }

      return trip;
    } catch (error) {
      console.error('Save trip error:', error);
      throw error;
    }
  }

  /**
   * Get trip by ID
   * @param {number} tripId - Trip ID
   * @param {number} userId - User ID
   * @returns {Promise<Object|null>} Trip object or null
   */
  static async getTripById(tripId, userId) {
    try {
      const trip = await db('trips')
        .where('id', tripId)
        .where('user_id', userId)
        .first();

      if (!trip) {
        return null;
      }

      // Parse route_data JSON string
      return {
        ...trip,
        route_data: typeof trip.route_data === 'string' ? JSON.parse(trip.route_data) : trip.route_data
      };
    } catch (error) {
      console.error('Get trip by ID error:', error);
      throw error;
    }
  }

  /**
   * Delete saved trip
   * @param {number} tripId - Trip ID
   * @param {number} userId - User ID
   */
  static async deleteTrip(tripId, userId) {
    try {
      const result = await db('trips')
        .where('id', tripId)
        .where('user_id', userId)
        .del();

      if (result === 0) {
        throw createError('Trip not found', 404);
      }
    } catch (error) {
      console.error('Delete trip error:', error);
      throw error;
    }
  }

  /**
   * Get eco suggestions for a route
   * @param {Object} params - Route parameters
   * @returns {Promise<Object>} Eco suggestions
   */
  static async getEcoSuggestions(params) {
    const {LeafletMapsService} = require('../services/LeafletMapsService');
    
    try {
      const {
        origin,
        destination,
        vehicle_id,
        userId
      } = params;

      // Get user preferences
      const preferences = await this.getUserPreferences(userId);

      // Get vehicle for emission calculation
      let vehicle = null;
      if (vehicle_id) {
        vehicle = await VehicleService.getVehicleById(vehicle_id, userId);
      } else {
        vehicle = await VehicleService.getDefaultVehicle(userId);
      }

      // Get emission factors
      const emissionFactors = await this.getEmissionFactors();

      // Get driving route for comparison using local calculations
      const drivingRoutes = await LeafletMapsService.getMultipleRouteOptions(
        origin,
        destination,
        {
          avoidTolls: preferences.avoid_tolls,
          avoidHighways: preferences.avoid_highways,
          travelMode: 'driving'
        }
      );

      const drivingRoute = drivingRoutes.find(route => route.travel_mode === 'driving');

      if (!drivingRoute) {
        throw createError('Unable to find driving route for comparison', 400);
      }

      // Calculate emissions for driving route
      let drivingEmissions = 0;
      if (vehicle) {
        drivingEmissions = calculateCO2Emissions(
          drivingRoute.distance_km,
          vehicle.vehicle_type,
          vehicle.fuel_type || 'gasoline',
          emissionFactors
        );
      }

      // Generate eco suggestions
      const suggestions = await LeafletMapsService.generateEcoSuggestions(
        origin,
        destination,
        { ...drivingRoute, co2_emissions_kg: drivingEmissions },
        preferences
      );

      return {
        origin,
        destination,
        driving_route: {
          ...drivingRoute,
          co2_emissions_kg: drivingEmissions
        },
        eco_suggestions: suggestions
      };
    } catch (error) {
      console.error('Get eco suggestions error:', error);
      throw error;
    }
  }

  /**
   * Get nearby eco options (EV stations, public transit)
   * Note: This uses Overpass API (OpenStreetMap) - free and open source
   * @param {Object} params - Location parameters
   * @returns {Promise<Object>} Nearby eco options
   */
  static async getNearbyEcoOptions(params) {
    const {LeafletMapsService} = require('../services/LeafletMapsService');
    
    try {
      const {
        latitude,
        longitude,
        radius = 1000,
        userId
      } = params;

      // Query OpenStreetMap for eco-friendly options (no API key needed)
      const ecoOptions = await LeafletMapsService.getNearbyEcoOptions(
        { lat: latitude, lng: longitude },
        radius,
        ['ev_station', 'transit_station']
      );

      // Calculate potential CO2 savings for each option
      const enrichedOptions = ecoOptions.map(option => {
        let potentialSavings = 0;

        if (option.type === 'ev_station') {
          // Estimate savings compared to gasoline vehicle
          potentialSavings = option.distance_km * 0.12; // ~120g CO2/km for gas vs ~0 for EV
        } else if (option.type === 'transit_station') {
          // Estimate savings for public transit
          potentialSavings = option.distance_km * 0.08; // ~80g CO2/km savings
        }

        return {
          ...option,
          potential_co2_savings_kg: potentialSavings
        };
      });

      return {
        location: { lat: latitude, lng: longitude },
        radius,
        eco_options: enrichedOptions
      };
    } catch (error) {
      console.error('Get nearby eco options error:', error);
      throw error;
    }
  }

  /**
   * Get user preferences
   * @param {number} userId - User ID
   * @returns {Promise<Object>} User preferences
   */
  static async getUserPreferences(userId) {
    try {
      const preferences = await db('user_preferences')
        .where('user_id', userId)
        .first();

      return preferences || {
        avoid_tolls: false,
        avoid_highways: false,
        prefer_eco_routes: true,
        max_walking_distance_km: 2.0,
        max_cycling_distance_km: 10.0,
        default_travel_mode: 'driving'
      };
    } catch (error) {
      console.error('Get user preferences error:', error);
      return {
        avoid_tolls: false,
        avoid_highways: false,
        prefer_eco_routes: true,
        max_walking_distance_km: 2.0,
        max_cycling_distance_km: 10.0,
        default_travel_mode: 'driving'
      };
    }
  }

  /**
   * Get emission factors
   * @returns {Promise<Array>} Array of emission factors
   */
  static async getEmissionFactors() {
    try {
      const factors = await db('emission_factors')
        .where('is_active', true);

      return factors;
    } catch (error) {
      console.error('Get emission factors error:', error);
      throw error;
    }
  }
}

module.exports = RoutePlanning;