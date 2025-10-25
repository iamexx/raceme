import { Schema, ArraySchema, type } from "@colyseus/schema";

export class TrackPoint extends Schema {
    @type("number") x: number = 0;
    @type("number") y: number = 0;
    @type("number") z: number = 0;
}

export class TrackData extends Schema {
    @type("string") trackId: string = "";
    @type("string") trackName: string = "";
    @type("string") trackType: string = "circuit";
    @type("number") trackLength: number = 0;
    @type("string") location: string = "";
    @type("string") locationLabel: string = "";
    @type({ array: TrackPoint }) trackPoints = new ArraySchema<TrackPoint>();
    @type("number") originLat: number = 0;
    @type("number") originLon: number = 0;
    @type("boolean") isDay: boolean = true;
}
