/**
 * Carbon calculation utilities with fallback emission factors
 */

// Default emission factors (g CO2/km) - used as fallback when database values not available
const DEFAULT_EMISSION_FACTORS = {
  car: {
    gasoline: 120,
    diesel: 130,
    electric: 50,
    hybrid: 80,
    cng: 100
  },
  motorcycle: {
    gasoline: 80,
    electric: 20
  },
  scooter: {
    gasoline: 60,
    electric: 15
  },
  suv: {
    gasoline: 180,
    diesel: 190,
    electric: 70,
    hybrid: 120
  },
  truck: {
    gasoline: 250,
    diesel: 280,
    electric: 100
  },
  van: {
    gasoline: 200,
    diesel: 210,
    electric: 80
  },
  bus: {
    diesel: 100,
    electric: 30
  }
};

/**
 * Calculate CO2 emissions for a trip
 * @param {number} distanceKm - Distance in kilometers
 * @param {string} vehicleType - Type of vehicle (car, motorcycle, suv, etc.)
 * @param {string} fuelType - Fuel type (gasoline, diesel, electric, hybrid, cng)
 * @param {Array} emissionFactors - Array of emission factors from database
 * @returns {number} CO2 emissions in kg
 */
function calculateCO2Emissions(distanceKm, vehicleType, fuelType, emissionFactors = []) {
  try {
    // Normalize inputs
    const normalizedVehicleType = vehicleType.toLowerCase();
    const normalizedFuelType = fuelType.toLowerCase();

    // Try to get emission factor from database
    let co2PerKm = null;
    
    if (emissionFactors && emissionFactors.length > 0) {
      const factor = emissionFactors.find(
        f => f.vehicle_type.toLowerCase() === normalizedVehicleType && 
             f.fuel_type.toLowerCase() === normalizedFuelType
      );
      
      if (factor) {
        co2PerKm = factor.co2_per_km;
      }
    }

    // If not found in database, use default values
    if (co2PerKm === null) {
      console.log(`Using default emission factor for ${normalizedVehicleType} with ${normalizedFuelType}`);
      
      if (DEFAULT_EMISSION_FACTORS[normalizedVehicleType]) {
        co2PerKm = DEFAULT_EMISSION_FACTORS[normalizedVehicleType][normalizedFuelType];
      }
      
      // If still not found, use a generic default based on fuel type
      if (!co2PerKm) {
        co2PerKm = getGenericEmissionFactor(normalizedFuelType);
        console.log(`Using generic emission factor: ${co2PerKm} g CO2/km`);
      }
    }

    // Calculate total emissions (convert from g to kg)
    const emissionsKg = (distanceKm * co2PerKm) / 1000;
    
    return parseFloat(emissionsKg.toFixed(3));
  } catch (error) {
    console.error('Error calculating CO2 emissions:', error);
    // Return a conservative estimate
    return distanceKm * 0.12; // 120g CO2/km default
  }
}

/**
 * Get generic emission factor based on fuel type
 * @param {string} fuelType - Fuel type
 * @returns {number} Emission factor in g CO2/km
 */
function getGenericEmissionFactor(fuelType) {
  const genericFactors = {
    gasoline: 120,
    petrol: 120,
    diesel: 130,
    electric: 50,
    ev: 50,
    hybrid: 80,
    'plug-in hybrid': 60,
    cng: 100,
    lpg: 110,
    hydrogen: 0
  };
  
  return genericFactors[fuelType] || 120; // Default to gasoline if unknown
}

/**
 * Calculate eco-mode emissions (walking, cycling, transit)
 * @param {number} distanceKm - Distance in kilometers
 * @param {string} mode - Travel mode
 * @returns {number} CO2 emissions in kg
 */
function getEcoModeEmissions(distanceKm, mode) {
  const emissionFactors = {
    walking: 0,
    cycling: 0,
    transit: 40, // g CO2/km per passenger
    bus: 100, // g CO2/km per passenger
    train: 30, // g CO2/km per passenger
    metro: 20, // g CO2/km per passenger
    tram: 25 // g CO2/km per passenger
  };

  const co2PerKm = emissionFactors[mode.toLowerCase()] || 0;
  return (distanceKm * co2PerKm) / 1000; // Convert to kg
}

