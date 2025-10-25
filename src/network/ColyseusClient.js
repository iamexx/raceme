/**
 * ColyseusClient
 * Client for Colyseus signaling server
 * Handles room management and WebRTC signaling
 */

import { Client } from 'colyseus.js';

export class ColyseusClient {
  constructor(serverUrl) {
    this.serverUrl = serverUrl;
    this.client = null;
    this.room = null;
    this.isConnected = false;
    
    // Event listeners
    this.roomListeners = [];
    this.playerListeners = [];
    this.signalingListeners = [];
    
    console.log('[ColyseusClient] Initialized for server:', serverUrl);
  }

  /**
   * Connect to Colyseus server
   */
  async connect() {
    try {
      this.client = new Client(this.serverUrl);
      this.isConnected = true;
      console.log('[ColyseusClient] Connected to server');
    } catch (error) {
      console.error('[ColyseusClient] Failed to connect:', error);
      throw error;
    }
  }

  /**
   * Create or join a room
   * @param {string} roomName - Room name
   * @param {string} roomId - Room ID (optional)
   * @param {Object} options - Room options
   */
  async createOrJoinRoom(roomName, roomId = null, options = {}) {
    if (!this.client) {
      throw new Error('Client not connected');
    }

    try {
      if (roomId) {
        // Join existing room
        this.room = await this.client.joinById(roomName, roomId, options);
      } else {
        // Create new room
        this.room = await this.client.join(roomName, options);
      }
      
      this.setupRoomListeners();
      console.log('[ColyseusClient] Joined room:', this.room.id);
      
      return this.room;
      
    } catch (error) {
      console.error('[ColyseusClient] Failed to join room:', error);
      throw error;
    }
  }

  /**
   * Set up room event listeners
   */
  setupRoomListeners() {
    if (!this.room) return;

    this.room.onStateChange((state) => {
      this.handleStateChange(state);
    });

    this.room.onMessage('playerJoined', (message) => {
      this.handlePlayerJoined(message);
    });

    this.room.onMessage('playerLeft', (message) => {
      this.handlePlayerLeft(message);
    });

    this.room.onMessage('webrtcOffer', (message) => {
      this.handleWebRTCOffer(message);
    });

    this.room.onMessage('webrtcAnswer', (message) => {
      this.handleWebRTCAnswer(message);
    });

    this.room.onMessage('iceCandidate', (message) => {
      this.handleICECandidate(message);
    });

    this.room.onLeave((code) => {
      console.log('[ColyseusClient] Left room, code:', code);
      this.room = null;
    });
  }

  /**
   * Handle room state change
   * @param {Object} state - Room state
   */
  handleStateChange(state) {
    this.roomListeners.forEach(listener => {
      try {
        listener('stateChange', state);
      } catch (error) {
        console.error('[ColyseusClient] State change listener error:', error);
      }
    });
  }

  /**
   * Handle player joined message
   * @param {Object} message - Player joined message
   */
  handlePlayerJoined(message) {
    this.playerListeners.forEach(listener => {
      try {
        listener('playerJoined', message.playerId, message.playerData);
      } catch (error) {
        console.error('[ColyseusClient] Player joined listener error:', error);
      }
    });
  }

  /**
   * Handle player left message
   * @param {Object} message - Player left message
   */
  handlePlayerLeft(message) {
    this.playerListeners.forEach(listener => {
      try {
        listener('playerLeft', message.playerId);
      } catch (error) {
        console.error('[ColyseusClient] Player left listener error:', error);
      }
    });
  }

  /**
   * Handle WebRTC offer
   * @param {Object} message - WebRTC offer message
   */
  handleWebRTCOffer(message) {
    this.signalingListeners.forEach(listener => {
      try {
        listener('webrtcOffer', message);
      } catch (error) {
        console.error('[ColyseusClient] WebRTC offer listener error:', error);
      }
    });
  }

