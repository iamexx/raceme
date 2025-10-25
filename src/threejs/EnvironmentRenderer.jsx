import React, { useMemo } from 'react';
import * as THREE from 'three';
// Import the conversion function from trackUtils
import { latLonToWorldVector3 } from '../utils/trackUtils'; 

// --- Constants for Coordinate Conversion ---
// Use WGS 84 ellipsoid parameters for more accurate calculations
const EARTH_RADIUS_EQUATOR = 6378137.0; // meters
const EARTH_ECCEN_SQ = 0.00669437999014; // Eccentricity squared
const DEFAULT_BUILDING_HEIGHT = 10;
const TRACK_WIDTH = 20; // Need track width for collision check
const MAX_BUILDING_DISTANCE = 100; // Max distance (meters/units) from track to render buildings

// Function to convert Lat/Lon/Alt to ECEF (Earth-Centered, Earth-Fixed) coordinates
function llaToEcef(lat, lon, alt) {
  const latRad = THREE.MathUtils.degToRad(lat);
  const lonRad = THREE.MathUtils.degToRad(lon);
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const N = EARTH_RADIUS_EQUATOR / Math.sqrt(1 - EARTH_ECCEN_SQ * sinLat * sinLat);

  const x = (N + alt) * cosLat * Math.cos(lonRad);
  const y = (N + alt) * cosLat * Math.sin(lonRad);
  const z = (N * (1 - EARTH_ECCEN_SQ) + alt) * sinLat;
  return new THREE.Vector3(x, y, z);
}

// Function to convert Lat/Lon polygon to local 3D coordinates relative to a reference point
function convertPolygonToLocal(polygon, refLat, refLon, refAlt = 0) {
    if (!polygon || polygon.length < 3) return null;

    // Convert reference LLA to ECEF
    const refEcef = llaToEcef(refLat, refLon, refAlt);

    // Calculate rotation matrix to align ECEF axes with local ENU (East-North-Up)
    const refLatRad = THREE.MathUtils.degToRad(refLat);
    const refLonRad = THREE.MathUtils.degToRad(refLon);
    const sinLat = Math.sin(refLatRad);
    const cosLat = Math.cos(refLatRad);
    const sinLon = Math.sin(refLonRad);
    const cosLon = Math.cos(refLonRad);

    // ENU basis vectors in ECEF coordinates
    const e = new THREE.Vector3(-sinLon, cosLon, 0);
    const n = new THREE.Vector3(-sinLat * cosLon, -sinLat * sinLon, cosLat);
    const u = new THREE.Vector3(cosLat * cosLon, cosLat * sinLon, sinLat);

    const localPoints = [];
    for (const [lat, lon] of polygon) {
        // Convert point LLA to ECEF
        const pointEcef = llaToEcef(lat, lon, refAlt); // Assume buildings are at same altitude as ref for now

        // Vector from reference ECEF to point ECEF
        const deltaEcef = pointEcef.sub(refEcef);

        // Project delta ECEF onto local ENU axes
        // We want X (east) and Z (north) for our ground plane
        const localX = deltaEcef.dot(e);
        const localZ = deltaEcef.dot(n);
        
        // Use X for East, Z for North (Three.js Y is typically up)
        // We map local E -> Three.js X, local N -> Three.js -Z (or Z depending on convention)
        // Let's use E->X, N->-Z
        localPoints.push(new THREE.Vector2(localX, -localZ)); 
    }
    return localPoints;
}

// --- Collision Check Helpers ---

// Checks if a 2D point lies within the rectangle defined by a track segment
function isPointInTrackRectangle(pointXZ, segmentStartXZ, segmentEndXZ, trackWidth) {
    const segmentVec = new THREE.Vector2().subVectors(segmentEndXZ, segmentStartXZ);
    const segmentLenSq = segmentVec.lengthSq();
    if (segmentLenSq === 0) return false; // Avoid division by zero for zero-length segments

    const segmentDir = segmentVec.clone().normalize();
    // Perpendicular direction (rotate 90 degrees)
    const perpDir = new THREE.Vector2(-segmentDir.y, segmentDir.x);

    const pointVec = new THREE.Vector2().subVectors(pointXZ, segmentStartXZ);
    
    // Project point vector onto segment direction
    const parallelProj = pointVec.dot(segmentDir);
    // Project point vector onto perpendicular direction
    const perpProj = pointVec.dot(perpDir);

    // Check bounds
    const halfWidth = trackWidth / 2;
    return (
        parallelProj >= 0 && // After start point projection
        parallelProj <= Math.sqrt(segmentLenSq) && // Before end point projection (use sqrt of lengthSq)
        Math.abs(perpProj) <= halfWidth // Within width bounds
    );
}

