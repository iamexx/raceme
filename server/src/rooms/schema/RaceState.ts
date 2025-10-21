import { Schema, MapSchema, type } from "@colyseus/schema";

export class PlayerState extends Schema {
    @type("string") name: string = "Player"; // Default name
    @type("boolean") isReady: boolean = false;
    
    // Position
    @type("number") x: number = 0;
    @type("number") y: number = 0;
    @type("number") z: number = 0;

    // Rotation (Quaternion)
    @type("number") qx: number = 0;
    @type("number") qy: number = 0;
    @type("number") qz: number = 0;
    @type("number") qw: number = 1; // Default quaternion (no rotation)
    
    // Add other state like current lap, checkpoint, etc. later
}

export class RaceState extends Schema {
    @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
    
    // Information about the current race
    @type("string") trackId: string = "standard_oval"; // Default track or ID
    @type("string") raceStatus: string = "lobby"; // lobby, countdown, racing, finished

    // Countdown timer value
    @type("number") countdown: number = -1; // -1 = not active, 0-3 during countdown

    // Add game settings like number of laps later
} 