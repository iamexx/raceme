const express = require('express');
const axios = require('axios');
const Graph = require('node-dijkstra'); // Import Dijkstra library
const { getDistanceFromLatLonInKm } = require('../utils/geoUtils'); // Import distance util

const router = express.Router();

const OVERPASS_API_URL = 'https://overpass-api.de/api/interpreter';
const DEFAULT_BUILDING_HEIGHT = 10; // Default height in meters

// --- Helper: Find nearest node *within the road graph* to a lat/lon point ---
// Now accepts adjacencyList to filter nodes
function findNearestRoadNode(targetPoint, nodeMap, adjacencyList) {
  let nearestNodeId = null;
  let minDistance = Infinity;

  for (const nodeId in nodeMap) {
    // *** Check if node is part of the road graph ***
    if (adjacencyList.hasOwnProperty(nodeId)) {
        const nodeCoords = nodeMap[nodeId];
        if (!nodeCoords) continue; // Skip if coords missing for some reason
        
        const distance = getDistanceFromLatLonInKm(targetPoint[0], targetPoint[1], nodeCoords[0], nodeCoords[1]);
        if (distance < minDistance) {
          minDistance = distance;
          nearestNodeId = nodeId;
        }
    }
    // ******************************************
  }
  if (nearestNodeId) {
      console.log(`Snapped point ${targetPoint} to ROAD node ${nearestNodeId} (dist: ${minDistance.toFixed(3)}km)`);
  } else {
      console.warn(`Could not snap point ${targetPoint} to any node in the road graph.`);
  }
  return nearestNodeId;
}

