/**
 * GameStateManager
 * Central state controller for the racing game
 * Handles both single-player and multiplayer modes
 */

import { MULTIPLAYER_ENABLED, GAME_STATES } from './GameConfig.js';

export class GameStateManager {
  constructor() {
    this.currentState = GAME_STATES.LOBBY;
    this.multiplayerEnabled = MULTIPLAYER_ENABLED;
    this.players = new Map(); // playerId -> player data
    this.localPlayerId = null;
    this.raceData = null;
    
    // Event listeners
    this.stateChangeListeners = [];
    this.playerUpdateListeners = [];
    
    console.log('[GameStateManager] Initialized with multiplayer:', this.multiplayerEnabled);
  }

  /**
   * Get current game state
   * @returns {string} Current game state
   */
  getCurrentState() {
    return this.currentState;
  }

  /**
   * Set game state
   * @param {string} newState - New game state
   */
  setState(newState) {
    if (this.currentState !== newState) {
      const oldState = this.currentState;
      this.currentState = newState;
      
      console.log(`[GameStateManager] State changed: ${oldState} -> ${newState}`);
      
      // Notify listeners
      this.stateChangeListeners.forEach(listener => {
        try {
          listener(newState, oldState);
        } catch (error) {
          console.error('[GameStateManager] State change listener error:', error);
        }
      });
    }
  }

  /**
   * Check if multiplayer is enabled
   * @returns {boolean} Whether multiplayer is enabled
   */
  isMultiplayerEnabled() {
    return this.multiplayerEnabled;
  }

  /**
   * Enable/disable multiplayer mode
   * @param {boolean} enabled - Whether to enable multiplayer
   */
  setMultiplayerEnabled(enabled) {
    this.multiplayerEnabled = enabled;
    console.log('[GameStateManager] Multiplayer mode:', enabled ? 'enabled' : 'disabled');
  }

  /**
   * Add a player
   * @param {string} playerId - Player ID
   * @param {Object} playerData - Player data
   */
  addPlayer(playerId, playerData) {
    this.players.set(playerId, {
      id: playerId,
      name: playerData.name || `Player_${playerId.substring(0, 4)}`,
      isReady: false,
      position: [0, 1, 0],
      rotation: [0, 0, 0, 1],
      ...playerData
    });
    
    console.log(`[GameStateManager] Added player: ${playerId}`);
    this.notifyPlayerUpdate();
  }

  /**
   * Remove a player
   * @param {string} playerId - Player ID to remove
   */
  removePlayer(playerId) {
    if (this.players.has(playerId)) {
      this.players.delete(playerId);
      console.log(`[GameStateManager] Removed player: ${playerId}`);
      this.notifyPlayerUpdate();
    }
  }

  /**
   * Update player data
   * @param {string} playerId - Player ID
   * @param {Object} updates - Player data updates
   */
  updatePlayer(playerId, updates) {
    if (this.players.has(playerId)) {
      const player = this.players.get(playerId);
      Object.assign(player, updates);
      this.notifyPlayerUpdate();
    }
  }

  /**
   * Get player data
   * @param {string} playerId - Player ID
   * @returns {Object|null} Player data or null if not found
   */
  getPlayer(playerId) {
    return this.players.get(playerId) || null;
  }

  /**
   * Get all players
   * @returns {Map} All players
   */
  getAllPlayers() {
    return this.players;
  }

  /**
   * Get local player ID
   * @returns {string|null} Local player ID
   */
  getLocalPlayerId() {
    return this.localPlayerId;
  }

  /**
   * Set local player ID
   * @param {string} playerId - Local player ID
   */
  setLocalPlayerId(playerId) {
    this.localPlayerId = playerId;
    console.log(`[GameStateManager] Local player ID set: ${playerId}`);
  }

  /**
   * Set race data
   * @param {Object} raceData - Race configuration data
   */
  setRaceData(raceData) {
    this.raceData = raceData;
    console.log('[GameStateManager] Race data set:', raceData);
  }

  /**
   * Get race data
   * @returns {Object|null} Race data
   */
  getRaceData() {
    return this.raceData;
  }

  /**
   * Check if all players are ready
   * @returns {boolean} Whether all players are ready
   */
  areAllPlayersReady() {
    if (this.players.size === 0) return false;
    
    for (const player of this.players.values()) {
      if (!player.isReady) return false;
    }
    
    return true;
  }

  /**
   * Get ready player count
   * @returns {number} Number of ready players
   */
  getReadyPlayerCount() {
    let count = 0;
    for (const player of this.players.values()) {
      if (player.isReady) count++;
    }
    return count;
  }

  /**
   * Add state change listener
   * @param {Function} listener - State change listener
   */
  addStateChangeListener(listener) {
    this.stateChangeListeners.push(listener);
  }

  /**
   * Remove state change listener
   * @param {Function} listener - State change listener to remove
   */
  removeStateChangeListener(listener) {
    const index = this.stateChangeListeners.indexOf(listener);
    if (index > -1) {
      this.stateChangeListeners.splice(index, 1);
    }
  }

  /**
   * Add player update listener
   * @param {Function} listener - Player update listener
   */
  addPlayerUpdateListener(listener) {
    this.playerUpdateListeners.push(listener);
  }

  /**
   * Remove player update listener
   * @param {Function} listener - Player update listener to remove
   */
  removePlayerUpdateListener(listener) {
    const index = this.playerUpdateListeners.indexOf(listener);
    if (index > -1) {
      this.playerUpdateListeners.splice(index, 1);
    }
  }

  /**
   * Notify player update listeners
   */
  notifyPlayerUpdate() {
    this.playerUpdateListeners.forEach(listener => {
      try {
        listener(this.players);
      } catch (error) {
        console.error('[GameStateManager] Player update listener error:', error);
      }
    });
  }

  /**
   * Reset game state
   */
  reset() {
    this.currentState = GAME_STATES.LOBBY;
    this.players.clear();
    this.localPlayerId = null;
    this.raceData = null;
    console.log('[GameStateManager] Reset to initial state');
  }

  /**
   * Clean up
   */
  dispose() {
    this.stateChangeListeners = [];
    this.playerUpdateListeners = [];
    this.players.clear();
    console.log('[GameStateManager] Disposed');
  }
}
