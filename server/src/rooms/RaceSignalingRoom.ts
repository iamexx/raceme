import { Room, Client } from "colyseus";
import { LobbyState } from "./schema/LobbyState";

export class RaceSignalingRoom extends Room<LobbyState> {
    private peerConnections = new Map<string, Set<string>>(); // playerId -> Set of connected peer IDs

    onCreate(options: any) {
        console.log("RaceSignalingRoom created!", options);
        this.setState(new LobbyState());

        // Set up WebRTC signaling handlers
        this.setupSignalingHandlers();
    }

    onJoin(client: Client, options: any) {
        console.log(client.sessionId, "joined race signaling room!");
        
        // Initialize peer connections for this player
        this.peerConnections.set(client.sessionId, new Set());
        
        // Notify other players about new peer
        this.broadcast("peerJoined", {
            playerId: client.sessionId,
            playerName: options.playerName || `Player_${client.sessionId.substring(0, 4)}`
        }, { except: client });
    }

    onLeave(client: Client, consented: boolean) {
        console.log(client.sessionId, "left race signaling room!");
        
        // Notify other players about peer leaving
        this.broadcast("peerLeft", {
            playerId: client.sessionId
        });
        
        // Clean up peer connections
        this.peerConnections.delete(client.sessionId);
        
        // Remove this player from all other peer connection sets
        this.peerConnections.forEach((peers, playerId) => {
            peers.delete(client.sessionId);
        });
    }

    onDispose() {
        console.log("RaceSignalingRoom disposed");
        this.peerConnections.clear();
    }

    private setupSignalingHandlers() {
        // WebRTC Offer
        this.onMessage("webrtcOffer", (client, data) => {
            const { targetPlayerId, offer } = data;
            console.log(`WebRTC offer from ${client.sessionId} to ${targetPlayerId}`);
            
            // Forward offer to target player
            this.sendToPlayer(targetPlayerId, "webrtcOffer", {
                fromPlayerId: client.sessionId,
                offer
            });
        });

        // WebRTC Answer
        this.onMessage("webrtcAnswer", (client, data) => {
            const { targetPlayerId, answer } = data;
            console.log(`WebRTC answer from ${client.sessionId} to ${targetPlayerId}`);
            
            // Forward answer to target player
            this.sendToPlayer(targetPlayerId, "webrtcAnswer", {
                fromPlayerId: client.sessionId,
                answer
            });
        });

        // ICE Candidate
        this.onMessage("iceCandidate", (client, data) => {
            const { targetPlayerId, candidate } = data;
            console.log(`ICE candidate from ${client.sessionId} to ${targetPlayerId}`);
            
            // Forward ICE candidate to target player
            this.sendToPlayer(targetPlayerId, "iceCandidate", {
                fromPlayerId: client.sessionId,
                candidate
            });
        });

        // Vehicle state updates (for fallback, though P2P is preferred)
        this.onMessage("updatePosition", (client, data) => {
            // Broadcast to all other players
            this.broadcast("playerPositionUpdate", {
                playerId: client.sessionId,
                position: data.position,
                rotation: data.rotation,
                velocity: data.velocity,
                timestamp: Date.now()
            }, { except: client });
        });

        // Connection established
        this.onMessage("connectionEstablished", (client, data) => {
            const { peerId } = data;
            console.log(`P2P connection established between ${client.sessionId} and ${peerId}`);
            
            // Track the connection
            if (this.peerConnections.has(client.sessionId)) {
                this.peerConnections.get(client.sessionId)!.add(peerId);
            }
            if (this.peerConnections.has(peerId)) {
                this.peerConnections.get(peerId)!.add(client.sessionId);
            }
        });

        // Connection failed
        this.onMessage("connectionFailed", (client, data) => {
            const { peerId, error } = data;
            console.log(`P2P connection failed between ${client.sessionId} and ${peerId}:`, error);
            
            // Notify the other player about the failure
            this.sendToPlayer(peerId, "connectionFailed", {
                peerId: client.sessionId,
                error
            });
        });
    }

    private sendToPlayer(playerId: string, messageType: string, data: any) {
        const client = this.clients.find(c => c.sessionId === playerId);
        if (client) {
            client.send(messageType, data);
        } else {
            console.warn(`Player ${playerId} not found in room`);
        }
    }

    private getConnectedPeers(playerId: string): string[] {
        const peers = this.peerConnections.get(playerId);
        return peers ? Array.from(peers) : [];
    }

    private isPeerConnected(playerId: string, peerId: string): boolean {
        const peers = this.peerConnections.get(playerId);
        return peers ? peers.has(peerId) : false;
    }
}