// Checks if any vertex of a building polygon lies within the track area
function isBuildingOnTrack(buildingPolygonXZ, trackPathXZ, trackWidth) {
    if (!buildingPolygonXZ || !trackPathXZ || trackPathXZ.length < 2) return false;

    for (let i = 0; i < trackPathXZ.length - 1; i++) {
        const segmentStart = trackPathXZ[i];
        const segmentEnd = trackPathXZ[i + 1];
        
        for (const buildingVertex of buildingPolygonXZ) {
            if (isPointInTrackRectangle(buildingVertex, segmentStart, segmentEnd, trackWidth)) {
                // console.log("Building vertex found on track segment", i);
                return true; // Found an overlapping vertex
            }
        }
    }
    return false; // No vertices found on any track segment
}

// NEW Helper: Calculate minimum distance from a point to a line segment path
function minDistanceToTrackPath(pointXZ, trackPathXZ) {
    if (!trackPathXZ || trackPathXZ.length < 2) return Infinity;
    let minDistSq = Infinity;

    for (let i = 0; i < trackPathXZ.length - 1; i++) {
        const start = trackPathXZ[i];
        const end = trackPathXZ[i + 1];
        const segmentVec = new THREE.Vector2().subVectors(end, start);
        const lenSq = segmentVec.lengthSq();

        if (lenSq === 0.0) {
            minDistSq = Math.min(minDistSq, pointXZ.distanceToSquared(start));
            continue;
        }

        const pointVec = new THREE.Vector2().subVectors(pointXZ, start);
        let t = pointVec.dot(segmentVec) / lenSq;
        t = Math.max(0, Math.min(1, t));

        const closestPointOnSegment = start.clone().add(segmentVec.multiplyScalar(t));
        minDistSq = Math.min(minDistSq, pointXZ.distanceToSquared(closestPointOnSegment));
    }

    return Math.sqrt(minDistSq);
}

// NEW Helper: Calculate the center of a 2D polygon
function calculatePolygonCenter(polygonXZ) {
    if (!polygonXZ || polygonXZ.length === 0) return new THREE.Vector2();
    const center = new THREE.Vector2();
    polygonXZ.forEach(p => center.add(p));
    return center.divideScalar(polygonXZ.length);
}

// --- Building Component (Modified for Debugging) ---
function Building({ buildingData, originCoords }) {
    // Convert polygon to get center
    const localPolygonVectors = useMemo(() => {
        if (!originCoords || !buildingData?.polygon) return null;
        return buildingData.polygon.map(([lat, lon]) => {
            const vec3 = latLonToWorldVector3(lat, lon, originCoords[0], originCoords[1]);
            return new THREE.Vector2(vec3.x, vec3.z);
        });
    }, [buildingData.polygon, originCoords]);

    // Calculate center point
    const centerPoint = useMemo(() => {
        return calculatePolygonCenter(localPolygonVectors);
    }, [localPolygonVectors]);

    // *** DEBUGGING: Render a simple Box instead of ExtrudeGeometry ***
    if (!centerPoint) return null;

    return (
        <mesh 
            // Position the cube at the calculated center XZ, raise slightly off ground
            position={[centerPoint.x, 5, centerPoint.y]} 
            // No rotation needed for simple box
            // rotation={[-Math.PI / 2, 0, 0]} 
            castShadow
        >
            <boxGeometry args={[10, 10, 10]} /> {/* Visible 10x10x10 cube */}
            <meshStandardMaterial color="magenta" /> {/* Bright color */}
        </mesh>
    );
    // *************************************************************

    /* Original Extrude Geometry Code:
    const shape = useMemo(() => {
        if (!localPolygonVectors) return null;
        try {
            if (localPolygonVectors.length < 3) return null;
            return new THREE.Shape(localPolygonVectors);
        } catch (e) {
            console.error("Error creating THREE.Shape:", e, localPolygonVectors);
            return null;
        }
    }, [localPolygonVectors]);

    const extrudeSettings = useMemo(() => ({
        steps: 1,
        depth: buildingData.height || DEFAULT_BUILDING_HEIGHT,
        bevelEnabled: false,
    }), [buildingData.height]);

    if (!shape) return null;

    return (
        <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow castShadow>
            <extrudeGeometry args={[shape, extrudeSettings]} />
            <meshStandardMaterial color="#a0a0a0" />
        </mesh>
    );
    */
}

