import React, { /*useState,*/ useEffect, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
// Removed leaflet-geosearch imports as search is now external
// import 'leaflet-geosearch/dist/geosearch.css';
// import { GeoSearchControl, OpenStreetMapProvider } from 'leaflet-geosearch';

// Fix marker icon issue with webpack
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:2567';
const FETCH_DEBOUNCE_MS = 500; // Wait 500ms after map stops moving

// --- FetchOsmData Component (Handles fetching for the current view) ---
function FetchOsmData({ isActive = true, setOsmElements, setBuildingData, setEnhancedData, setLoading, setError }) {
  const map = useMap();
  const debounceTimeoutRef = useRef(null);

  const fetchData = useCallback(async () => {
    if (!isActive) return; // Don't fetch if not active
    setLoading(true);
    setError(null);
    try {
      const bounds = map.getBounds();
      console.log('(FetchOsmData) Debounced Fetch Triggered. Bounds:', bounds);
      // Fetch both basic and enhanced OSM data
      const [basicResponse, enhancedResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/api/osm/query`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bounds }),
        }),
        fetch(`${API_BASE_URL}/api/osm/query-enhanced`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bounds }),
        })
      ]);
      if (!basicResponse.ok) {
        const errorData = await basicResponse.json();
        throw new Error(errorData.error || `HTTP error! status: ${basicResponse.status}`);
      }
      
      if (!enhancedResponse.ok) {
        console.warn('Enhanced OSM data not available, continuing with basic data only');
        // Continue with just basic data if enhanced fails
        const basicData = await basicResponse.json();
        if (basicData && basicData.elements && basicData.buildings) {
            setOsmElements(basicData.elements);
            setBuildingData(basicData.buildings);
            console.log(`(FetchOsmData) Received ${basicData.elements.length} elements and ${basicData.buildings.length} buildings.`);
        }
        return;
      }
      
      const [basicData, enhancedData] = await Promise.all([
        basicResponse.json(),
        enhancedResponse.json()
      ]);
      
      // Separate the data using the new setters
      if (basicData && basicData.elements && basicData.buildings) {
          setOsmElements(basicData.elements);
          setBuildingData(basicData.buildings);
          console.log(`(FetchOsmData) Received ${basicData.elements.length} elements and ${basicData.buildings.length} buildings.`);
      } else {
          console.warn("(FetchOsmData) Received basic data is missing elements or buildings key.", basicData);
      }
      
      // Set enhanced data
      if (enhancedData) {
          setEnhancedData(enhancedData);
          console.log(`(FetchOsmData) Enhanced data:`, {
            buildings: enhancedData.buildings?.length || 0,
            pois: Object.values(enhancedData.pois || {}).flat().length,
            vegetation: Object.values(enhancedData.vegetation || {}).flat().length,
            landuse: Object.values(enhancedData.landuse || {}).flat().length,
            water: Object.values(enhancedData.water || {}).flat().length
          });
      } else {
          console.warn("(FetchOsmData) Received enhanced data is missing.", enhancedData);
      }
    } catch (err) {
      console.error("(FetchOsmData) Failed to fetch OSM data:", err);
      setError(err.message);
      setOsmElements(null); // Clear both on error
      setBuildingData(null);
      setEnhancedData(null);
    } finally {
      setLoading(false);
    }
  }, [map, isActive, setOsmElements, setBuildingData, setLoading, setError]);

  const debouncedFetch = useCallback(() => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }
    debounceTimeoutRef.current = setTimeout(() => {
      fetchData();
    }, FETCH_DEBOUNCE_MS);
  }, [fetchData]);

  useEffect(() => {
    if (isActive) {
      fetchData(); // Fetch initial
      map.on('moveend', debouncedFetch);
      map.on('zoomend', debouncedFetch);
    }
    // Cleanup
    return () => {
      map.off('moveend', debouncedFetch);
      map.off('zoomend', debouncedFetch);
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, [map, isActive, debouncedFetch, fetchData]);

  return null; 
}

// --- SearchField Component (REMOVED) ---
// function SearchField({ onResultSelected, isActive = true }) { ... }

// --- MapClickHandler Component (Handles clicks for points) ---
function MapClickHandler({ isCreating, onMapClick }) {
  useMapEvents({
    click(e) {
      if (isCreating) {
        // console.log('Map clicked at:', e.latlng);
        onMapClick(e.latlng);
      }
    },
  });
  return null;
}

// === Main MapDisplay Component ===
const MapDisplay = ({ 
  // --- Data & State --- 
  osmWays,              // Derived ways for display
  selectedTrack,        // Final track polyline
  customTrackPoints,    // Points being placed 
  // --- State Setters (from App) --- 
  setOsmElements,
  setBuildingData,
  setEnhancedData,
  setLoading,
  setError,
  // --- Mode & Interaction --- 
  centerCoords = [47.77, 16.33], // Default center (Bad Sauerbrunn)
  isCreatingCustomTrack = false, 
  onAddCustomPoint = () => {},     
  // --- Configuration Props --- 
  mapConfig = { // Default config
    height: '100%',
    zoom: 14,
    interaction: true, // Allow pan/zoom?
    search: false,      // Show search bar?
    fetchData: true,   // Fetch road data?
    showWays: true,    // Show blue road lines?
    showMarkers: true, // Show custom point markers?
    showSelectedTrack: true, // Show red final track?
    enableClicks: false, // Enable onMapClick? (Used by MapClickHandler)
    onSearchResult: null // Callback for search result
  }
}) => {

  const mapKey = centerCoords.join('-'); // Key to force re-render on center change

  const mapContainerStyle = {
    height: mapConfig.height || '100%',
    width: '100%',
    borderRadius: '6px', // Match theme
    cursor: isCreatingCustomTrack ? 'crosshair' : 'grab',
  };

  return (
    <MapContainer 
      key={mapKey} // Use key here
      center={centerCoords} 
      zoom={mapConfig.zoom || 14} 
      style={mapContainerStyle}
      // Control interaction based on config
      dragging={mapConfig.interaction}
      touchZoom={mapConfig.interaction}
      doubleClickZoom={mapConfig.interaction}
      scrollWheelZoom={mapConfig.interaction}
      boxZoom={mapConfig.interaction}
      keyboard={mapConfig.interaction}
      zoomControl={mapConfig.interaction} // Show +/- buttons?
    >
      {/* Use Stadia Stamen Toner Background Tiles */}
      <TileLayer
        attribution='&copy; <a href="https://www.stadiamaps.com/" target="_blank">Stadia Maps</a>, &copy; <a href="https://www.stamen.com/" target="_blank">Stamen Design</a>, &copy; <a href="https://openmaptiles.org/" target="_blank">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tiles.stadiamaps.com/tiles/stamen_toner_background/{z}/{x}/{y}{r}.png"
        maxZoom={20}
      />

      {/* Conditionally render fetched OSM ways */}
      {mapConfig.showWays && !isCreatingCustomTrack && osmWays
        ?.filter(way => !selectedTrack || JSON.stringify(way) !== JSON.stringify(selectedTrack))
        .map((way, index) => (
          <Polyline key={`osm-${index}`} positions={way} color="#00bfff" weight={3} opacity={0.7}/> // Use theme color
      ))}

      {/* Conditionally render the finalized selected track */}
      {mapConfig.showSelectedTrack && selectedTrack && (
        <Polyline
          key="selected-track"
          positions={selectedTrack}
          color="#ff4d4d" // Theme red
          weight={5}
          opacity={1}
        />
      )}

      {/* Conditionally render markers for custom track points being added */}
      {mapConfig.showMarkers && isCreatingCustomTrack && customTrackPoints?.map((point, index) => (
        <Marker key={`custom-point-${index}`} position={point}>
          <Popup>CP {index + 1}</Popup> {/* CP = Checkpoint */}
        </Marker>
      ))}

      {/* Conditionally activate data fetching */}
      {mapConfig.fetchData && (
        <FetchOsmData 
          isActive={mapConfig.fetchData} 
          setOsmElements={setOsmElements}
          setBuildingData={setBuildingData}
          setEnhancedData={setEnhancedData}
          setLoading={setLoading} 
          setError={setError} 
        />
      )}

      {/* Conditionally activate click handler */}
      {mapConfig.enableClicks && <MapClickHandler isCreating={isCreatingCustomTrack} onMapClick={onAddCustomPoint} />}

    </MapContainer>
  );
};

export default MapDisplay; 