/**
 * Calculate eco score (0-100)
 * Higher score = more eco-friendly
 * @param {number} co2EmissionsKg - CO2 emissions in kg
 * @param {number} distanceKm - Distance in kilometers
 * @param {string} mode - Travel mode
 * @returns {number} Eco score (0-100)
 */
function calculateEcoScore(co2EmissionsKg, distanceKm, mode) {
  try {
    // Base score starts at 100
    let score = 100;

    // Deduct points based on emissions per km
    const emissionsPerKm = co2EmissionsKg / distanceKm;

    if (mode === 'walking' || mode === 'cycling') {
      return 100; // Perfect score for zero-emission modes
    }

    if (mode === 'transit' || mode === 'bus' || mode === 'train') {
      return 90; // Very high score for public transport
    }

    // For vehicles, calculate based on emissions
    // 0-50g/km: 90-100 points (electric vehicles)
    // 50-100g/km: 70-90 points (hybrids, small cars)
    // 100-150g/km: 50-70 points (average cars)
    // 150-200g/km: 30-50 points (SUVs)
    // 200+ g/km: 0-30 points (trucks, large vehicles)

    if (emissionsPerKm <= 0.05) {
      score = 90 + (0.05 - emissionsPerKm) * 200;
    } else if (emissionsPerKm <= 0.1) {
      score = 70 + (0.1 - emissionsPerKm) * 400;
    } else if (emissionsPerKm <= 0.15) {
      score = 50 + (0.15 - emissionsPerKm) * 400;
    } else if (emissionsPerKm <= 0.2) {
      score = 30 + (0.2 - emissionsPerKm) * 400;
    } else {
      score = Math.max(0, 30 - (emissionsPerKm - 0.2) * 100);
    }

    return Math.round(Math.max(0, Math.min(100, score)));
  } catch (error) {
    console.error('Error calculating eco score:', error);
    return 50; // Default moderate score
  }
}

/**
 * Calculate CO2 savings compared to baseline (gasoline car)
 * @param {number} actualEmissionsKg - Actual CO2 emissions in kg
 * @param {number} distanceKm - Distance in kilometers
 * @returns {number} CO2 savings in kg
 */
function calculateCO2Savings(actualEmissionsKg, distanceKm) {
  const baselineEmissionsPerKm = 0.12; // 120g CO2/km for average gasoline car
  const baselineEmissionsKg = distanceKm * baselineEmissionsPerKm;
  return Math.max(0, baselineEmissionsKg - actualEmissionsKg);
}

/**
 * Get emission factor from database or fallback
 * @param {string} vehicleType - Vehicle type
 * @param {string} fuelType - Fuel type
 * @param {Array} emissionFactors - Database emission factors
 * @returns {number} Emission factor in g CO2/km
 */
function getEmissionFactor(vehicleType, fuelType, emissionFactors = []) {
  const normalizedVehicleType = vehicleType.toLowerCase();
  const normalizedFuelType = fuelType.toLowerCase();

  // Try database first
  if (emissionFactors && emissionFactors.length > 0) {
    const factor = emissionFactors.find(
      f => f.vehicle_type.toLowerCase() === normalizedVehicleType && 
           f.fuel_type.toLowerCase() === normalizedFuelType
    );
    
    if (factor) {
      return factor.co2_per_km;
    }
  }

  // Use default values
  if (DEFAULT_EMISSION_FACTORS[normalizedVehicleType]) {
    const value = DEFAULT_EMISSION_FACTORS[normalizedVehicleType][normalizedFuelType];
    if (value) return value;
  }

  // Generic fallback
  return getGenericEmissionFactor(normalizedFuelType);
}

module.exports = {
  calculateCO2Emissions,
  getEcoModeEmissions,
  calculateEcoScore,
  calculateCO2Savings,
  getEmissionFactor,
  DEFAULT_EMISSION_FACTORS
};