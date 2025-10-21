import React, { useState, useEffect, useCallback, useMemo, useRef, createContext, useContext, Suspense } from 'react';
import './App.css';
import * as THREE from 'three';
import MapDisplay from './components/MapDisplay';
import CustomGeoSearch from './components/CustomGeoSearch';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics } from '@react-three/cannon';
import { Sky, Stars } from '@react-three/drei'; 
import Track from './threejs/Track';
import EnvironmentRenderer from './threejs/EnvironmentRenderer';
import Checkpoints from './threejs/Checkpoints'; 
import Minimap from './components/Minimap'; // Keep for now, might add back to preview
import Confetti from 'react-confetti';
import { useWindowSize } from '@react-hook/window-size';
import { OpenStreetMapProvider } from 'leaflet-geosearch';
import { FaSearchLocation, FaArrowRight, FaMapMarkedAlt, FaRoute, FaFlagCheckered, FaRedo, FaDotCircle, FaExchangeAlt, FaPlay, FaMap, FaInfoCircle, FaSun, FaMoon, FaTrashAlt, FaUndo } from 'react-icons/fa';

import { processTrackFor3D } from './utils/trackUtils'; 
import useKeyboardControls from './hooks/useKeyboardControls'; // Import hook
import PlayerCar from './threejs/PlayerCar'; // Import REAL component
import RaceController from './threejs/RaceController'; // Import RaceController

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:2567';

// Points needed for each type
const POINTS_CONFIG = {
  circuit: 4,
  'a-to-b': 2
};

// --- Constants for Day/Night Scene --- 
// ... (constants remain the same) ...
const DAY_BG_COLOR = '#ADD8E6';
const NIGHT_BG_COLOR = '#0a0f1a';
const DAY_FOG_COLOR = DAY_BG_COLOR;
const NIGHT_FOG_COLOR = NIGHT_BG_COLOR;
const DAY_AMBIENT_INTENSITY = 0.8;
const NIGHT_AMBIENT_INTENSITY = 0.2;
const DAY_DIRECTIONAL_INTENSITY = 1.0;
const NIGHT_DIRECTIONAL_INTENSITY = 0.3;
const DAY_SUN_POSITION = [50, 50, 50]; 
const NIGHT_SUN_POSITION = [50, -50, -50];
// --- End Constants --- 

// Helper function to format track length
function formatLength(lengthInUnits) {
  // Assuming KM_TO_WORLD_SCALE was 2000
  const lengthInMeters = lengthInUnits / 2; // 2000 units per km -> 2 units per meter
  if (lengthInMeters < 1000) {
    return `${lengthInMeters.toFixed(0)} m`;
  }
  return `${(lengthInMeters / 1000).toFixed(2)} km`;
}

// --- Create Track Context ---
const TrackContext = createContext(null);

// --- Chase Camera Component --- 
function ChaseCamera({ targetRef }) { // targetRef is playerCarRef
  const { camera } = useThree();
  const currentPosition = useRef(new THREE.Vector3());
  const currentLookAt = useRef(new THREE.Vector3());

  useFrame((state, delta) => {
    if (!targetRef.current?.chassisBody) return; // Wait for car physics body

    const carPosition = new THREE.Vector3();
    const carQuaternion = new THREE.Quaternion();

    // Get physics body's world position and orientation
    targetRef.current.chassisBody.getWorldPosition(carPosition);
    targetRef.current.chassisBody.getWorldQuaternion(carQuaternion);

    // Calculate ideal camera position: behind and slightly above the car
    const offset = new THREE.Vector3(0, 3, -8); // Adjust Y and Z for height/distance
    offset.applyQuaternion(carQuaternion); // Rotate offset by car's orientation
    offset.add(carPosition);

    // Calculate ideal lookAt point: slightly in front of the car
    const lookAtPoint = new THREE.Vector3(0, 0.5, 5); // Point 5 units in front, slightly up
    lookAtPoint.applyQuaternion(carQuaternion);
    lookAtPoint.add(carPosition);

    // Smoothly interpolate camera position and lookAt point
    const lerpFactor = 1.0 - Math.exp(-delta * 5); // Damping factor (adjust 5 for speed)
    currentPosition.current.lerp(offset, lerpFactor);
    currentLookAt.current.lerp(lookAtPoint, lerpFactor);

    camera.position.copy(currentPosition.current);
    camera.lookAt(currentLookAt.current);
  });

  return null; // This component doesn't render anything itself
}
// ---------------------------

