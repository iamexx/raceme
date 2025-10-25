/**
 * AppNew - Refactored App component using new architecture
 * Integrates GameStateManager, PhysicsWorld, and NetworkManager
 */

import React, { useState, useEffect, useCallback, useMemo, useRef, createContext, useContext, Suspense } from 'react';
import './App.css';
import * as THREE from 'three';
import MapDisplay from './components/MapDisplay';
import CustomGeoSearch from './components/CustomGeoSearch';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Sky, Stars, PerspectiveCamera } from '@react-three/drei'; 
import Track from './threejs/Track';
import EnvironmentRenderer from './threejs/EnvironmentRenderer';
import Checkpoints from './threejs/Checkpoints';
import OverflightCamera from './camera/OverflightCamera';
import LoadingScreen from './components/LoadingScreen';
import { processTrackFor3D } from './utils/trackUtils'; 
import Minimap from './components/Minimap';
import Confetti from 'react-confetti';
import { useWindowSize } from '@react-hook/window-size';
import { OpenStreetMapProvider } from 'leaflet-geosearch';
import { FaSearchLocation, FaArrowRight, FaMapMarkedAlt, FaRoute, FaFlagCheckered, FaRedo, FaDotCircle, FaExchangeAlt, FaPlay, FaMap, FaInfoCircle, FaSun, FaMoon, FaTrashAlt, FaUndo, FaUsers, FaWifi } from 'react-icons/fa';

// New architecture imports
import { MULTIPLAYER_ENABLED, GAME_STATES } from './game/GameConfig.js';
import { GameStateManager } from './game/GameStateManager.js';
import { GameLoop } from './game/GameLoop.js';
import { PhysicsWorld } from './physics/PhysicsWorld.js';
import { VehiclePhysics } from './physics/VehiclePhysics.js';
import { TrackCollider } from './physics/TrackCollider.js';
import { VehicleRenderer } from './vehicles/VehicleRenderer.js';
import { VehicleController } from './vehicles/VehicleController.js';
import { ChaseCamera } from './camera/ChaseCamera.js';
import { NetworkManager } from './network/NetworkManager.js';
import useKeyboardControls from './hooks/useKeyboardControls';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:2567';

// Points needed for each type
const POINTS_CONFIG = {
  circuit: 4,
  'a-to-b': 2
};

// Day/Night constants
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

// Helper function to format track length
function formatLength(lengthInUnits) {
  const lengthInMeters = lengthInUnits / 2;
  if (lengthInMeters < 1000) {
    return `${lengthInMeters.toFixed(0)} m`;
  }
  return `${(lengthInMeters / 1000).toFixed(2)} km`;
}

// Create Track Context
const TrackContext = createContext(null);

