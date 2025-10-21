import * as THREE from 'three';

const EARTH_RADIUS_KM = 6371;
// Increased scale for potentially better visual separation, adjust as needed
const KM_TO_WORLD_SCALE = 2000; 

/**
 * Converts degrees to radians.
 */
function deg2rad(deg) {
  return deg * (Math.PI / 180);
}

/**
 * Simple Equirectangular projection relative to an origin point.
 * Converts Lat/Lon difference from origin to world XZ coordinates (Y=0).
 * @param {number} lat Latitude of the point.
 * @param {number} lon Longitude of the point.
 * @param {number} originLat Latitude of the origin.
 * @param {number} originLon Longitude of the origin.
 * @returns {THREE.Vector3} THREE.Vector3(x, 0, z) world coordinates.
 */
export function latLonToWorldVector3(lat, lon, originLat, originLon) {
  // Calculate distance for 1 degree Lat/Lon at the origin latitude
  const degLatKm = EARTH_RADIUS_KM * (Math.PI / 180);
  const degLonKm = degLatKm * Math.cos(deg2rad(originLat)); 

  // Calculate difference in degrees
  const deltaLat = lat - originLat;
  const deltaLon = lon - originLon;

  // Convert difference to world units (Z is negative North for Three.js convention)
  const worldX = deltaLon * degLonKm * KM_TO_WORLD_SCALE;
  const worldZ = - (deltaLat * degLatKm * KM_TO_WORLD_SCALE); 

  return new THREE.Vector3(worldX, 0, worldZ); 
}

/**
 * Processes a track defined by Lat/Lon coordinates for 3D rendering.
 * Converts coordinates using a specified origin, smooths path, samples points.
 * @param {Array<Array<number>>} latLonTrackCoords Array of [lat, lon] points.
 * @param {Array<number>} originCoords [latitude, longitude] of the reference origin.
 * @param {string} trackType Type of track ('circuit' or 'a-to-b').
 * @returns {Array<THREE.Vector3>|null} Array of THREE.Vector3 points or null.
 */
export function processTrackFor3D(latLonTrackCoords, originCoords, trackType) {
  if (!latLonTrackCoords || latLonTrackCoords.length < 2) {
    console.warn('processTrackFor3D: Invalid track coordinates provided.');
    return null;
  }
  if (!originCoords || originCoords.length < 2) {
      console.warn('processTrackFor3D: Invalid originCoords provided.');
      return null;
  }

  const [originLat, originLon] = originCoords;

  // 1. Convert Lat/Lon to World Coordinates
  const worldPoints = latLonTrackCoords.map(point => {
    return latLonToWorldVector3(point[0], point[1], originLat, originLon);
  });

  // 2. Create a smooth curve
  const isCircuit = trackType === 'circuit';
  const curve = new THREE.CatmullRomCurve3(
    worldPoints, 
    isCircuit, // closed - true for circuit, false otherwise
    'centripetal' // curveType
  ); 

  // 3. Sample points
  const numPoints = Math.max(100, latLonTrackCoords.length * 5);
  const sampledPoints = curve.getPoints(numPoints);

  console.log(`Processed ${trackType} track: ${latLonTrackCoords.length} input points -> ${sampledPoints.length} smoothed points.`);
  return sampledPoints;
} 