// POST /api/osm/query
router.post('/query', async (req, res) => {
  const { bounds } = req.body; // Expecting bounds like { _southWest: { lat, lng }, _northEast: { lat, lng } }

  if (!bounds || !bounds._southWest || !bounds._northEast) {
    return res.status(400).json({ error: 'Invalid bounds provided.' });
  }

  const bbox = `${bounds._southWest.lat},${bounds._southWest.lng},${bounds._northEast.lat},${bounds._northEast.lng}`;

  // Updated Overpass query to include roads AND buildings
  const query = `
    [out:json][timeout:25];
    (
      // Roads
      way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"](${bbox});
      // Buildings
      way["building"](${bbox});
    );
    // Union of results, then fetch nodes, then output
    (._;>;);
    out geom; // Use geom to get coordinates directly in ways
  `;

  try {
    console.log(`Querying Overpass for bbox: ${bbox}`);
    const response = await axios.post(OVERPASS_API_URL, `data=${encodeURIComponent(query)}`, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    console.log('Overpass response received.');
    const osmData = response.data;

    // Process response to extract buildings
    const buildings = [];
    const nodes = {}; // Temporary map for building polygon construction

    // First pass: collect all nodes (needed if using `out body` instead of `out geom`)
    // With `out geom`, nodes might not be separate top-level elements, but embedded
    osmData.elements.forEach(element => {
        if (element.type === 'node') {
            nodes[element.id] = [element.lat, element.lon];
        }
    });

    osmData.elements.forEach(element => {
      if (element.type === 'way' && element.tags && element.tags.building) {
        const polygon = [];
        if (element.geometry) { // Using `out geom` puts geometry here
            element.geometry.forEach(node => {
                polygon.push([node.lat, node.lon]);
            });
        } else if (element.nodes && nodes) { // Fallback if using `out body`
            element.nodes.forEach(nodeId => {
                if (nodes[nodeId]) {
                    polygon.push(nodes[nodeId]);
                }
            });
        }
        
        // Ensure polygon is closed if it has points
        if (polygon.length > 0 && (polygon[0][0] !== polygon[polygon.length - 1][0] || polygon[0][1] !== polygon[polygon.length - 1][1])) {
            polygon.push([...polygon[0]]); // Add copy of first point to the end
        }

        if (polygon.length > 2) { // Need at least 3 points for a polygon
          // Basic height calculation (can be improved)
          let height = DEFAULT_BUILDING_HEIGHT;
          if (element.tags.height) {
            const parsedHeight = parseFloat(element.tags.height);
            if (!isNaN(parsedHeight)) height = parsedHeight;
          } else if (element.tags['building:levels']) {
            const levels = parseInt(element.tags['building:levels'], 10);
            if (!isNaN(levels)) height = levels * 3.5; // Estimate 3.5m per level
          }

          buildings.push({
            id: element.id,
            polygon: polygon,
            height: height,
            tags: element.tags // Include tags for potential future use
          });
        }
      }
    });
    console.log(`Processed ${buildings.length} buildings.`);

    // Return original elements (for pathfinding) and processed buildings
    res.json({ 
      elements: osmData.elements, // Keep original elements for pathfinding
      buildings: buildings 
    }); 

  } catch (error) {
    console.error('Error querying Overpass API:', error.message);
    if (error.response) {
      console.error('Overpass Error Status:', error.response.status);
      console.error('Overpass Error Data:', error.response.data);
      res.status(error.response.status).json({ error: 'Error fetching data from Overpass API.', details: error.response.data });
    } else {
      res.status(500).json({ error: 'Internal server error while querying Overpass API.' });
    }
  }
});

// POST /api/osm/find-path
router.post('/find-path', async (req, res) => {
  // Get trackType from body, default to 'circuit' if missing
  const { points, osmElements, trackType = 'circuit' } = req.body;

  // Validate points based on trackType
  const pointsNeeded = trackType === 'a-to-b' ? 2 : 4;
  if (!points || points.length !== pointsNeeded || !osmElements) {
    return res.status(400).json({ 
      error: `Invalid input: Requires ${pointsNeeded} points for type '${trackType}' and OSM elements.` 
    });
  }

  console.log(`(Pathfind ${trackType}) Received ${points.length} points and ${osmElements.length} OSM elements.`);

  try {
    // 1. Build Node Map (ID -> [lat, lon]) 
    const nodeMap = {};
     osmElements.forEach(el => {
      if (el.type === 'node') {
        if (!nodeMap[el.id]) nodeMap[el.id] = [el.lat, el.lon];
      }
    });
    console.log(`(Pathfind) Built node map with ${Object.keys(nodeMap).length} nodes.`);

    // 2. Build Adjacency List for roads only
    const adjacencyList = {};
    let edgeCount = 0;
    osmElements.forEach(el => {
      if (el.type === 'way' && el.tags && el.tags.highway && el.nodes && el.nodes.length > 1) { 
        for (let i = 0; i < el.nodes.length - 1; i++) {
          const nodeAId = el.nodes[i];
          const nodeBId = el.nodes[i + 1];
          const nodeACoords = nodeMap[nodeAId];
          const nodeBCoords = nodeMap[nodeBId];

          if (nodeACoords && nodeBCoords) {
            const distance = getDistanceFromLatLonInKm(nodeACoords[0], nodeACoords[1], nodeBCoords[0], nodeBCoords[1]);
            const edgeWeight = Math.max(distance, 0.001); 

            const nodeAIdStr = String(nodeAId);
            const nodeBIdStr = String(nodeBId);

            if (!adjacencyList[nodeAIdStr]) adjacencyList[nodeAIdStr] = {};
            adjacencyList[nodeAIdStr][nodeBIdStr] = edgeWeight;

            if (!adjacencyList[nodeBIdStr]) adjacencyList[nodeBIdStr] = {};
            adjacencyList[nodeBIdStr][nodeAIdStr] = edgeWeight;
            
            edgeCount += 2; 
          }
        }
      }
    });
    console.log(`(Pathfind) Built adjacency list for roads: ${Object.keys(adjacencyList).length} nodes, ${edgeCount} edges.`);

    // 2b. Create Graph instance 
    const route = new Graph(adjacencyList);
    if (Object.keys(adjacencyList).length === 0) {
        console.error("(Pathfind) Road adjacency list is empty.");
        return res.status(400).json({ error: 'Could not build road graph from provided OSM data.' });
    }

    // 3. Snap User Points to *Road Graph* Nodes
    const snappedNodeIds = points.map(p => findNearestRoadNode(p, nodeMap, adjacencyList));
    console.log('(Pathfind) Snapped points to node IDs:', snappedNodeIds);
    
    if (snappedNodeIds.some(id => !id)) {
        const failedIndices = snappedNodeIds.map((id, index) => id ? -1 : index + 1).filter(i => i !== -1);
        return res.status(400).json({ error: `Could not snap point(s) ${failedIndices.join(', ')} to the road network. Try clicking closer to roads.` });
    }

    // 4. Find Paths Between Snapped Points based on trackType
    const pathSegments = [];
    let pathFound = true;
    let startNode, endNode, segment;

    if (trackType === 'a-to-b') {
        startNode = String(snappedNodeIds[0]);
        endNode = String(snappedNodeIds[1]);
        console.log(`(Pathfind A-B) Finding path segment from ${startNode} to ${endNode}...`);
        segment = route.path(startNode, endNode);
        if (!segment) {
            console.error(`(Pathfind A-B) No path found between ${startNode} and ${endNode}`);
            pathFound = false;
        } else {
            pathSegments.push(...segment);
            console.log(`(Pathfind A-B) -> Found path with ${segment.length} nodes.`);
        }
    } else { // circuit
        for (let i = 0; i < snappedNodeIds.length; i++) {
          startNode = String(snappedNodeIds[i]); 
          endNode = String(snappedNodeIds[(i + 1) % snappedNodeIds.length]); // Loop back for circuit
          
          console.log(`(Pathfind Circuit) Finding path segment from ${startNode} to ${endNode}...`);
          segment = route.path(startNode, endNode);
          
          if (!segment) {
            console.error(`(Pathfind Circuit) No path found between ${startNode} and ${endNode}`);
            pathFound = false;
            break; // Exit loop if one segment fails
          }
          
          // Append segment, removing duplicate start node for segments > 0
          pathSegments.push(...(i === 0 ? segment : segment.slice(1))); 
          console.log(`(Pathfind Circuit) -> Found segment with ${segment.length} nodes.`);
        }
    }

    // Handle pathfinding failure
    if (!pathFound) {
      // Error message could be more specific about which points failed if needed
      return res.status(400).json({ error: `Could not find a valid road path for the selected points. Try selecting points closer to roads or different points.` });
    }

    // 5. Convert Path Node IDs to Coordinates
    console.log(`(Pathfind ${trackType}) Combined path has ${pathSegments.length} nodes.`);
    const finalPathCoords = pathSegments.map(nodeId => nodeMap[nodeId]).filter(coords => coords);
    console.log(`(Pathfind ${trackType}) Final path has ${finalPathCoords.length} coordinates.`);
    
    if (finalPathCoords.length < 2) {
       return res.status(400).json({ error: 'Pathfinding resulted in a very short or invalid path.' });
    }

    // 6. Return Path
    res.json({ path: finalPathCoords });

  } catch (error) {
    console.error('Error during pathfinding:', error);
    res.status(500).json({ error: 'Internal server error during pathfinding.', details: error.message });
  }
});

module.exports = router; 