function App() {
  // --- Layout State --- 
  const [layoutPhase, setLayoutPhase] = useState('initial'); // 'initial', 'defineTrack', 'preview'
  
  // --- Location State --- 
  const [selectedLocationCoords, setSelectedLocationCoords] = useState(null); // [lat, lon]
  const [selectedLocationLabel, setSelectedLocationLabel] = useState(''); 
  
  // --- Search State (Lifted from Step1) --- 
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const geoProvider = useMemo(() => new OpenStreetMapProvider(), []);
  const debounceTimeoutRef = useRef(null);

  // --- Track Definition State --- 
  const [trackCoordinates, setTrackCoordinates] = useState(null); // Final Lat/Lon track
  const [trackType, setTrackType] = useState('circuit'); 
  const [customTrackPoints, setCustomTrackPoints] = useState([]); 
  const [osmElements, setOsmElements] = useState(null); 
  const [buildingData, setBuildingData] = useState(null); 
  const [pathfindingSuccess, setPathfindingSuccess] = useState(false);
  const pointsNeeded = POINTS_CONFIG[trackType];
  const { width, height } = useWindowSize(); // For confetti

  // --- 3D Preview State ---
  const [processedTrackPoints, setProcessedTrackPoints] = useState(null); // Smoothed Vector3 track
  const [trackLength, setTrackLength] = useState(0); 
  const [cameraProgress, setCameraProgress] = useState(0); // For minimap if used
  const [trackVersion, setTrackVersion] = useState(0); // State to force track remount

  // --- Checkpoint Progress State (for Minimap) ---
  const [checkpointProgressPoints, setCheckpointProgressPoints] = useState([]);

  // --- Day/Night State ---
  const [isDay, setIsDay] = useState(null); 
  const [sunTimesLoading, setSunTimesLoading] = useState(false);
  const [sunTimesError, setSunTimesError] = useState(null);

  // --- General State --- 
  const [loading, setLoading] = useState(false); // Generic loading (pathfinding)
  const [error, setError] = useState(null); // Generic error display

  // --- Race State ---
  const [raceState, setRaceState] = useState('setup'); // 'setup', 'ready', 'racing', 'finished'

  // --- Derived State --- 
  const osmWays = useMemo(() => {
    if (!osmElements) return [];
    const nodes = {};
    const ways = [];
    osmElements.forEach(element => {
      if (element.type === 'node') {
        nodes[element.id] = [element.lat, element.lon];
      }
    });
    osmElements.forEach(element => {
      if (element.type === 'way' && element.tags?.highway && element.nodes) {
        const wayCoords = element.nodes.map(nodeId => nodes[nodeId]).filter(coord => coord);
        if (wayCoords.length > 1) {
          ways.push(wayCoords);
        }
      }
    });
    // console.log(`(App) Derived ${ways.length} ways from osmData.`);
    return ways;
  }, [osmElements]);
  const sceneSettings = useMemo(() => {
    if (isDay === null) return { bgColor: DAY_BG_COLOR, fogColor: DAY_FOG_COLOR, ambientIntensity: DAY_AMBIENT_INTENSITY, sunPosition: DAY_SUN_POSITION, directionalIntensity: DAY_DIRECTIONAL_INTENSITY };
    if (isDay) return { bgColor: DAY_BG_COLOR, fogColor: DAY_FOG_COLOR, ambientIntensity: DAY_AMBIENT_INTENSITY, sunPosition: DAY_SUN_POSITION, directionalIntensity: DAY_DIRECTIONAL_INTENSITY };
    return { bgColor: NIGHT_BG_COLOR, fogColor: NIGHT_FOG_COLOR, ambientIntensity: NIGHT_AMBIENT_INTENSITY, sunPosition: NIGHT_SUN_POSITION, directionalIntensity: NIGHT_DIRECTIONAL_INTENSITY };
  }, [isDay]);

  // --- Refs ---
  const playerCarRef = useRef(); // Ref for the PlayerCar component (vehicle API)
  const canvasContainerRef = useRef(); 

  // --- Effects --- 
  // Process Track for 3D & Calculate Checkpoint Progress
  useEffect(() => {
    if (trackCoordinates && trackCoordinates.length > 1 && selectedLocationCoords) {
      console.log("Processing final track coordinates for 3D...");
      const processed = processTrackFor3D(trackCoordinates, selectedLocationCoords, trackType);
      setProcessedTrackPoints(processed); 
      setTrackVersion(v => v + 1); // Increment version here

      if (processed && processed.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(processed);
        const curveLength = curve.getLength();
        setTrackLength(curveLength);
        console.log(`Calculated track curve length: ${curveLength.toFixed(2)} units`);

        // --- Calculate Checkpoint Progress --- 
        // Assuming checkpoints are the original custom points
        // We need to find the progress along the curve that corresponds 
        // to the point on the curve closest to each original custom point.
        const progressPoints = [];
        if (customTrackPoints && customTrackPoints.length > 0 && curveLength > 0) {
          const origin = new THREE.Vector3(selectedLocationCoords[1], 0, selectedLocationCoords[0]); // lon, 0, lat
          const scaleFactor = 2000 / 111.32; // Approx km per degree latitude
          
          // Find closest point on curve for each original custom point
          customTrackPoints.forEach((cp, index) => {
              const targetPoint3D = new THREE.Vector3(
                  (cp[1] - origin.x) * scaleFactor, // Lon difference to world X
                  0, 
                  (cp[0] - origin.z) * -scaleFactor // Lat difference to world Z (inverted Z)
              );
              // --- DEBUG LOGGING --- 
              console.log(`[App Checkpoint Calc] Custom Point ${index}: LatLon [${cp[0]}, ${cp[1]}], Target 3D:`, targetPoint3D);
              // --- END DEBUG --- 

              const closestPointInfo = curve.getPointAt(curve.getUtoTmapping(0, curveLength)); // Start search
              let minDistanceSq = closestPointInfo.distanceToSquared(targetPoint3D);
              let bestProgress = 0;

              // Search along the curve for the closest point
              // This is an approximation, more sophisticated methods exist
              const divisions = Math.max(100, processed.length * 2); // Increase divisions for accuracy
              for (let i = 1; i <= divisions; i++) {
                  const progress = i / divisions;
                  const pointOnCurve = curve.getPointAt(progress);
                  const distSq = pointOnCurve.distanceToSquared(targetPoint3D);
                  if (distSq < minDistanceSq) {
                      minDistanceSq = distSq;
                      bestProgress = progress;
                  }
              }
              progressPoints.push(bestProgress);
              // --- DEBUG LOGGING --- 
              console.log(`[App Checkpoint Calc] Point ${index}: Closest Progress Found: ${bestProgress.toFixed(4)}`);
              // --- END DEBUG --- 
          });

          // Ensure progress points are sorted (important for circuits)
          progressPoints.sort((a, b) => a - b);
          
          // --- DEBUG LOGGING --- 
          console.log("[App Checkpoint Calc] Final (sorted) checkpoint progress points:", progressPoints);
          // --- END DEBUG --- 
          setCheckpointProgressPoints(progressPoints);

        } else {
            setCheckpointProgressPoints([]); // Clear if no custom points
        }
        // --- End Checkpoint Calculation ---

      } else {
          setTrackLength(0);
          setCheckpointProgressPoints([]);
      }

    } else {
      setProcessedTrackPoints(null); // Clear points if conditions not met
      // Maybe reset trackVersion here too?
      // setTrackVersion(0);
      setTrackLength(0); 
      setCheckpointProgressPoints([]);
    }
  }, [trackCoordinates, selectedLocationCoords, trackType, customTrackPoints]); 
  // Fetch Sunrise/Sunset
  useEffect(() => {
    if (selectedLocationCoords) {
      const [latitude, longitude] = selectedLocationCoords;
      // Correct URL: Use the external API directly
      const apiUrl = `https://api.sunrise-sunset.org/json?lat=${latitude}&lng=${longitude}&formatted=0&date=today`; 
      
      let isMounted = true; 
      setSunTimesLoading(true);
      // setError(null); // Don't clear main error for this specific fetch
      setSunTimesError(null); // Clear specific sun times error
      setIsDay(null);

      fetch(apiUrl) // Use the correct apiUrl
        .then(response => {
             if (!response.ok) {
               return response.json().then(data => { 
                   throw new Error(data.status || `HTTP error! status: ${response.status}`);
               });
             }
             return response.json();
           })
        .then(data => {
          if (!isMounted) return;
          if (data.status !== 'OK') {
              throw new Error(`API Error: ${data.status}`);
          }
          const sunriseStr = data.results.sunrise; 
          const sunsetStr = data.results.sunset;   
          const sunriseDate = new Date(sunriseStr);
          const sunsetDate = new Date(sunsetStr);
          const nowDate = new Date(); 
          const dayStatus = nowDate >= sunriseDate && nowDate < sunsetDate;
          setIsDay(dayStatus);
        })
        .catch(err => {
          if (!isMounted) return;
          console.error("Error fetching sun times:", err);
          setSunTimesError(err.message);
        })
        .finally(() => {
          if (!isMounted) return;
          setSunTimesLoading(false);
        });
        
        return () => { isMounted = false }; 
    }
  }, [selectedLocationCoords]);
  // Reset points if track type changes during definition phase
  useEffect(() => {
      if (layoutPhase === 'defineTrack') {
          setCustomTrackPoints([]);
          setTrackCoordinates(null); // Also clear existing calculated track
          setPathfindingSuccess(false);
          setError(null);
      }
  }, [trackType, layoutPhase]);

  // --- Handlers --- 

  // Search Handlers (Lifted from Step1)
  const debouncedSearch = useCallback((term) => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }
    debounceTimeoutRef.current = setTimeout(async () => {
      if (term.trim().length < 3) { 
        setSearchResults([]);
        setIsSearching(false);
        return;
      }
      console.log("(App) Debounced search for:", term);
      setIsSearching(true);
      setSearchResults([]);
      try {
        const results = await geoProvider.search({ query: term });
        console.log("(App) Search results:", results);
        setSearchResults(results.slice(0, 5)); 
      } catch (error) {
        console.error("(App) Geosearch error:", error);
      } finally {
        setIsSearching(false);
      }
    }, 500); // 500ms debounce
  }, [geoProvider]);

  const handleInputChange = (event) => {
    const term = event.target.value;
    setSearchTerm(term);
    setIsSearching(true); // Indicate searching immediately
    debouncedSearch(term);
  };

  const handleResultSelected = useCallback((result) => {
    if (result && result.y && result.x) {
      const coords = [result.y, result.x];
      const label = result.label;
      console.log("(App) Location selected via search:", coords, label);
      setSearchTerm(label); 
      setSelectedLocationCoords(coords);
      setSelectedLocationLabel(label);
      setSearchResults([]); 
      setError(null);
      // --- Transition to next layout phase ---
      setLayoutPhase('defineTrack'); 
      // Reset track-specific things for the new location
      setCustomTrackPoints([]);
      setTrackCoordinates(null);
      setProcessedTrackPoints(null);
      setOsmElements(null);
      setBuildingData(null);
      setPathfindingSuccess(false);
      setTrackLength(0);
      setIsDay(null); // Re-fetch sun times
    } else {
      console.warn("(App) Invalid search result selected:", result);
    }
  }, []); // Removed onLocationSelected dep, using setters directly

  // Track Point Placement & Pathfinding (Combined Logic from App & Step2)
  const handleAddCustomPoint = useCallback(async (latlng) => {
    if (layoutPhase !== 'defineTrack' || customTrackPoints.length >= pointsNeeded) return;

    const newPoints = [...customTrackPoints, [latlng.lat, latlng.lng]];
    setCustomTrackPoints(newPoints);
    console.log(`(App - ${trackType}) Added custom track point ${newPoints.length}/${pointsNeeded}:`, [latlng.lat, latlng.lng]);

    if (newPoints.length === pointsNeeded) {
      // Trigger pathfinding
      setLoading(true);
      setError(null);
      setProcessedTrackPoints(null); 
      setTrackLength(0); 
      setPathfindingSuccess(false); 
      let success = false;
      try {
        if (!osmElements || osmElements.length === 0) {
          throw new Error("Missing OSM map data for pathfinding. Please wait for map data to load.");
        }
        const response = await fetch(`${API_BASE_URL}/api/osm/find-path`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ points: newPoints, osmElements: osmElements, trackType: trackType }),
        });
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || `Pathfinding failed: ${response.status}`);
        }
        const pathResult = await response.json();
        console.log("Received path from server:", pathResult);
        setTrackCoordinates(pathResult.path); 
        // Don't clear custom points here, keep them for display until retry/restart
        success = true;
      } catch (err) { 
        console.error("Pathfinding request failed:", err);
        setError(`Pathfinding Error: ${err.message}`);
        setTrackCoordinates(null);
        success = false;
      } finally {
        setLoading(false);
        setPathfindingSuccess(success); 
      }
    }
  }, [layoutPhase, customTrackPoints, pointsNeeded, trackType, osmElements]);

  // Retry placing points
  const handleRetryPoints = useCallback(() => {
    setCustomTrackPoints([]);
    setTrackCoordinates(null);
    setPathfindingSuccess(false);
    setError(null);
  }, []);

  // Finalize Track and Start Preview
  const startPreview = useCallback(() => {
    if (trackCoordinates && processedTrackPoints) { 
      setLayoutPhase('preview');
      setError(null);
    }
  }, [trackCoordinates, processedTrackPoints]);

  // --- Add handleStartRace Definition --- 
  const handleStartRace = useCallback(() => {
      if (raceState === 'ready') {
          console.log("Attempting to start race...");
          // Check if player car ref is set (vehicle API should be exposed by PlayerCar)
          // and track is processed
          if (playerCarRef.current && processedTrackPoints) {
            console.log("Car ref and track ready, setting raceState to 'racing'.");
            setRaceState('racing');
            // Keep layoutPhase as 'preview' so Canvas remains mounted, 
            // or introduce a dedicated 'racing' layoutPhase if needed for major UI changes.
            // Let's stick with conditionally hiding elements based on raceState for now.
            // setLayoutPhase('racing'); 
          } else {
            console.error("Cannot start race: Missing player car reference or track points.", {
                playerCar: !!playerCarRef.current,
                track: !!processedTrackPoints
            });
            setError("Failed to initialize car or track. Please try redefining the track.");
          }
      } else {
          console.warn(`Cannot start race, current state is ${raceState}`);
      }
      // Dependencies: raceState to check if ready, processedTrackPoints and playerCarRef.current for readiness check.
      // Note: Including playerCarRef.current directly in deps array is usually not recommended, but needed here 
      // if its *existence* triggers the ability to start. If the ref object itself is stable (always exists), 
      // we might not need it in deps, but the check inside is sufficient.
  }, [raceState, processedTrackPoints, playerCarRef]); // Added playerCarRef dependency

  // Restart Process
  const restart = useCallback(() => {
    setLayoutPhase('initial');
    setSelectedLocationCoords(null);
    setSelectedLocationLabel('');
    setSearchTerm('');
    setSearchResults([]);
    setTrackCoordinates(null);
    setProcessedTrackPoints(null);
    setCustomTrackPoints([]);
    setOsmElements(null); 
    setBuildingData(null); 
    setError(null);
    setLoading(false);
    setPathfindingSuccess(false);
    setTrackType('circuit'); 
    setTrackLength(0); 
    setIsDay(null);
  }, []);

  // --- Render Logic --- 

  // Map Configs (can be moved to separate file/hook later)
  const initialMapConfig = useMemo(() => ({ 
      height: '100%', zoom: 13, interaction: false, search: false, 
      fetchData: false, showWays: false, showMarkers: false, 
      showSelectedTrack: false, enableClicks: false, onSearchResult: null 
  }), []);
  const defineTrackMapConfig = useMemo(() => ({
      height: '100%', zoom: 15, interaction: true, search: false,
      fetchData: true, showWays: true, showMarkers: true,
      showSelectedTrack: true, enableClicks: (customTrackPoints.length < pointsNeeded),
      onSearchResult: null
  }), [customTrackPoints.length, pointsNeeded]);

  // --- Keyboard Controls Hook Usage ---
  const controls = useKeyboardControls(); 

  // --- Function to render the common 3D scene content ---
  const renderSceneContent = () => {
    // No longer needs to log here, Track will get context
    return (
      <>
        {/* Environment */}
        <EnvironmentRenderer settings={sceneSettings} />

        {/* Physics Context */}
        <Physics gravity={[0, -20, 0]} >
            {/* Track Component (will use context now) */}
            <Track /> 

            {/* Checkpoints */}
            {processedTrackPoints && checkpointProgressPoints && (
              <Checkpoints
                trackPoints={processedTrackPoints}
                progressPoints={checkpointProgressPoints}
                trackType={trackType}
              />
            )}

            {/* Buildings */}
            {buildingData && selectedLocationCoords && (
                <EnvironmentRenderer 
                    buildingData={buildingData} 
                    originCoords={selectedLocationCoords} 
                    trackPoints={processedTrackPoints}
                />
            )}

            {/* Player Car - UNCOMMENTED */}
            {processedTrackPoints && processedTrackPoints.length > 0 && (
                 (() => {
                    // Start position slightly above the first track point
                    const startPos = new THREE.Vector3();
                    startPos.copy(processedTrackPoints[0]);
                    startPos.y += 1.5; // Raise the car slightly 
                    console.log("[App] Initial PlayerCar position:", startPos);
                    return (
                        <PlayerCar 
                            ref={playerCarRef} 
                            position={startPos.toArray()} // Pass as array [x, y, z]
                        />
                    );
                 })()
            )}

            {/* Other networked cars */}
        </Physics>

        {/* Non-Physics Elements */}
      </>
    );
  };

  return (
    <div className={`App app-layout ${raceState === 'racing' ? 'race-mode' : ''}`}>
      {/* Global Error Display (conditional?) */}
      {error && layoutPhase !== 'defineTrack' && (
        <div className="error-message global-error"> Error: {error} </div>
      )}

      {/* --- Phase-Based Layout Rendering --- */} 

      {/* == Initial Phase == */}
      {layoutPhase === 'initial' && (
        <div className='app-layout initial-layout'>
          <div className='left-column'>
            <img src="/raceme-logo-color.png" alt="RaceMe Logo" className="app-logo" />
            <h2>1. Select Area <FaSearchLocation style={{ verticalAlign: 'middle', marginLeft: '8px' }}/></h2>
            <p>Find the place where you want to race!</p>
            <CustomGeoSearch 
              searchTerm={searchTerm}
              onInputChange={handleInputChange}
              onResultSelected={handleResultSelected}
              results={searchResults}
              isSearching={isSearching}
              placeholder="Search for city, address..."
            />
          </div>
          <div className='right-column blurred-map-container'>
            {/* Placeholder/Blurred Map - Use MapDisplay with initial config */}
            <MapDisplay 
                key="initial-map" 
                centerCoords={[47.77, 16.33]}
                mapConfig={initialMapConfig} 
            />
          </div>
        </div>
      )}

      {/* == Define Track Phase == */}
      {layoutPhase === 'defineTrack' && (
        <div className='app-layout define-layout'>
          <div className='left-column'>
            <img src="/raceme-logo-color.png" alt="RaceMe Logo" className="app-logo" />
            <h2>Define Track</h2>
            <p><strong>Location:</strong> {selectedLocationLabel || 'N/A'}</p>
            <hr />

            {/* 1. Choose Track Type */}
            <h4>1. Choose Track Type</h4>
             <div style={{ margin: '15px 0', display: 'flex', justifyContent: 'center', gap: '10px' }}>
               <button 
                  onClick={() => setTrackType('circuit')}
                  disabled={customTrackPoints.length > 0 || loading} 
                  className={`button-secondary ${trackType === 'circuit' ? 'button-active' : ''}`}
                >
                   <FaDotCircle style={{ marginRight: '5px' }}/> Circuit ({POINTS_CONFIG.circuit} Points)
                </button>
                <button 
                  onClick={() => setTrackType('a-to-b')}
                  disabled={customTrackPoints.length > 0 || loading}
                  className={`button-secondary ${trackType === 'a-to-b' ? 'button-active' : ''}`}
                >
                   <FaExchangeAlt style={{ marginRight: '5px' }}/> A-to-B ({POINTS_CONFIG['a-to-b']} Points)
                </button>
              </div>
            <hr />

            {/* 2. Select Points on Map */}
            <h4>2. Select Points on Map</h4>
             <p>Click {pointsNeeded} points on the map to define the {trackType === 'circuit' ? 'corners' : 'start and end'}.</p>
            <p><strong>Points selected: {customTrackPoints.length} / {pointsNeeded}</strong></p>
            
            {loading && <p>Calculating route...</p>} 
            {error && <div className="error-message" style={{ marginTop: '10px' }}>Error: {error}</div>}
            {pathfindingSuccess && <p style={{color: 'var(--color-primary)', fontWeight: 'bold'}}>Route calculation successful!</p>}
            
            {/* Redo Points button */}
             {(customTrackPoints.length > 0 || trackCoordinates) && (
                 <button onClick={handleRetryPoints} className="button-retry" style={{ width: '100%', marginTop: '10px' }}>
                   <FaUndo style={{ marginRight: '5px' }}/> Reset Points
                 </button>
             )}
            <hr />

            {/* 3. Finalize or Restart */}
            <h4>3. Finalize or Restart</h4>
             <button onClick={startPreview} disabled={!pathfindingSuccess || loading} className="button-next" style={{ width: '100%', marginBottom: '10px' }}>
               <FaFlagCheckered style={{ marginRight: '5px' }}/> Finalize & Preview
            </button>
            <button onClick={restart} className="button-secondary" style={{ width: '100%' }}>
              <FaTrashAlt style={{ marginRight: '5px' }}/> Start Over
            </button>
          </div>
          <div className='right-column map-column'>
            {pathfindingSuccess && <Confetti width={width} height={height} recycle={false} numberOfPieces={300} />} 
            <MapDisplay 
              key={selectedLocationCoords ? selectedLocationCoords.join('-') : 'define-map'}
              centerCoords={selectedLocationCoords} 
              mapConfig={defineTrackMapConfig} 
              osmWays={osmWays}
              setOsmElements={setOsmElements}
              setBuildingData={setBuildingData}
              setLoading={setLoading}
              setError={setError} 
              selectedTrack={trackCoordinates}
              isCreatingCustomTrack={(customTrackPoints.length < pointsNeeded)}
              customTrackPoints={customTrackPoints}
              onAddCustomPoint={handleAddCustomPoint}
            />
          </div>
        </div>
      )}

      {/* == Preview Phase == */}
      {layoutPhase === 'preview' && (
        <div className='app-layout preview-layout'> 
          <div className='left-column'>
            <img src="/raceme-logo-color.png" alt="RaceMe Logo" className="app-logo" />
            <h2>Track Preview <FaPlay style={{ verticalAlign: 'middle', marginLeft: '8px' }}/></h2>
            
            <h4><FaInfoCircle style={{ marginRight: '5px' }}/> Track Info</h4>
            <p><strong>Location:</strong><br/>{selectedLocationLabel || 'N/A'}</p>
            <p><strong>Length:</strong> {formatLength(trackLength)}</p>
            <p><strong>Type:</strong> {trackType === 'circuit' ? 'Circuit' : 'A-to-B'}</p>
            <hr />
            
            <h4><FaSun style={{ marginRight: '5px' }}/><FaMoon style={{ marginRight: '5px' }}/> Time of Day</h4>
            {sunTimesLoading && <p>Loading time...</p>}
            {sunTimesError && <p style={{color: 'var(--color-red)'}}>Error: {sunTimesError}</p>}
            {isDay !== null && (
              <p><strong>Time:</strong> {isDay ? 'Day ☀️' : 'Night 🌙'}</p>
            )}
            {!sunTimesLoading && isDay === null && !sunTimesError && <p>Time data unavailable.</p>} 
            <hr />

            <h4><FaMap style={{ marginRight: '5px' }}/> Minimap</h4>
            {processedTrackPoints && 
               <Minimap 
                 trackPoints={processedTrackPoints} 
                 currentProgress={0}
                 buildingData={buildingData} 
                 checkpointProgressPoints={checkpointProgressPoints}
                 trackType={trackType}
                 size={120}
               />
            }
            <hr/>

             {/* Start Race / Redefine / Start Over Buttons */} 
             <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
               <button onClick={handleStartRace} className="button-next"> 
                 <FaPlay style={{ marginRight: '8px' }} /> Start Race!
               </button>
               <button onClick={handleRetryPoints} className="button-retry"><FaRedo /> Redefine Track</button>
               <button onClick={restart} className="button-secondary"><FaUndo/> Change Location</button>
             </div>
          </div>

          <div className='right-column preview-canvas-column'> 
             {(processedTrackPoints) && (
                <Canvas
                    shadows
                    style={{ background: sceneSettings.bgColor }}
                    gl={{ antialias: true }} 
                >
                    <Suspense fallback={null}> {/* Needed for Context bridge? */}
                        <TrackContext.Provider value={{ processedTrackPoints, trackType }}>
                            {renderSceneContent()} 

                            {/* Conditionally render RaceController */}
                            {raceState === 'racing' && (
                                <RaceController playerCarRef={playerCarRef} controls={controls} />
                            )}
                            
                            {/* Add the Chase Camera, passing the playerCarRef */} 
                            <ChaseCamera targetRef={playerCarRef} />

                        </TrackContext.Provider>
                    </Suspense>
                </Canvas>
             )}
          </div>
        </div>
      )}

      {/* == Racing Phase == (Currently handled by conditional rendering within Preview Phase's Canvas) */}
      {/* We might want a distinct layoutPhase === 'racing' block later if the UI differs significantly */} 
      
       {/* HUD Overlay (Only shown during actual race) */} 
       {raceState === 'racing' && (
            <div className="hud">
              {/* TODO: Populate HUD with real data */}
              <p>Speed: 0 km/h</p>
              <p>Lap: 1 / 3</p>
              <p>Position: 1 / 1</p>
            </div>
        )}
    </div>
  );
}

// Export context if Track.jsx needs to import it (it does)
export { TrackContext }; 

export default App;
