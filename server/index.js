const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('colyseus');
const { monitor } = require('@colyseus/monitor');
const osmRoutes = require('./routes/osmRoutes');

// Import your Room handlers here (we'll create this later)
// const { RaceRoom } = require('./colyseus/RaceRoom');

const port = process.env.PORT || 2567;
const app = express();

app.use(cors());
// Increase payload limit for JSON requests (like our pathfinding data)
app.use(express.json({ limit: '10mb' }));
// Also increase limit for URL-encoded requests (used by Overpass query proxy)
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Mount API routes
app.use('/api/osm', osmRoutes);

const server = http.createServer(app);
const gameServer = new Server({
  server,
});

// Define your game rooms
// gameServer.define('race_room', RaceRoom);

// Add Colyseus monitor
app.use('/colyseus', monitor());

gameServer.listen(port);
console.log(`[GameServer] Listening on http://localhost:${port}`);

// Example route
app.get('/', (req, res) => {
  res.send('RaceMe Server is running!');
}); 