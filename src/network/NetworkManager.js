/**
 * NetworkManager
 * Handles mode switching between single-player and multiplayer
 * Manages WebRTC connections and Colyseus signaling
 */

import { MULTIPLAYER_ENABLED, NETWORK_CONFIG } from '../game/GameConfig.js';
import { PeerConnection } from './PeerConnection.js';
import { ColyseusClient } from './ColyseusClient.js';
import { StateSync } from './StateSync.js';

export class NetworkManager {
  constructor(gameStateManager) {
    this.gameStateManager = gameStateManager;
    this.multiplayerEnabled = MULTIPLAYER_ENABLED;
    this.config = NETWORK_CONFIG;
    
    // Network components
    this.colyseusClient = null;
    this.peerConnections = new Map(); // playerId -> PeerConnection
    this.stateSync = null;
    
    // Connection state
    this.isConnected = false;
    this.localPlayerId = null;
    this.roomId = null;
    
    // Event listeners
    this.connectionListeners = [];
    this.playerJoinListeners = [];
    this.playerLeaveListeners = [];
    this.stateUpdateListeners = [];
    
    console.log('[NetworkManager] Initialized with multiplayer:', this.multiplayerEnabled);
  }

  /**
   * Initialize network manager
   * @param {string} serverUrl - Colyseus server URL
   */
  async initialize(serverUrl = 'ws://localhost:2567') {
    if (!this.multiplayerEnabled) {
      console.log('[NetworkManager] Multiplayer disabled, running in single-player mode');
      return;
    }

    try {
      // Initialize Colyseus client
      this.colyseusClient = new ColyseusClient(serverUrl);
      await this.colyseusClient.connect();
      
      // Initialize state sync
      this.stateSync = new StateSync();
      
      // Set up event listeners
      this.setupEventListeners();
      
      this.isConnected = true;
      console.log('[NetworkManager] Connected to server');
      
    } catch (error) {
      console.error('[NetworkManager] Failed to initialize:', error);
      throw error;
    }
  }

  /**
   * Set up event listeners
   */
  setupEventListeners() {
    if (this.colyseusClient) {
      this.colyseusClient.on('playerJoined', (playerId, playerData) => {
        this.handlePlayerJoined(playerId, playerData);
      });
      
      this.colyseusClient.on('playerLeft', (playerId) => {
        this.handlePlayerLeft(playerId);
      });
      
      this.colyseusClient.on('roomJoined', (roomId) => {
        this.roomId = roomId;
        console.log('[NetworkManager] Joined room:', roomId);
      });
    }
  }

  /**
   * Create or join a race room
   * @param {string} roomId - Room ID to join (optional)
   * @param {Object} options - Room options
   */
  async createOrJoinRoom(roomId = null, options = {}) {
    if (!this.multiplayerEnabled || !this.colyseusClient) {
      console.log('[NetworkManager] Multiplayer not available');
      return null;
    }

    try {
      const room = await this.colyseusClient.createOrJoinRoom('race_room', roomId, options);
      this.roomId = room.id;
      this.localPlayerId = room.sessionId;
      
      console.log('[NetworkManager] Created/joined room:', this.roomId);
      return room;
      
    } catch (error) {
      console.error('[NetworkManager] Failed to create/join room:', error);
      throw error;
    }
  }

  /**
   * Leave current room
   */
  async leaveRoom() {
    if (this.colyseusClient && this.roomId) {
      await this.colyseusClient.leaveRoom();
      this.roomId = null;
      console.log('[NetworkManager] Left room');
    }
  }

  /**
   * Handle player joined event
   * @param {string} playerId - Player ID
   * @param {Object} playerData - Player data
   */
  handlePlayerJoined(playerId, playerData) {
    console.log('[NetworkManager] Player joined:', playerId);
    
    // Add to game state
    this.gameStateManager.addPlayer(playerId, playerData);
    
    // Notify listeners
    this.playerJoinListeners.forEach(listener => {
      try {
        listener(playerId, playerData);
      } catch (error) {
        console.error('[NetworkManager] Player join listener error:', error);
      }
    });
  }

