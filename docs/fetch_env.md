# Environment Data Fetching and Rendering Plan

## Goal
Enhance visual immersion by fetching and rendering environmental features like buildings and vegetation near the race track using OpenStreetMap data.

## Phase 1: Simple Buildings

### 1. Backend API Update (`/api/osm/query`)

*   **Modify Overpass Query:** Extend the existing Overpass query to include ways tagged with `building=*` within the requested bounding box.
    *   **Example Snippet Addition:**
        ```overpassql
        way["building"](poly:"{poly_coords}");
        (._;>;);
        out geom;
        ```
        *(Note: Ensure nodes for these ways are also fetched correctly)*
*   **Data Processing:**
    *   Filter the Overpass result to separate building ways and their corresponding nodes.
    *   For each building way, assemble the coordinates of its nodes into an ordered array (polygon). Ensure the polygon is closed (first and last points are the same).
    *   Check for optional height tags (`height`, `building:levels`). If unavailable, assign a default height (e.g., 10 meters).
*   **API Response:** Modify the API response structure to include a new key, e.g., `buildings`, containing an array of building objects.
    *   **Example `building` object structure:**
        ```json
        {
          "id": 12345, // OSM Way ID
          "polygon": [[lat1, lon1], [lat2, lon2], ... [lat1, lon1]], // Closed polygon
          "height": 15 // Height in meters (calculated or default)
        }
        ```

### 2. Frontend State Update (`App.jsx`)

*   Add new state to hold the fetched building data: `const [buildingData, setBuildingData] = useState(null);`
*   Update the `FetchOsmData` component (or relevant fetching logic) to extract the `buildings` array from the API response and update the `buildingData` state.
*   Pass the `buildingData` state down to `Step3RaceView`.

### 3. Frontend Rendering (`Step3RaceView.jsx` & New Component)

*   **Create `EnvironmentRenderer.jsx`:**
    *   This component will receive the `buildingData` prop.
    *   It will also need the `trackCoordinates` or `processedTrackPoints` to determine the coordinate system's origin/center relative to the Lat/Lon data.
    *   **Coordinate Conversion:** Implement logic to convert the Lat/Lon building polygons into the 3D world coordinates used by Three.js/Cannon-es. This typically involves:
        *   Choosing a reference point (e.g., the first point of the track).
        *   Using a projection method (like Mercator or simpler equirectangular projection for local areas) to convert delta Lat/Lon to delta X/Z meters relative to the reference point.
    *   **Rendering:**
        *   Iterate through the converted building polygons.
        *   For each polygon, create a `THREE.Shape` from the X/Z coordinates.
        *   Use `THREE.ExtrudeGeometry` with the shape and the building's `height` to create the 3D mesh.
        *   Apply a simple `meshStandardMaterial`.
        *   *(Optimization Note: For many buildings, `InstancedMesh` would be necessary later, but start with individual meshes)*.
*   **Integrate into `Step3RaceView.jsx`:**
    *   Import `EnvironmentRenderer`.
    *   Render `<EnvironmentRenderer buildingData={buildingData} />` inside the `<Canvas>` alongside the `<Track />`.

## Phase 2: Simple Trees (Future)

*   Update Overpass query for `natural=tree`.
*   Process node coordinates.
*   Render using `InstancedMesh` with a simple tree model/sprite.

## Phase 3: Forest Areas (Future)

*   Update Overpass query for `landuse=forest`, `natural=wood`.
*   Process area polygons.
*   Implement random scattering of instanced trees within polygons.

## Considerations

*   **Performance:** Extruding many complex polygons can be slow. Instancing and LOD will be vital.
*   **Coordinate System:** Accurately converting Lat/Lon to the local 3D coordinate system is crucial.
*   **Data Gaps:** Handle missing height data gracefully. 