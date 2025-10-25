import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from 'colyseus';
import { monitor } from '@colyseus/monitor';

// Import Room handlers
import { RaceRoom } from "./rooms/RaceRoom";
import { LobbyRoom } from "./rooms/LobbyRoom";
import { RaceSignalingRoom } from "./rooms/RaceSignalingRoom";

// Import OSM routes
const osmRoutes = require('../routes/osmRoutes');
const enhancedOsmRoutes = require('../routes/enhancedOsmRoutes');

const port = Number(process.env.PORT || 2567);
const app = express();

app.use(cors());
// Increase payload limit for JSON requests (like our pathfinding data)
app.use(express.json({ limit: '10mb' }));
// Also increase limit for URL-encoded requests (used by Overpass query proxy)
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Mount API routes
app.use('/api/osm', osmRoutes);
app.use('/api/osm', enhancedOsmRoutes);

const server = http.createServer(app);
const gameServer = new Server({
  server,
});

// Define game rooms
gameServer.define('race_room', RaceRoom);
gameServer.define('lobby_room', LobbyRoom);
gameServer.define('race_signaling_room', RaceSignalingRoom);

// Register colyseus monitor AFTER registering your room handlers
app.use("/colyseus", monitor());

// Basic check route
app.get("/hello", (req, res) => {
    res.json({ message: "Colyseus server is running!" });
});

// Example route
app.get('/', (req, res) => {
  res.send('RaceMe Server is running!');
});

gameServer.listen(port);
console.log(`Listening on ws://localhost:${ port }`) 