// New Race Scene Component using new architecture
function NewRaceScene({ 
  processedTrackPoints, 
  buildingData, 
  originCoords, 
  trackType,
  enhancedData,
  gameStateManager,
  gameLoop,
  physicsWorld,
  networkManager,
  setOverflightCamera
}) {
  console.log('[NewRaceScene] Received processedTrackPoints:', processedTrackPoints?.length);
  console.log('[NewRaceScene] Received trackType:', trackType);
  const { camera, scene } = useThree();
  const playerCarRef = useRef();
  const vehiclePhysicsRef = useRef();
  const vehicleRendererRef = useRef();
  const vehicleControllerRef = useRef();
  const chaseCameraRef = useRef();
  const overflightCameraRef = useRef();
  const trackColliderRef = useRef();
  
  const controls = useKeyboardControls();

  // Initialize game systems
  useEffect(() => {
    if (!processedTrackPoints || processedTrackPoints.length === 0) return;

    console.log('[NewRaceScene] Initializing game systems...');

    // Create track collider
    if (trackColliderRef.current) {
      trackColliderRef.current.dispose();
    }
    trackColliderRef.current = new TrackCollider(physicsWorld, null); // Will be set when track is ready

    // Create vehicle physics
    const startPos = new THREE.Vector3();
    startPos.copy(processedTrackPoints[0]);
    startPos.y += 1.5;
    
    vehiclePhysicsRef.current = new VehiclePhysics(physicsWorld, startPos.toArray());
    
    // Create vehicle renderer
    vehicleRendererRef.current = new VehicleRenderer(scene, vehiclePhysicsRef.current);
    
    // Create vehicle controller
    vehicleControllerRef.current = new VehicleController(vehiclePhysicsRef.current);
    
    // Create chase camera
    chaseCameraRef.current = new ChaseCamera(camera, vehiclePhysicsRef.current);
    
    // Initialize overflight camera
    overflightCameraRef.current = new OverflightCamera(camera, processedTrackPoints);
    setOverflightCamera(overflightCameraRef.current);
    
    // Start looping overflight automatically
    overflightCameraRef.current.startLoop();
    
    // Set up game loop
    gameLoop.initialize(physicsWorld, () => {
      // Render callback
      if (vehicleRendererRef.current) {
        vehicleRendererRef.current.update();
      }
      
      // Update overflight camera if animating
      if (overflightCameraRef.current && overflightCameraRef.current.isAnimating) {
        overflightCameraRef.current.update();
      }
    });

    // Add update callback for vehicle controller
    gameLoop.addUpdateCallback((deltaTime) => {
      if (vehicleControllerRef.current) {
        vehicleControllerRef.current.updateInput(controls);
      }
      
      if (chaseCameraRef.current) {
        chaseCameraRef.current.update(deltaTime);
      }
    });

    // Start game loop
    gameLoop.start();

    return () => {
      console.log('[NewRaceScene] Cleaning up...');
      gameLoop.stop();
      
      if (vehiclePhysicsRef.current) {
        vehiclePhysicsRef.current.dispose();
      }
      if (vehicleRendererRef.current) {
        vehicleRendererRef.current.dispose();
      }
      if (vehicleControllerRef.current) {
        vehicleControllerRef.current.dispose();
      }
      if (chaseCameraRef.current) {
        chaseCameraRef.current.dispose();
      }
      if (trackColliderRef.current) {
        trackColliderRef.current.dispose();
      }
    };
  }, [processedTrackPoints, physicsWorld, gameLoop, camera, scene]);

  // Update track collider when track changes
  useEffect(() => {
    if (trackColliderRef.current && processedTrackPoints) {
      // Create track geometry for collider
      const curve = new THREE.CatmullRomCurve3(processedTrackPoints, trackType === 'circuit');
      const geometry = new THREE.TubeGeometry(curve, processedTrackPoints.length * 10, 10, 8, false);
      
      trackColliderRef.current.updateTrackCollider(geometry);
    }
  }, [processedTrackPoints, trackType]);

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.6} />
      <directionalLight 
        position={[10, 10, 5]} 
        intensity={1} 
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      
      {/* Camera positioning for track preview */}
      <PerspectiveCamera 
        makeDefault 
        position={[0, 8, 15]} 
        fov={60}
        near={0.1}
        far={1000}
      />
      
      {/* Ground plane for reference */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshStandardMaterial color={0x90EE90} />
      </mesh>
      
      {/* Track Component (will use context) */}
      <Track />
      
      {/* Checkpoints */}
      {processedTrackPoints && (
        <Checkpoints
          trackPoints={processedTrackPoints}
          progressPoints={[]} // Will be calculated
          trackType={trackType}
        />
      )}

      {/* Buildings and Enhanced Elements */}
      {buildingData && originCoords && (
        <EnvironmentRenderer 
          buildingData={buildingData} 
          originCoords={originCoords} 
          trackPoints={processedTrackPoints}
          enhancedData={enhancedData}
        />
      )}
    </>
  );
}

