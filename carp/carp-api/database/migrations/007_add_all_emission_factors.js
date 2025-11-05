/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = async function(knex) {
    // Delete existing emission factors to avoid conflicts
    await knex('emission_factors').del();
  
    // Insert comprehensive emission factors
    await knex('emission_factors').insert([
      // Motorcycles
      {
        vehicle_type: 'motorcycle',
        fuel_type: 'gasoline',
        co2_per_km: 80,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'motorcycle',
        fuel_type: 'electric',
        co2_per_km: 20,
        source: 'EPA 2024',
        is_active: true
      },
  
      // Cars
      {
        vehicle_type: 'car',
        fuel_type: 'gasoline',
        co2_per_km: 120,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'car',
        fuel_type: 'diesel',
        co2_per_km: 130,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'car',
        fuel_type: 'electric',
        co2_per_km: 50,
        source: 'EPA 2024 (includes electricity generation)',
        is_active: true
      },
      {
        vehicle_type: 'car',
        fuel_type: 'hybrid',
        co2_per_km: 80,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'car',
        fuel_type: 'cng',
        co2_per_km: 100,
        source: 'EPA 2024',
        is_active: true
      },
  
      // SUVs
      {
        vehicle_type: 'suv',
        fuel_type: 'gasoline',
        co2_per_km: 180,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'suv',
        fuel_type: 'diesel',
        co2_per_km: 190,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'suv',
        fuel_type: 'electric',
        co2_per_km: 70,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'suv',
        fuel_type: 'hybrid',
        co2_per_km: 120,
        source: 'EPA 2024',
        is_active: true
      },
  
      // Trucks
      {
        vehicle_type: 'truck',
        fuel_type: 'gasoline',
        co2_per_km: 250,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'truck',
        fuel_type: 'diesel',
        co2_per_km: 280,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'truck',
        fuel_type: 'electric',
        co2_per_km: 100,
        source: 'EPA 2024',
        is_active: true
      },
  
      // Vans
      {
        vehicle_type: 'van',
        fuel_type: 'gasoline',
        co2_per_km: 200,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'van',
        fuel_type: 'diesel',
        co2_per_km: 210,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'van',
        fuel_type: 'electric',
        co2_per_km: 80,
        source: 'EPA 2024',
        is_active: true
      },
  
      // Scooters
      {
        vehicle_type: 'scooter',
        fuel_type: 'gasoline',
        co2_per_km: 60,
        source: 'EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'scooter',
        fuel_type: 'electric',
        co2_per_km: 15,
        source: 'EPA 2024',
        is_active: true
      },
  
      // Buses (for reference)
      {
        vehicle_type: 'bus',
        fuel_type: 'diesel',
        co2_per_km: 100,
        source: 'Per passenger EPA 2024',
        is_active: true
      },
      {
        vehicle_type: 'bus',
        fuel_type: 'electric',
        co2_per_km: 30,
        source: 'Per passenger EPA 2024',
        is_active: true
      },
  
      // Transit (per passenger)
      {
        vehicle_type: 'transit',
        fuel_type: 'mixed',
        co2_per_km: 40,
        source: 'Average public transport EPA 2024',
        is_active: true
      }
    ]);
  };
  
  /**
   * @param { import("knex").Knex } knex
   * @returns { Promise<void> }
   */
  exports.down = async function(knex) {
    await knex('emission_factors').del();
  };