  /**
   * Handle WebRTC answer
   * @param {Object} message - WebRTC answer message
   */
  handleWebRTCAnswer(message) {
    this.signalingListeners.forEach(listener => {
      try {
        listener('webrtcAnswer', message);
      } catch (error) {
        console.error('[ColyseusClient] WebRTC answer listener error:', error);
      }
    });
  }

  /**
   * Handle ICE candidate
   * @param {Object} message - ICE candidate message
   */
  handleICECandidate(message) {
    this.signalingListeners.forEach(listener => {
      try {
        listener('iceCandidate', message);
      } catch (error) {
        console.error('[ColyseusClient] ICE candidate listener error:', error);
      }
    });
  }

  /**
   * Send WebRTC offer
   * @param {string} targetPlayerId - Target player ID
   * @param {Object} offer - SDP offer
   */
  sendWebRTCOffer(targetPlayerId, offer) {
    if (this.room) {
      this.room.send('webrtcOffer', {
        targetPlayerId,
        offer
      });
    }
  }

  /**
   * Send WebRTC answer
   * @param {string} targetPlayerId - Target player ID
   * @param {Object} answer - SDP answer
   */
  sendWebRTCAnswer(targetPlayerId, answer) {
    if (this.room) {
      this.room.send('webrtcAnswer', {
        targetPlayerId,
        answer
      });
    }
  }

  /**
   * Send ICE candidate
   * @param {string} targetPlayerId - Target player ID
   * @param {Object} candidate - ICE candidate
   */
  sendICECandidate(targetPlayerId, candidate) {
    if (this.room) {
      this.room.send('iceCandidate', {
        targetPlayerId,
        candidate
      });
    }
  }

  /**
   * Send player ready status
   * @param {boolean} ready - Ready status
   */
  sendPlayerReady(ready) {
    if (this.room) {
      this.room.send('setReady', ready);
    }
  }

  /**
   * Send vehicle state update
   * @param {Object} vehicleState - Vehicle state
   */
  sendVehicleState(vehicleState) {
    if (this.room) {
      this.room.send('updatePosition', vehicleState);
    }
  }

  /**
   * Leave current room
   */
  async leaveRoom() {
    if (this.room) {
      await this.room.leave();
      this.room = null;
    }
  }

  /**
   * Disconnect from server
   */
  async disconnect() {
    await this.leaveRoom();
    
    if (this.client) {
      this.client = null;
    }
    
    this.isConnected = false;
    console.log('[ColyseusClient] Disconnected from server');
  }

  /**
   * Check if connected
   * @returns {boolean} Whether connected
   */
  isConnectedToServer() {
    return this.isConnected && this.room !== null;
  }

  /**
   * Get current room
   * @returns {Object|null} Current room
   */
  getCurrentRoom() {
    return this.room;
  }

  /**
   * Add room listener
   * @param {Function} listener - Room listener
   */
  addRoomListener(listener) {
    this.roomListeners.push(listener);
  }

  /**
   * Add player listener
   * @param {Function} listener - Player listener
   */
  addPlayerListener(listener) {
    this.playerListeners.push(listener);
  }

  /**
   * Add signaling listener
   * @param {Function} listener - Signaling listener
   */
  addSignalingListener(listener) {
    this.signalingListeners.push(listener);
  }

  /**
   * Generic event listener
   * @param {string} event - Event name
   * @param {Function} listener - Event listener
   */
  on(event, listener) {
    switch (event) {
      case 'playerJoined':
      case 'playerLeft':
        this.addPlayerListener(listener);
        break;
      case 'webrtcOffer':
      case 'webrtcAnswer':
      case 'iceCandidate':
        this.addSignalingListener(listener);
        break;
      default:
        this.addRoomListener(listener);
    }
  }

  /**
   * Clean up
   */
  dispose() {
    this.roomListeners = [];
    this.playerListeners = [];
    this.signalingListeners = [];
    
    console.log('[ColyseusClient] Disposed');
  }
}