function AppNew() {
  // --- Layout State --- 
  const [layoutPhase, setLayoutPhase] = useState('initial');
  
  // --- Location State --- 
  const [selectedLocationCoords, setSelectedLocationCoords] = useState(null);
  const [selectedLocationLabel, setSelectedLocationLabel] = useState(''); 
  
  // --- Search State --- 
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const geoProvider = useMemo(() => new OpenStreetMapProvider(), []);
  const debounceTimeoutRef = useRef(null);

  // --- Track Definition State --- 
  const [trackCoordinates, setTrackCoordinates] = useState(null);
  const [trackType, setTrackType] = useState('circuit'); 
  const [customTrackPoints, setCustomTrackPoints] = useState([]); 
  const [osmElements, setOsmElements] = useState(null); 
  const [buildingData, setBuildingData] = useState(null);
  const [enhancedData, setEnhancedData] = useState(null); 
  const [pathfindingSuccess, setPathfindingSuccess] = useState(false);
  const pointsNeeded = POINTS_CONFIG[trackType];
  const { width, height } = useWindowSize();

  // --- 3D Preview State ---
  const [processedTrackPoints, setProcessedTrackPoints] = useState(null);
  const [trackLength, setTrackLength] = useState(0); 
  const [trackVersion, setTrackVersion] = useState(0);

  // --- Day/Night State ---
  const [isDay, setIsDay] = useState(null); 
  const [sunTimesLoading, setSunTimesLoading] = useState(false);
  const [sunTimesError, setSunTimesError] = useState(null);

  // --- General State --- 
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // --- New Architecture State ---
  const [gameStateManager] = useState(() => new GameStateManager());
  const [gameLoop] = useState(() => new GameLoop());
  const [physicsWorld] = useState(() => new PhysicsWorld());
  const [networkManager] = useState(() => new NetworkManager(gameStateManager));
  const [overflightCamera, setOverflightCamera] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState('Generating Track...');
  
  // --- Refs ---
  const canvasContainerRef = useRef();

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
    return ways;
  }, [osmElements]);

  const sceneSettings = useMemo(() => {
    if (isDay === null) return { bgColor: DAY_BG_COLOR, fogColor: DAY_FOG_COLOR, ambientIntensity: DAY_AMBIENT_INTENSITY, sunPosition: DAY_SUN_POSITION, directionalIntensity: DAY_DIRECTIONAL_INTENSITY };
    if (isDay) return { bgColor: DAY_BG_COLOR, fogColor: DAY_FOG_COLOR, ambientIntensity: DAY_AMBIENT_INTENSITY, sunPosition: DAY_SUN_POSITION, directionalIntensity: DAY_DIRECTIONAL_INTENSITY };
    return { bgColor: NIGHT_BG_COLOR, fogColor: NIGHT_FOG_COLOR, ambientIntensity: NIGHT_AMBIENT_INTENSITY, sunPosition: NIGHT_SUN_POSITION, directionalIntensity: NIGHT_DIRECTIONAL_INTENSITY };
  }, [isDay]);

  // Initialize new architecture
  useEffect(() => {
    console.log('[AppNew] Initializing new architecture...');
    
    // Start physics world
    physicsWorld.start();
    
    // Initialize network manager
    if (MULTIPLAYER_ENABLED) {
      networkManager.initialize().catch(error => {
        console.error('[AppNew] Failed to initialize network:', error);
        setError('Failed to connect to multiplayer server');
      });
    }

    return () => {
      console.log('[AppNew] Cleaning up...');
      gameLoop.dispose();
      physicsWorld.dispose();
      networkManager.dispose();
    };
  }, []);

  // Process Track for 3D
  useEffect(() => {
    if (trackCoordinates && trackCoordinates.length > 1 && selectedLocationCoords) {
      console.log("Processing final track coordinates for 3D...");
      const processed = processTrackFor3D(trackCoordinates, selectedLocationCoords, trackType);
      setProcessedTrackPoints(processed); 
      setTrackVersion(v => v + 1);

      if (processed && processed.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(processed);
        const curveLength = curve.getLength();
        setTrackLength(curveLength);
        console.log(`Calculated track curve length: ${curveLength.toFixed(2)} units`);
      } else {
        setTrackLength(0);
      }
    } else {
      setProcessedTrackPoints(null);
      setTrackLength(0);
    }
  }, [trackCoordinates, selectedLocationCoords, trackType]);

  // Fetch Sunrise/Sunset
  useEffect(() => {
    if (selectedLocationCoords) {
      const [latitude, longitude] = selectedLocationCoords;
      const apiUrl = `https://api.sunrise-sunset.org/json?lat=${latitude}&lng=${longitude}&formatted=0&date=today`; 
      
      let isMounted = true; 
      setSunTimesLoading(true);
      setSunTimesError(null);
      setIsDay(null);

      fetch(apiUrl)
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

  // Reset points if track type changes
  useEffect(() => {
      if (layoutPhase === 'defineTrack') {
          setCustomTrackPoints([]);
          setTrackCoordinates(null);
          setPathfindingSuccess(false);
          setError(null);
      }
  }, [trackType, layoutPhase]);

  // --- Handlers --- 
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
      console.log("(AppNew) Debounced search for:", term);
      setIsSearching(true);
      setSearchResults([]);
      try {
        const results = await geoProvider.search({ query: term });
        console.log("(AppNew) Search results:", results);
        setSearchResults(results.slice(0, 5)); 
      } catch (error) {
        console.error("(AppNew) Geosearch error:", error);
      } finally {
        setIsSearching(false);
      }
    }, 500);
  }, [geoProvider]);

  const handleInputChange = (event) => {
    const term = event.target.value;
    setSearchTerm(term);
    setIsSearching(true);
    debouncedSearch(term);
  };

  const handleResultSelected = useCallback((result) => {
    if (result && result.y && result.x) {
      const coords = [result.y, result.x];
      const label = result.label;
      console.log("(AppNew) Location selected via search:", coords, label);
      setSearchTerm(label); 
      setSelectedLocationCoords(coords);
      setSelectedLocationLabel(label);
      setSearchResults([]); 
      setError(null);
      setLayoutPhase('defineTrack'); 
      setCustomTrackPoints([]);
      setTrackCoordinates(null);
      setProcessedTrackPoints(null);
      setOsmElements(null);
      setBuildingData(null);
      setPathfindingSuccess(false);
      setTrackLength(0);
      setIsDay(null);
    } else {
      console.warn("(AppNew) Invalid search result selected:", result);
    }
  }, []);

  const handleAddCustomPoint = useCallback(async (latlng) => {
    if (layoutPhase !== 'defineTrack' || customTrackPoints.length >= pointsNeeded) return;

    const newPoints = [...customTrackPoints, [latlng.lat, latlng.lng]];
    setCustomTrackPoints(newPoints);
    console.log(`(AppNew - ${trackType}) Added custom track point ${newPoints.length}/${pointsNeeded}:`, [latlng.lat, latlng.lng]);

    if (newPoints.length === pointsNeeded) {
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

  const handleRetryPoints = useCallback(() => {
    setCustomTrackPoints([]);
    setTrackCoordinates(null);
    setPathfindingSuccess(false);
    setError(null);
  }, []);

  const startPreview = useCallback(async () => {
    if (!trackCoordinates || trackCoordinates.length === 0) {
      alert('Please define track points first!');
      return;
    }
    
    setLoading(true);
    setIsLoading(true);
    setLoadingProgress(0);
    setError(null);
    
    try {
      console.log('[AppNew] Finalizing track with coordinates:', trackCoordinates);
      
      // Simulate loading steps with progress
      const steps = [
        { progress: 10, message: 'Fetching Map Data...' },
        { progress: 25, message: 'Finding Optimal Path...' },
        { progress: 50, message: 'Building Track Geometry...' },
        { progress: 75, message: 'Generating Environment...' },
        { progress: 90, message: 'Finalizing Track...' },
        { progress: 100, message: 'Track Ready!' }
      ];
      
      for (const step of steps) {
        setLoadingProgress(step.progress);
        setLoadingMessage(step.message);
        await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 500));
      }
      
              // Process track coordinates for 3D rendering
              const processed = processTrackFor3D(trackCoordinates, selectedLocationCoords, trackType);
              setProcessedTrackPoints(processed);
              
              // Calculate track length (simple approximation)
              const length = processed ? processed.length * 0.1 : 0; // Rough estimate
              setTrackLength(length);
      
      // Move to preview phase
      setLayoutPhase('preview');
      setError(null);
    } catch (err) {
      console.error('[AppNew] Error during track finalization:', err);
      setError('Failed to generate track. Please try again.');
    } finally {
      setLoading(false);
      setIsLoading(false);
      setLoadingProgress(0);
    }
  }, [trackCoordinates, processedTrackPoints, selectedLocationCoords]);

  const handleStartRace = useCallback(() => {
    console.log("Starting race with new architecture...");
    
    // Stop the looping overflight and start the race
    if (overflightCamera) {
      console.log("Stopping overflight and starting race...");
      overflightCamera.stop();
    }
    
    gameStateManager.setState(GAME_STATES.RACING);
  }, [gameStateManager, overflightCamera]);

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

  // Map Configs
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

  return (
    <div className={`App app-layout ${gameStateManager.getCurrentState() === GAME_STATES.RACING ? 'race-mode' : ''}`}>
      {/* Loading Screen */}
      <LoadingScreen 
        isVisible={isLoading}
        progress={loadingProgress}
        message={loadingMessage}
      />
      
      {/* Global Error Display */}
      {error && layoutPhase !== 'defineTrack' && (
        <div className="error-message global-error"> Error: {error} </div>
      )}

      {/* Multiplayer Status */}
      {MULTIPLAYER_ENABLED && (
        <div className="multiplayer-status">
          <FaWifi style={{ marginRight: '5px' }} />
          Multiplayer: {networkManager.isConnectedToNetwork() ? 'Connected' : 'Disconnected'}
        </div>
      )}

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

            <h4>2. Select Points on Map</h4>
             <p>Click {pointsNeeded} points on the map to define the {trackType === 'circuit' ? 'corners' : 'start and end'}.</p>
            <p><strong>Points selected: {customTrackPoints.length} / {pointsNeeded}</strong></p>
            
            {loading && <p>Calculating route...</p>} 
            {error && <div className="error-message" style={{ marginTop: '10px' }}>Error: {error}</div>}
            {pathfindingSuccess && <p style={{color: 'var(--color-primary)', fontWeight: 'bold'}}>Route calculation successful!</p>}
            
            {(customTrackPoints.length > 0 || trackCoordinates) && (
                 <button onClick={handleRetryPoints} className="button-retry" style={{ width: '100%', marginTop: '10px' }}>
                   <FaUndo style={{ marginRight: '5px' }}/> Reset Points
                 </button>
             )}
            <hr />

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
              setEnhancedData={setEnhancedData}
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
                 checkpointProgressPoints={[]}
                 trackType={trackType}
                 size={120}
               />
            }
            <hr/>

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
                <>
                  <Canvas
                      shadows
                      style={{ background: sceneSettings.bgColor }}
                      gl={{ antialias: true }} 
                  >
                      <Suspense fallback={null}>
                          <TrackContext.Provider value={{ processedTrackPoints, trackType }}>
                            {console.log('[TrackContext.Provider] Providing processedTrackPoints:', processedTrackPoints?.length, 'trackType:', trackType)}
                              <NewRaceScene
                                processedTrackPoints={processedTrackPoints}
                                buildingData={buildingData}
                                originCoords={selectedLocationCoords}
                                trackType={trackType}
                                enhancedData={enhancedData}
                                gameStateManager={gameStateManager}
                                gameLoop={gameLoop}
                                physicsWorld={physicsWorld}
                                networkManager={networkManager}
                                setOverflightCamera={setOverflightCamera}
                              />
                          </TrackContext.Provider>
                      </Suspense>
                  </Canvas>
                  
                  {/* Overflight Animation Overlay */}
                  {overflightCamera && overflightCamera.isAnimating && (
                    <div style={{
                      position: 'absolute',
                      top: '20px',
                      right: '20px',
                      background: 'rgba(0, 0, 0, 0.7)',
                      color: 'white',
                      padding: '10px 20px',
                      borderRadius: '8px',
                      fontSize: '14px',
                      fontWeight: 'bold',
                      zIndex: 1000,
                      textAlign: 'center'
                    }}>
                      🚁 Track Preview
                      <div style={{ fontSize: '12px', marginTop: '3px', opacity: 0.8 }}>
                        Click "Start Race!" to begin
                      </div>
                    </div>
                  )}
                </>
             )}
          </div>
        </div>
      )}
    </div>
  );
}

export { TrackContext };
export default AppNew;
