const express = require('express');
const axios = require('axios');

const router = express.Router();
const OVERPASS_API_URL = 'https://overpass-api.de/api/interpreter';

// Enhanced OSM data fetcher with rich POI and vegetation data
router.post('/query-enhanced', async (req, res) => {
  const { bounds } = req.body;

  if (!bounds || !bounds._southWest || !bounds._northEast) {
    return res.status(400).json({ error: 'Invalid bounds provided.' });
  }

  const bbox = `${bounds._southWest.lat},${bounds._southWest.lng},${bounds._northEast.lat},${bounds._northEast.lng}`;

  // Rich Overpass query with multiple data types
  const query = `
    [out:json][timeout:30];
    (
      // Roads (existing)
      way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential)$"](${bbox});
      
      // Buildings with detailed types
      way["building"](${bbox});
      relation["building"](${bbox});
      
      // Points of Interest - Religious & Cultural
      node["amenity"~"^(place_of_worship|school|hospital|university|college)$"](${bbox});
      node["tourism"~"^(museum|attraction|information|hotel)$"](${bbox});
      
      // Commercial POIs
      node["shop"~"^(supermarket|convenience|clothes|electronics|pharmacy)$"](${bbox});
      node["amenity"~"^(restaurant|cafe|bank|fuel|parking)$"](${bbox});
      
      // Leisure & Recreation
      way["leisure"~"^(park|garden|playground|sports_centre|swimming_pool)$"](${bbox});
      node["leisure"~"^(park|garden|playground)$"](${bbox});
      
      // Land Use & Vegetation
      way["landuse"~"^(forest|grass|farmland|residential|commercial|industrial)$"](${bbox});
      way["natural"~"^(tree|wood|grassland|scrub|heath)$"](${bbox});
      node["natural"~"^(tree|wood)$"](${bbox});
      
      // Water Features
      way["natural"="water"](${bbox});
      way["waterway"~"^(river|stream|canal|ditch)$"](${bbox});
      
      // Transportation Infrastructure
      node["public_transport"~"^(station|stop)$"](${bbox});
      way["amenity"="parking"](${bbox});
      node["highway"~"^(bus_stop|traffic_signals)$"](${bbox});
    );
    (._;>;);
    out geom;
  `;

  try {
    console.log(`Querying Enhanced OSM data for bbox: ${bbox}`);
    const response = await axios.post(OVERPASS_API_URL, `data=${encodeURIComponent(query)}`, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    console.log('Enhanced OSM response received.');
    const osmData = response.data;

    // Process different types of data
    const processedData = {
      buildings: [],
      roads: [],
      pois: {
        religious: [],
        commercial: [],
        leisure: [],
        transport: []
      },
      vegetation: {
        parks: [],
        forests: [],
        trees: []
      },
      landuse: {
        residential: [],
        commercial: [],
        industrial: [],
        farmland: []
      },
      water: {
        rivers: [],
        lakes: [],
        streams: []
      }
    };

    osmData.elements.forEach(element => {
      const tags = element.tags || {};
      
      // Buildings
      if (tags.building) {
        processedData.buildings.push({
          id: element.id,
          type: tags.building,
          height: parseFloat(tags['building:levels']) * 3 || 10, // Estimate height
          geometry: element.geometry,
          tags: tags
        });
      }
      
      // Roads
      if (tags.highway) {
        processedData.roads.push({
          id: element.id,
          type: tags.highway,
          geometry: element.geometry,
          tags: tags
        });
      }
      
      // Points of Interest
      if (tags.amenity === 'place_of_worship') {
        processedData.pois.religious.push({
          id: element.id,
          type: 'church',
          religion: tags.religion || 'unknown',
          name: tags.name || 'Unnamed Church',
          geometry: element.geometry,
          tags: tags
        });
      }
      
      if (tags.amenity === 'school' || tags.amenity === 'university') {
        processedData.pois.religious.push({
          id: element.id,
          type: 'school',
          name: tags.name || 'Unnamed School',
          geometry: element.geometry,
          tags: tags
        });
      }
      
      if (tags.shop || tags.amenity === 'restaurant' || tags.amenity === 'cafe') {
        processedData.pois.commercial.push({
          id: element.id,
          type: tags.shop || tags.amenity,
          name: tags.name || 'Unnamed Business',
          geometry: element.geometry,
          tags: tags
        });
      }
      
      // Leisure & Parks
      if (tags.leisure === 'park' || tags.leisure === 'garden') {
        processedData.vegetation.parks.push({
          id: element.id,
          type: tags.leisure,
          name: tags.name || 'Unnamed Park',
          geometry: element.geometry,
          tags: tags
        });
      }
      
      // Land Use
      if (tags.landuse) {
        const landuseType = tags.landuse;
        if (processedData.landuse[landuseType]) {
          processedData.landuse[landuseType].push({
            id: element.id,
            type: landuseType,
            geometry: element.geometry,
            tags: tags
          });
        }
      }
      
      // Water Features
      if (tags.natural === 'water') {
        processedData.water.lakes.push({
          id: element.id,
          type: 'lake',
          name: tags.name || 'Unnamed Water',
          geometry: element.geometry,
          tags: tags
        });
      }
      
      if (tags.waterway) {
        processedData.water.rivers.push({
          id: element.id,
          type: tags.waterway,
          name: tags.name || 'Unnamed Waterway',
          geometry: element.geometry,
          tags: tags
        });
      }
    });

    console.log(`Enhanced OSM data processed:`);
    console.log(`- Buildings: ${processedData.buildings.length}`);
    console.log(`- Roads: ${processedData.roads.length}`);
    console.log(`- Religious POIs: ${processedData.pois.religious.length}`);
    console.log(`- Commercial POIs: ${processedData.pois.commercial.length}`);
    console.log(`- Parks: ${processedData.vegetation.parks.length}`);
    console.log(`- Land use areas: ${Object.values(processedData.landuse).flat().length}`);
    console.log(`- Water features: ${Object.values(processedData.water).flat().length}`);

    res.json(processedData);

  } catch (error) {
    console.error('Enhanced OSM query error:', error);
    res.status(500).json({ error: 'Failed to fetch enhanced OSM data' });
  }
});

module.exports = router;
