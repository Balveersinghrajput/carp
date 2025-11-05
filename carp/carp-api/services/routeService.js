const axios = require('axios');

/**
 * @file routingService.js
 * @description Routing service using FREE, NO-API-KEY services
 * Uses OSRM (Open Source Routing Machine) - Completely free, no registration needed
 * Uses Nominatim for geocoding - Completely free, no registration needed
 */

const OSRM_BASE_URL = 'https://router.project-osrm.org';
const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org';

// Track last request time to respect rate limits
let lastRequestTime = 0;

/**
 * Calculate route between two points using OSRM (FREE - No API key needed)
 * @param {Object} start - Start coordinates {lat, lng}
 * @param {Object} end - End coordinates {lat, lng}
 * @param {string} profile - Route profile (driving-car, foot-walking, cycling-regular, etc.)
 * @returns {Promise<Object>} Route data with distance, duration, coordinates, instructions
 */
async function calculateRoute(start, end, profile = 'driving-car') {
  try {
    // Validate coordinates
    if (!start || !start.lat || !start.lng || !end || !end.lat || !end.lng) {
      throw new Error('Invalid coordinates provided');
    }

    // Map profile to OSRM profile
    const osrmProfile = mapProfileToOSRM(profile);
    
    // OSRM API call - NO API KEY NEEDED!
    const url = `${OSRM_BASE_URL}/route/v1/${osrmProfile}/${start.lng},${start.lat};${end.lng},${end.lat}`;
    
    const response = await axios.get(url, {
      params: {
        overview: 'full',
        geometries: 'geojson',
        steps: true
      },
      headers: {
        'User-Agent': 'CarbonAwareRoutePlanner/1.0'
      },
      timeout: 10000
    });

    if (!response.data.routes || response.data.routes.length === 0) {
      throw new Error('No route found');
    }

    const route = response.data.routes[0];
    const leg = route.legs[0];

    // Convert coordinates from GeoJSON format
    const coordinates = route.geometry.coordinates.map(coord => ({
      lat: coord[1],
      lng: coord[0]
    }));

    // Extract instructions from steps
    const instructions = leg.steps.map(step => ({
      instruction: step.maneuver?.modifier 
        ? `${step.maneuver.type} ${step.maneuver.modifier}` 
        : step.maneuver?.type || 'Continue',
      distance: step.distance,
      duration: step.duration
    }));

    return {
      distance: route.distance, // meters
      duration: route.duration, // seconds
      coordinates: coordinates,
      instructions: instructions
    };
  } catch (error) {
    console.error('Error calculating route with OSRM:', error.message);
    // Fallback to simple calculation
    return calculateRouteFallback(start, end, profile);
  }
}

/**
 * Map profile names to OSRM profile
 */
function mapProfileToOSRM(profile) {
  const profileMap = {
    'driving-car': 'car',
    'driving': 'car',
    'foot-walking': 'foot',
    'walking': 'foot',
    'walk': 'foot',
    'cycling-regular': 'bike',
    'cycling': 'bike',
    'bike': 'bike'
  };
  return profileMap[profile] || 'car';
}

/**
 * Fallback route calculation using Haversine formula
 * Used when API is unavailable
 */
function calculateRouteFallback(start, end, profile = 'driving-car') {
  const distance = calculateHaversineDistance(start, end);
  const speed = getSpeedForProfile(profile);
  const duration = (distance / speed) * 3600; // seconds

  // Generate simple straight-line coordinates with intermediate points
  const numPoints = 10;
  const coordinates = [];
  
  for (let i = 0; i <= numPoints; i++) {
    const fraction = i / numPoints;
    coordinates.push({
      lat: start.lat + (end.lat - start.lat) * fraction,
      lng: start.lng + (end.lng - start.lng) * fraction
    });
  }

  return {
    distance: distance, // meters
    duration: duration, // seconds
    coordinates: coordinates,
    instructions: [{
      instruction: `Head ${getDirection(start, end)} towards destination`,
      distance: distance,
      duration: duration
    }]
  };
}

/**
 * Calculate Haversine distance between two coordinates
 * @returns {number} Distance in meters
 */