// Enhanced Element Component for POIs, Vegetation, etc.
function EnhancedElement({ element }) {
    const { type, position, poiType, vegType, name, tags } = element;
    
    // Different colors and sizes for different types - Made larger and more visible
    const getElementProps = () => {
        switch (type) {
            case 'poi':
                switch (poiType) {
                    case 'church':
                        return { color: 0x8B4513, size: 4, shape: 'cylinder' }; // Brown church - BIGGER
                    case 'school':
                        return { color: 0xFFD700, size: 3, shape: 'box' }; // Gold school - BIGGER
                    case 'restaurant':
                        return { color: 0xFF6B6B, size: 2.5, shape: 'cylinder' }; // Red restaurant - BIGGER
                    case 'bank':
                        return { color: 0x4169E1, size: 2.5, shape: 'box' }; // Blue bank - BIGGER
                    default:
                        return { color: 0x888888, size: 2, shape: 'cylinder' }; // Gray default - BIGGER
                }
            case 'vegetation':
                switch (vegType) {
                    case 'park':
                        return { color: 0x228B22, size: 6, shape: 'cylinder' }; // Green park - BIGGER
                    case 'garden':
                        return { color: 0x32CD32, size: 4, shape: 'cylinder' }; // Lime garden - BIGGER
                    default:
                        return { color: 0x228B22, size: 4, shape: 'cylinder' }; // Green default - BIGGER
                }
            default:
                return { color: 0x888888, size: 2, shape: 'cylinder' }; // BIGGER
        }
    };
    
    const { color, size, shape } = getElementProps();
    
    return (
        <mesh position={[position.x, position.y + size/2, position.z]}>
            {shape === 'cylinder' ? (
                <cylinderGeometry args={[size/2, size/2, size, 8]} />
            ) : (
                <boxGeometry args={[size, size, size]} />
            )}
            <meshStandardMaterial color={color} />
        </mesh>
    );
}

