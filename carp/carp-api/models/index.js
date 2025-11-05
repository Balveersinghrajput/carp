const User = require('./User');
const Vehicle = require('./Vehicle');
const Trip = require('./Trip');
const Dashboard = require('./Dashboard');
const RoutePlanning = require('./RoutePlanning');

/**
 * @description Models index file - exports all models
 * All models use local routing calculations with Leaflet for visualization
 * No external API keys required for carbon-aware route planning
 */
module.exports = {
  User,
  Vehicle,
  Trip,
  Dashboard,
  RoutePlanning
};