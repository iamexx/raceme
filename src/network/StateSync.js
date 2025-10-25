/**
 * StateSync
 * Handles vehicle state interpolation for smooth multiplayer
 */

import { NETWORK_CONFIG } from '../game/GameConfig.js';

export class StateSync {
  constructor() {
    this.config = NETWORK_CONFIG;
    this.stateBuffers = new Map(); // playerId -> state buffer
    this.interpolationTime = 0;
    
    console.log('[StateSync] Initialized');
  }

  /**
   * Add state for a player
   * @param {Object} stateData - State data from network
   */
  addState(stateData) {
    const { playerId, timestamp, position, quaternion, velocity, angularVelocity } = stateData;
    
    if (!this.stateBuffers.has(playerId)) {
      this.stateBuffers.set(playerId, []);
    }
    
    const buffer = this.stateBuffers.get(playerId);
    const state = {
      timestamp,
      position: position ? [...position] : [0, 0, 0],
      quaternion: quaternion ? [...quaternion] : [0, 0, 0, 1],
      velocity: velocity ? [...velocity] : [0, 0, 0],
      angularVelocity: angularVelocity ? [...angularVelocity] : [0, 0, 0]
    };
    
    // Add to buffer
    buffer.push(state);
    
    // Keep buffer size manageable
    if (buffer.length > this.config.INTERPOLATION_BUFFER_SIZE) {
      buffer.shift();
    }
    
    // Sort by timestamp
    buffer.sort((a, b) => a.timestamp - b.timestamp);
  }

  /**
   * Get interpolated state for a player
   * @param {string} playerId - Player ID
   * @param {number} currentTime - Current time for interpolation
   * @returns {Object|null} Interpolated state or null
   */
  getInterpolatedState(playerId, currentTime = Date.now()) {
    const buffer = this.stateBuffers.get(playerId);
    if (!buffer || buffer.length === 0) {
      return null;
    }
    
    // If only one state, return it
    if (buffer.length === 1) {
      return this.createStateObject(buffer[0]);
    }
    
    // Find the two states to interpolate between
    const interpolationDelay = 100; // 100ms delay for smooth interpolation
    const targetTime = currentTime - interpolationDelay;
    
    let beforeState = null;
    let afterState = null;
    
    for (let i = 0; i < buffer.length - 1; i++) {
      if (buffer[i].timestamp <= targetTime && buffer[i + 1].timestamp >= targetTime) {
        beforeState = buffer[i];
        afterState = buffer[i + 1];
        break;
      }
    }
    
    // If no interpolation possible, return latest state
    if (!beforeState || !afterState) {
      return this.createStateObject(buffer[buffer.length - 1]);
    }
    
    // Interpolate between states
    const t = (targetTime - beforeState.timestamp) / (afterState.timestamp - beforeState.timestamp);
    const clampedT = Math.max(0, Math.min(1, t));
    
    return this.interpolateStates(beforeState, afterState, clampedT);
  }

  /**
   * Interpolate between two states
   * @param {Object} state1 - First state
   * @param {Object} state2 - Second state
   * @param {number} t - Interpolation factor (0-1)
   * @returns {Object} Interpolated state
   */
  interpolateStates(state1, state2, t) {
    return {
      position: this.lerpVector3(state1.position, state2.position, t),
      quaternion: this.slerpQuaternion(state1.quaternion, state2.quaternion, t),
      velocity: this.lerpVector3(state1.velocity, state2.velocity, t),
      angularVelocity: this.lerpVector3(state1.angularVelocity, state2.angularVelocity, t),
      timestamp: state1.timestamp + (state2.timestamp - state1.timestamp) * t
    };
  }

  /**
   * Linear interpolation for Vector3
   * @param {Array} v1 - First vector [x, y, z]
   * @param {Array} v2 - Second vector [x, y, z]
   * @param {number} t - Interpolation factor
   * @returns {Array} Interpolated vector
   */
  lerpVector3(v1, v2, t) {
    return [
      v1[0] + (v2[0] - v1[0]) * t,
      v1[1] + (v2[1] - v1[1]) * t,
      v1[2] + (v2[2] - v1[2]) * t
    ];
  }

  /**
   * Spherical linear interpolation for quaternions
   * @param {Array} q1 - First quaternion [x, y, z, w]
   * @param {Array} q2 - Second quaternion [x, y, z, w]
   * @param {number} t - Interpolation factor
   * @returns {Array} Interpolated quaternion
   */
  slerpQuaternion(q1, q2, t) {
    // Simple lerp for now - could be improved with proper slerp
    return [
      q1[0] + (q2[0] - q1[0]) * t,
      q1[1] + (q2[1] - q1[1]) * t,
      q1[2] + (q2[2] - q1[2]) * t,
      q1[3] + (q2[3] - q1[3]) * t
    ];
  }

  /**
   * Create state object from raw state data
   * @param {Object} state - Raw state data
   * @returns {Object} Formatted state object
   */
  createStateObject(state) {
    return {
      position: [...state.position],
      quaternion: [...state.quaternion],
      velocity: [...state.velocity],
      angularVelocity: [...state.angularVelocity],
      timestamp: state.timestamp
    };
  }

  /**
   * Get latest state for a player
   * @param {string} playerId - Player ID
   * @returns {Object|null} Latest state or null
   */
  getLatestState(playerId) {
    const buffer = this.stateBuffers.get(playerId);
    if (!buffer || buffer.length === 0) {
      return null;
    }
    
    return this.createStateObject(buffer[buffer.length - 1]);
  }

  /**
   * Remove state buffer for a player
   * @param {string} playerId - Player ID
   */
  removePlayer(playerId) {
    this.stateBuffers.delete(playerId);
    console.log(`[StateSync] Removed state buffer for player ${playerId}`);
  }

  /**
   * Clear all state buffers
   */
  clearAllStates() {
    this.stateBuffers.clear();
    console.log('[StateSync] Cleared all state buffers');
  }

  /**
   * Get buffer size for a player
   * @param {string} playerId - Player ID
   * @returns {number} Buffer size
   */
  getBufferSize(playerId) {
    const buffer = this.stateBuffers.get(playerId);
    return buffer ? buffer.length : 0;
  }

  /**
   * Get all players with state buffers
   * @returns {Array} Array of player IDs
   */
  getPlayersWithStates() {
    return Array.from(this.stateBuffers.keys());
  }

  /**
   * Clean up
   */
  dispose() {
    this.clearAllStates();
    console.log('[StateSync] Disposed');
  }
}