function EnvironmentRenderer({ buildingData, originCoords, trackPoints, enhancedData }) {
    const trackPathXZ = useMemo(() => {
        if (!trackPoints || trackPoints.length < 2) return null;
        return trackPoints.map(p => new THREE.Vector2(p.x, p.z));
    }, [trackPoints]);

    const buildingsToRender = useMemo(() => {
        if (!buildingData || !originCoords || !trackPathXZ) return [];

        console.log(`EnvironmentRenderer: Processing ${buildingData.length} buildings for rendering...`);
        let processedCount = 0;
        const filtered = buildingData.filter(building => {
            processedCount++;
            
            const localPolygonVectors = building.polygon?.map(([lat, lon]) => {
                const vec3 = latLonToWorldVector3(lat, lon, originCoords[0], originCoords[1]);
                return new THREE.Vector2(vec3.x, vec3.z);
            });

            if (!localPolygonVectors || localPolygonVectors.length < 3) return false; 
            
            if (isBuildingOnTrack(localPolygonVectors, trackPathXZ, TRACK_WIDTH)) {
                 if (processedCount < 5) console.log(`  Building ${building.id}: Filtered (On Track)`);
                return false;
            }

            const buildingCenter = calculatePolygonCenter(localPolygonVectors);

            if (!(buildingCenter instanceof THREE.Vector2)) {
                 if (processedCount < 5) console.warn(`  Building ${building.id}: Filtered (Invalid Center)`, buildingCenter);
                return false; 
            }

            const distance = minDistanceToTrackPath(buildingCenter, trackPathXZ);

            if (processedCount < 5) {
                console.log(`  Building ${building.id}: Center=${buildingCenter.x.toFixed(1)},${buildingCenter.y.toFixed(1)} Dist=${distance.toFixed(1)} Keep=${distance <= MAX_BUILDING_DISTANCE}`);
            }
            
            return distance <= MAX_BUILDING_DISTANCE;
        });
        console.log(`EnvironmentRenderer: Rendering ${filtered.length} nearby non-overlapping buildings.`);
        return filtered;

    }, [buildingData, originCoords, trackPathXZ]);

    if (!originCoords) {
        return null;
    }
    
    // Always render enhanced elements even if no buildings
    const hasBuildings = buildingsToRender && buildingsToRender.length > 0;
    const hasEnhancedElements = enhancedElements && enhancedElements.length > 0;
    
    if (!hasBuildings && !hasEnhancedElements) {
        console.log('[EnvironmentRenderer] No buildings or enhanced elements to render');
        return null;
    }
    
    // Enhanced data rendering
    const enhancedElements = useMemo(() => {
        if (!enhancedData || !originCoords) {
            console.log('[EnvironmentRenderer] No enhanced data or origin coords');
            return null;
        }
        
        console.log('[EnvironmentRenderer] Processing enhanced data:', enhancedData);
        const elements = [];
        
        // Render POIs (Points of Interest)
        if (enhancedData.pois) {
            console.log('[EnvironmentRenderer] Processing POIs:', Object.keys(enhancedData.pois));
            Object.values(enhancedData.pois).flat().forEach(poi => {
                if (poi.geometry && poi.geometry.length >= 2) {
                    const worldPos = latLonToWorldVector3(
                        poi.geometry[0], 
                        poi.geometry[1], 
                        originCoords[0], 
                        originCoords[1]
                    );
                    console.log(`[EnvironmentRenderer] POI ${poi.type} at world pos:`, worldPos);
                    elements.push({
                        type: 'poi',
                        id: poi.id,
                        position: worldPos,
                        poiType: poi.type,
                        name: poi.name,
                        tags: poi.tags
                    });
                }
            });
        }
        
        // Render vegetation (parks, forests)
        if (enhancedData.vegetation) {
            console.log('[EnvironmentRenderer] Processing vegetation:', Object.keys(enhancedData.vegetation));
            Object.values(enhancedData.vegetation).flat().forEach(veg => {
                if (veg.geometry && veg.geometry.length >= 3) {
                    const worldPos = latLonToWorldVector3(
                        veg.geometry[0], 
                        veg.geometry[1], 
                        originCoords[0], 
                        originCoords[1]
                    );
                    console.log(`[EnvironmentRenderer] Vegetation ${veg.type} at world pos:`, worldPos);
                    elements.push({
                        type: 'vegetation',
                        id: veg.id,
                        position: worldPos,
                        vegType: veg.type,
                        name: veg.name,
                        tags: veg.tags
                    });
                }
            });
        }
        
        console.log(`[EnvironmentRenderer] Created ${elements.length} enhanced elements`);
        return elements;
    }, [enhancedData, originCoords]);

    console.log(`[EnvironmentRenderer] Rendering ${buildingsToRender?.length || 0} buildings and ${enhancedElements?.length || 0} enhanced elements`);

    return (
        <group>
            {/* Test marker to verify enhanced elements are working */}
            <mesh position={[0, 2, 0]}>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardMaterial color={0xFF0000} />
            </mesh>
            
            {/* Buildings */}
            {buildingsToRender && buildingsToRender.map((building) => (
                <Building key={building.id} buildingData={building} originCoords={originCoords} />
            ))}
            
            {/* Enhanced Elements */}
            {enhancedElements && enhancedElements.map((element) => (
                <EnhancedElement key={`${element.type}-${element.id}`} element={element} />
            ))}
        </group>
    );
}

export default EnvironmentRenderer; 