function calculateHaversineDistance(coord1, coord2) {
  const R = 6371000; // Earth's radius in meters
  const dLat = toRadians(coord2.lat - coord1.lat);
  const dLon = toRadians(coord2.lng - coord1.lng);
  
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(coord1.lat)) * Math.cos(toRadians(coord2.lat)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Get average speed for profile (km/h)
 */
function getSpeedForProfile(profile) {
  const speeds = {
    'driving-car': 60,
    'driving': 60,
    'car': 60,
    'foot-walking': 5,
    'foot': 5,
    'walk': 5,
    'walking': 5,
    'cycling-regular': 15,
    'cycling': 15,
    'bike': 15
  };
  return speeds[profile] || 60;
}

/**
 * Get compass direction between two points
 */
function getDirection(start, end) {
  const dLon = end.lng - start.lng;
  const dLat = end.lat - start.lat;
  const angle = Math.atan2(dLon, dLat) * (180 / Math.PI);
  
  const directions = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
  const index = Math.round(((angle + 360) % 360) / 45) % 8;
  return directions[index];
}

/**
 * Geocode an address to coordinates with better error handling
 * Uses Nominatim (OpenStreetMap) - FREE, NO API KEY NEEDED!
 * @param {string} address - Address to geocode
 * @returns {Promise<Object>} Coordinates {lat, lng}
 */
async function geocodeAddress(address) {
  try {
    // Normalize the address
    const normalizedAddress = normalizeAddress(address);
    
    console.log(`Geocoding address: ${normalizedAddress}`);

    // Respect rate limit (1 request per second)
    await respectRateLimit();

    const response = await axios.get(`${NOMINATIM_BASE_URL}/search`, {
      params: {
        q: normalizedAddress,
        format: 'json',
        limit: 5, // Get multiple results
        addressdetails: 1
      },
      headers: {
        'User-Agent': 'CarbonAwareRoutePlanner/1.0',
        'Accept-Language': 'en'
      },
      timeout: 10000
    });

    if (response.data && response.data.length > 0) {
      // Try to find the best match
      const result = findBestMatch(response.data, normalizedAddress);
      
      console.log(`Geocoded "${address}" to: ${result.display_name}`);
      
      return {
        lat: parseFloat(result.lat),
        lng: parseFloat(result.lon),
        display_name: result.display_name
      };
    }

    // If no results, try with alternative spellings
    const alternatives = getAlternativeSpellings(address);
    for (const alt of alternatives) {
      console.log(`Trying alternative spelling: ${alt}`);
      await respectRateLimit();
      
      const altResponse = await axios.get(`${NOMINATIM_BASE_URL}/search`, {
        params: {
          q: alt,
          format: 'json',
          limit: 1,
          addressdetails: 1
        },
        headers: {
          'User-Agent': 'CarbonAwareRoutePlanner/1.0'
        },
        timeout: 10000
      });

      if (altResponse.data && altResponse.data.length > 0) {
        const result = altResponse.data[0];
        console.log(`Found with alternative: ${result.display_name}`);
        return {
          lat: parseFloat(result.lat),
          lng: parseFloat(result.lon),
          display_name: result.display_name
        };
      }
    }

    throw new Error(`Location not found: "${address}". Please try with more specific details (e.g., "Bengaluru, Karnataka, India")`);
  } catch (error) {
    if (error.message.includes('Location not found')) {
      throw error;
    }
    console.error('Geocoding error:', error.message);
    throw new Error(`Unable to find location: "${address}". Please check the spelling or try with more details.`);
  }
}

/**
 * Normalize address for better geocoding results
 */
function normalizeAddress(address) {
  // Common spelling corrections for Indian cities
  const corrections = {
    'bengluru': 'Bengaluru, Karnataka, India',
    'banglore': 'Bengaluru, Karnataka, India',
    'bangalore': 'Bengaluru, Karnataka, India',
    'mumbai': 'Mumbai, Maharashtra, India',
    'bombay': 'Mumbai, Maharashtra, India',
    'delhi': 'Delhi, India',
    'new delhi': 'New Delhi, India',
    'calcutta': 'Kolkata, West Bengal, India',
    'kolkata': 'Kolkata, West Bengal, India',
    'chennai': 'Chennai, Tamil Nadu, India',
    'madras': 'Chennai, Tamil Nadu, India',
    'hyderabad': 'Hyderabad, Telangana, India',
    'pune': 'Pune, Maharashtra, India',
    'poona': 'Pune, Maharashtra, India'
  };

  const lowerAddress = address.toLowerCase().trim();
  
  // Check if it's a common misspelling
  for (const [wrong, correct] of Object.entries(corrections)) {
    if (lowerAddress === wrong || lowerAddress.startsWith(wrong + ',')) {
      return correct;
    }
  }

  // If it's just a city name without country, add India
  if (!lowerAddress.includes('india') && !lowerAddress.includes(',')) {
    return `${address}, India`;
  }

  return address;
}

/**
 * Get alternative spellings for common locations
 */
function getAlternativeSpellings(address) {
  const alternatives = [];
  const lowerAddress = address.toLowerCase();

  // Bengaluru alternatives
  if (lowerAddress.includes('bengl') || lowerAddress.includes('bangl')) {
    alternatives.push('Bangalore, India');
    alternatives.push('Bengaluru, India');
    alternatives.push('Bengaluru, Karnataka, India');
  }

  return alternatives;
}

/**
 * Find the best match from geocoding results
 */
function findBestMatch(results, searchTerm) {
  // Prioritize results from India if search term seems Indian
  const lowerSearch = searchTerm.toLowerCase();
  const isIndianSearch = lowerSearch.includes('india') || 
                         lowerSearch.includes('bengal') || 
                         lowerSearch.includes('mumbai') ||
                         lowerSearch.includes('delhi');

  if (isIndianSearch) {
    const indianResult = results.find(r => 
      r.display_name.toLowerCase().includes('india')
    );
    if (indianResult) return indianResult;
  }

  // Return first result
  return results[0];
}

/**
 * Respect Nominatim rate limit (1 request per second)
 */
async function respectRateLimit() {
  const now = Date.now();
  const timeSinceLastRequest = now - lastRequestTime;
  
  if (timeSinceLastRequest < 1000) {
    const waitTime = 1000 - timeSinceLastRequest;
    await delay(waitTime);
  }
  
  lastRequestTime = Date.now();
}

/**
 * Reverse geocode coordinates to address
 * @param {Object} coords - Coordinates {lat, lng}
 * @returns {Promise<string>} Address
 */
async function reverseGeocode(coords) {
  try {
    await respectRateLimit();

    const response = await axios.get(`${NOMINATIM_BASE_URL}/reverse`, {
      params: {
        lat: coords.lat,
        lon: coords.lng,
        format: 'json'
      },
      headers: {
        'User-Agent': 'CarbonAwareRoutePlanner/1.0'
      },
      timeout: 10000
    });

    return response.data.display_name || 'Unknown location';
  } catch (error) {
    console.error('Reverse geocoding error:', error.message);
    return 'Unknown location';
  }
}

/**
 * Delay helper function
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function toRadians(degrees) {
  return degrees * (Math.PI / 180);
}

module.exports = {
  calculateRoute,
  geocodeAddress,
  reverseGeocode,
  calculateHaversineDistance
};