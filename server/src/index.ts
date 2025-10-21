import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server } from 'colyseus';
import { monitor } from '@colyseus/monitor';

// Import Room handlers
import { RaceRoom } from "./rooms/RaceRoom";

const port = Number(process.env.PORT || 2567);
const app = express();

app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const gameServer = new Server({
  server,
});

// Define "RaceRoom" room
gameServer.define('race_room', RaceRoom);

// Register colyseus monitor AFTER registering your room handlers
app.use("/colyseus", monitor());

// Basic check route
app.get("/hello", (req, res) => {
    res.json({ message: "Colyseus server is running!" });
});

gameServer.listen(port);
console.log(`Listening on ws://localhost:${ port }`) 