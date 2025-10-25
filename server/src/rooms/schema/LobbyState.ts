import { Schema, MapSchema, type } from "@colyseus/schema";

export class PlayerInfo extends Schema {
    @type("string") name: string = "Player";
    @type("boolean") isReady: boolean = false;
    @type("string") playerId: string = "";
    @type("number") joinTime: number = Date.now();
}

export class TrackInfo extends Schema {
    @type("string") trackId: string = "";
    @type("string") trackName: string = "";
    @type("string") trackType: string = "circuit"; // circuit or a-to-b
    @type("number") trackLength: number = 0;
    @type("string") location: string = "";
}

export class LobbyState extends Schema {
    @type({ map: PlayerInfo }) players = new MapSchema<PlayerInfo>();
    @type(TrackInfo) trackInfo = new TrackInfo();
    @type("string") roomName: string = "Race Lobby";
    @type("number") maxPlayers: number = 8;
    @type("boolean") isRaceStarted: boolean = false;
    @type("number") countdown: number = -1; // -1 = not active, 0-3 during countdown
}
