import { Room, Client } from "colyseus";
import { RaceState, PlayerState } from "./schema/RaceState";

export class RaceRoom extends Room<RaceState> {

    // Storing the interval ID to clear it later
    private countdownInterval: any = null; 

    onCreate (options: any) {
        console.log("RaceRoom created!", options);
        this.setState(new RaceState());

        // Set initial track based on options if provided
        if (options && options.trackId) {
            this.state.trackId = options.trackId;
        }

        // Example message handler for player updates
        this.onMessage("updatePosition", (client, data) => {
            const player = this.state.players.get(client.sessionId);
            if (player && this.state.raceStatus === 'racing') { // Only update during race
                player.x = data.x;
                player.y = data.y;
                player.z = data.z;
                player.qx = data.qx;
                player.qy = data.qy;
                player.qz = data.qz;
                player.qw = data.qw;
            }
        });

        // Example handler for ready status
        this.onMessage("setReady", (client, value: boolean) => {
            const player = this.state.players.get(client.sessionId);
            // Only allow ready changes in lobby
            if (player && this.state.raceStatus === 'lobby') { 
                player.isReady = value;
                console.log(`${player.name} (${client.sessionId}) ready status: ${value}`);
                this.checkStartCountdown(); // Check if we can start countdown
            }
        });

        // TODO: Add handlers for other actions (e.g., chat, item use)
    }

    onJoin (client: Client, options: any) {
        console.log(client.sessionId, "joined!");
        const player = new PlayerState();
        // Assign name from options if provided, otherwise generate default
        player.name = options?.playerName || `Player_${client.sessionId.substring(0, 4)}`; 
        player.x = 0; // TODO: Set initial spawn position later based on track
        player.y = 1; 
        player.z = 0;
        
        this.state.players.set(client.sessionId, player);
        console.log(`Player ${player.name} joined. Current players: ${this.state.players.size}`);
    }

    onLeave (client: Client, consented: boolean) {
        console.log(client.sessionId, "left!");
        const player = this.state.players.get(client.sessionId);
        if (player) {
            const playerName = player.name;
            this.state.players.delete(client.sessionId);
            console.log(`Player ${playerName} left. Remaining players: ${this.state.players.size}`);
            
            // If player leaves during countdown or race, reset to lobby
            if (this.state.raceStatus === 'countdown' || this.state.raceStatus === 'racing') {
                 console.log("Player left during active phase, resetting to lobby.");
                 this.resetRaceState(); 
            }
        }
    }

    onDispose() {
        console.log("room", this.roomId, "disposing...");
        // Ensure any timers are cleared when the room is destroyed
        if (this.countdownInterval) {
            this.countdownInterval.clear();
        }
    }

    // Helper function to check if all players are ready and start countdown
    checkStartCountdown() {
        // Require at least 2 players to start?
        if (this.state.players.size < 1) { // Let's allow 1 player for testing
             console.log("Not enough players to start countdown.");
             return; 
        }
        
        let allReady = true;
        this.state.players.forEach((player) => {
            if (!player.isReady) {
                allReady = false;
            }
        });

        if (allReady && this.state.raceStatus === 'lobby') { // Ensure we are still in lobby
            console.log("All players ready! Starting countdown...");
            this.state.raceStatus = 'countdown';
            this.state.countdown = 3; // Start 3-second countdown
            
            // Clear any previous interval just in case
            if (this.countdownInterval) this.countdownInterval.clear();

            // Server-side countdown timer
            this.countdownInterval = this.clock.setInterval(() => {
                if (this.state.raceStatus !== 'countdown') { // Stop if state changed
                    if (this.countdownInterval) this.countdownInterval.clear();
                    return;
                }
                this.state.countdown--;
                console.log(`Countdown: ${this.state.countdown}`);
                if (this.state.countdown <= 0) { // Check <= 0
                    if (this.countdownInterval) this.countdownInterval.clear();
                    this.startRace();
                }
            }, 1000); // Decrement every second
        }
    }

    // Function to transition to racing state
    startRace() {
        if (this.state.raceStatus !== 'countdown') return; // Only start from countdown

        console.log("Race starting!");
        this.state.raceStatus = 'racing';
        this.state.countdown = -1; // Indicate countdown finished
        // TODO: Potentially reset player positions to start line here?
    }

    // Helper function to reset race state (e.g., on player leave)
    resetRaceState() {
        console.log("Resetting race state to lobby.");
        
        // Clear countdown interval if it exists
        if (this.countdownInterval) {
            this.countdownInterval.clear();
            this.countdownInterval = null;
        }

        this.state.raceStatus = 'lobby';
        this.state.countdown = -1;
        this.state.players.forEach(player => {
            player.isReady = false; // Unready everyone
            // TODO: Reset player positions/state if needed
        });
    }
} 