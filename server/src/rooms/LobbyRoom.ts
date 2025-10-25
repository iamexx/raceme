import { Room, Client } from "colyseus";
import { LobbyState, PlayerInfo } from "./schema/LobbyState";

export class LobbyRoom extends Room<LobbyState> {
    private countdownInterval: any = null;

    onCreate(options: any) {
        console.log("LobbyRoom created!", options);
        this.setState(new LobbyState());

        // Set room properties
        this.maxClients = options.maxPlayers || 8;
        this.state.maxPlayers = this.maxClients;
        this.state.roomName = options.roomName || "Race Lobby";

        // Set up message handlers
        this.setupMessageHandlers();
    }

    onJoin(client: Client, options: any) {
        console.log(client.sessionId, "joined lobby!");
        
        const playerInfo = new PlayerInfo();
        playerInfo.name = options.playerName || `Player_${client.sessionId.substring(0, 4)}`;
        playerInfo.playerId = client.sessionId;
        playerInfo.joinTime = Date.now();
        
        this.state.players.set(client.sessionId, playerInfo);
        
        console.log(`Player ${playerInfo.name} joined. Total players: ${this.state.players.size}`);
        
        // Notify other players
        this.broadcast("playerJoined", {
            playerId: client.sessionId,
            playerData: {
                name: playerInfo.name,
                isReady: false
            }
        }, { except: client });
    }

    onLeave(client: Client, consented: boolean) {
        console.log(client.sessionId, "left lobby!");
        
        if (this.state.players.has(client.sessionId)) {
            this.state.players.delete(client.sessionId);
        }
        
        // Notify other players
        this.broadcast("playerLeft", {
            playerId: client.sessionId
        });
        
        // Stop countdown if not enough players
        if (this.state.countdown > -1 && this.state.players.size < 2) {
            this.stopCountdown();
        }
    }

    onDispose() {
        console.log("LobbyRoom disposed");
        this.stopCountdown();
    }

    private setupMessageHandlers() {
        // Player ready status
        this.onMessage("setReady", (client, value: boolean) => {
            const player = this.state.players.get(client.sessionId);
            if (player && !this.state.isRaceStarted) {
                player.isReady = value;
                console.log(`${player.name} ready status: ${value}`);
                
                // Check if all players are ready
                this.checkStartCountdown();
            }
        });

        // Track selection
        this.onMessage("selectTrack", (client, trackData) => {
            if (this.state.players.get(client.sessionId)) {
                this.state.trackInfo.trackId = trackData.trackId;
                this.state.trackInfo.trackName = trackData.trackName;
                this.state.trackInfo.trackType = trackData.trackType;
                this.state.trackInfo.trackLength = trackData.trackLength;
                this.state.trackInfo.location = trackData.location;
                
                console.log(`Track selected: ${trackData.trackName}`);
                
                // Broadcast track selection to all players
                this.broadcast("trackSelected", trackData);
            }
        });

        // Start race request
        this.onMessage("startRace", (client) => {
            const player = this.state.players.get(client.sessionId);
            if (player && this.areAllPlayersReady() && !this.state.isRaceStarted) {
                this.startCountdown();
            }
        });
    }

    private checkStartCountdown() {
        if (this.areAllPlayersReady() && this.state.players.size >= 2 && !this.state.isRaceStarted) {
            console.log("All players ready, starting countdown in 3 seconds...");
            setTimeout(() => {
                if (this.areAllPlayersReady() && this.state.players.size >= 2) {
                    this.startCountdown();
                }
            }, 3000);
        }
    }

    private areAllPlayersReady(): boolean {
        if (this.state.players.size < 2) return false;
        
        for (const player of this.state.players.values()) {
            if (!player.isReady) return false;
        }
        
        return true;
    }

    private startCountdown() {
        if (this.state.countdown > -1) return; // Already counting down
        
        this.state.countdown = 3;
        this.state.isRaceStarted = true;
        
        console.log("Starting race countdown...");
        
        this.countdownInterval = setInterval(() => {
            this.state.countdown--;
            
            if (this.state.countdown <= 0) {
                this.stopCountdown();
                this.broadcast("raceStarted", {
                    trackInfo: {
                        trackId: this.state.trackInfo.trackId,
                        trackName: this.state.trackInfo.trackName,
                        trackType: this.state.trackInfo.trackType,
                        trackLength: this.state.trackInfo.trackLength,
                        location: this.state.trackInfo.location
                    }
                });
            }
        }, 1000);
    }

    private stopCountdown() {
        if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
            this.countdownInterval = null;
        }
        this.state.countdown = -1;
    }
}