  /**
   * Handle player left event
   * @param {string} playerId - Player ID
   */
  handlePlayerLeft(playerId) {
    console.log('[NetworkManager] Player left:', playerId);
    
    // Remove from game state
    this.gameStateManager.removePlayer(playerId);
    
    // Close peer connection
    if (this.peerConnections.has(playerId)) {
      this.peerConnections.get(playerId).close();
      this.peerConnections.delete(playerId);
    }
    
    // Notify listeners
    this.playerLeaveListeners.forEach(listener => {
      try {
        listener(playerId);
      } catch (error) {
        console.error('[NetworkManager] Player leave listener error:', error);
      }
    });
  }

  /**
   * Send vehicle state to peers
   * @param {Object} vehicleState - Vehicle state to send
   */
  sendVehicleState(vehicleState) {
    if (!this.multiplayerEnabled) return;

    const stateData = {
      playerId: this.localPlayerId,
      timestamp: Date.now(),
      ...vehicleState
    };

    // Send to all connected peers
    this.peerConnections.forEach((connection, playerId) => {
      if (connection.isConnected()) {
        connection.sendData(stateData);
      }
    });
  }

  /**
   * Handle received vehicle state
   * @param {Object} stateData - Received state data
   */
  handleVehicleState(stateData) {
    if (this.stateSync) {
      this.stateSync.addState(stateData);
    }
    
    // Notify listeners
    this.stateUpdateListeners.forEach(listener => {
      try {
        listener(stateData);
      } catch (error) {
        console.error('[NetworkManager] State update listener error:', error);
      }
    });
  }

  /**
   * Get interpolated state for a player
   * @param {string} playerId - Player ID
   * @returns {Object|null} Interpolated state or null
   */
  getInterpolatedState(playerId) {
    if (this.stateSync) {
      return this.stateSync.getInterpolatedState(playerId);
    }
    return null;
  }

  /**
   * Check if multiplayer is enabled
   * @returns {boolean} Whether multiplayer is enabled
   */
  isMultiplayerEnabled() {
    return this.multiplayerEnabled;
  }

  /**
   * Check if connected to network
   * @returns {boolean} Whether connected
   */
  isConnectedToNetwork() {
    return this.isConnected;
  }

  /**
   * Get local player ID
   * @returns {string|null} Local player ID
   */
  getLocalPlayerId() {
    return this.localPlayerId;
  }

  /**
   * Get current room ID
   * @returns {string|null} Room ID
   */
  getRoomId() {
    return this.roomId;
  }

  /**
   * Add connection listener
   * @param {Function} listener - Connection listener
   */
  addConnectionListener(listener) {
    this.connectionListeners.push(listener);
  }

  /**
   * Add player join listener
   * @param {Function} listener - Player join listener
   */
  addPlayerJoinListener(listener) {
    this.playerJoinListeners.push(listener);
  }

  /**
   * Add player leave listener
   * @param {Function} listener - Player leave listener
   */
  addPlayerLeaveListener(listener) {
    this.playerLeaveListeners.push(listener);
  }

  /**
   * Add state update listener
   * @param {Function} listener - State update listener
   */
  addStateUpdateListener(listener) {
    this.stateUpdateListeners.push(listener);
  }

  /**
   * Clean up network manager
   */
  async dispose() {
    // Close all peer connections
    this.peerConnections.forEach(connection => {
      connection.close();
    });
    this.peerConnections.clear();
    
    // Disconnect from Colyseus
    if (this.colyseusClient) {
      await this.colyseusClient.disconnect();
      this.colyseusClient = null;
    }
    
    // Clean up state sync
    if (this.stateSync) {
      this.stateSync.dispose();
      this.stateSync = null;
    }
    
    // Clear listeners
    this.connectionListeners = [];
    this.playerJoinListeners = [];
    this.playerLeaveListeners = [];
    this.stateUpdateListeners = [];
    
    this.isConnected = false;
    this.localPlayerId = null;
    this.roomId = null;
    
    console.log('[NetworkManager] Disposed');
  }
}
