/**
 * GameLoop
 * Main update loop orchestrator with separated physics and rendering
 * Following Sketchbook patterns for decoupled systems
 */

import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { DEBUG_CONFIG } from './GameConfig.js';

export class GameLoop {
  constructor() {
    this.isRunning = false;
    this.lastTime = 0;
    this.accumulator = 0;
    this.frameId = null;
    
    // Systems
    this.physicsWorld = null;
    this.renderCallback = null;
    this.updateCallbacks = [];
    
    // Performance tracking
    this.frameCount = 0;
    this.fps = 0;
    this.lastFpsTime = 0;
    
    console.log('[GameLoop] Initialized');
  }

  /**
   * Initialize the game loop
   * @param {PhysicsWorld} physicsWorld - Physics world instance
   * @param {Function} renderCallback - Render callback function
   */
  initialize(physicsWorld, renderCallback) {
    this.physicsWorld = physicsWorld;
    this.renderCallback = renderCallback;
    console.log('[GameLoop] Initialized with physics world and render callback');
  }

  /**
   * Start the game loop
   */
  start() {
    if (this.isRunning) {
      console.warn('[GameLoop] Already running');
      return;
    }

    this.isRunning = true;
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.update.bind(this));
    
    console.log('[GameLoop] Started');
  }

  /**
   * Stop the game loop
   */
  stop() {
    this.isRunning = false;
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      this.frameId = null;
    }
    
    console.log('[GameLoop] Stopped');
  }

  /**
   * Main update loop
   * @param {number} currentTime - Current timestamp
   */
  update(currentTime) {
    if (!this.isRunning) return;

    // Calculate delta time
    const deltaTime = (currentTime - this.lastTime) / 1000; // Convert to seconds
    this.lastTime = currentTime;

    // Update physics with fixed timestep
    if (this.physicsWorld) {
      this.physicsWorld.update(deltaTime);
    }

    // Run custom update callbacks
    this.updateCallbacks.forEach(callback => {
      try {
        callback(deltaTime);
      } catch (error) {
        console.error('[GameLoop] Update callback error:', error);
      }
    });

    // Render frame
    if (this.renderCallback) {
      try {
        this.renderCallback();
      } catch (error) {
        console.error('[GameLoop] Render callback error:', error);
      }
    }

    // Update FPS counter
    this.updateFPS(currentTime);

    // Continue loop
    this.frameId = requestAnimationFrame(this.update.bind(this));
  }

  /**
   * Add an update callback
   * @param {Function} callback - Update callback function
   */
  addUpdateCallback(callback) {
    this.updateCallbacks.push(callback);
  }

  /**
   * Remove an update callback
   * @param {Function} callback - Update callback function to remove
   */
  removeUpdateCallback(callback) {
    const index = this.updateCallbacks.indexOf(callback);
    if (index > -1) {
      this.updateCallbacks.splice(index, 1);
    }
  }

  /**
   * Update FPS counter
   * @param {number} currentTime - Current timestamp
   */
  updateFPS(currentTime) {
    this.frameCount++;
    
    if (currentTime - this.lastFpsTime >= 1000) { // Update every second
      this.fps = this.frameCount;
      this.frameCount = 0;
      this.lastFpsTime = currentTime;
      
      if (DEBUG_CONFIG.LOG_PHYSICS_STEPS) {
        console.log(`[GameLoop] FPS: ${this.fps}`);
      }
    }
  }

  /**
   * Get current FPS
   * @returns {number} Current FPS
   */
  getFPS() {
    return this.fps;
  }

  /**
   * Get physics world
   * @returns {PhysicsWorld} Physics world instance
   */
  getPhysicsWorld() {
    return this.physicsWorld;
  }

  /**
   * Set render callback
   * @param {Function} callback - New render callback
   */
  setRenderCallback(callback) {
    this.renderCallback = callback;
  }

  /**
   * Check if game loop is running
   * @returns {boolean} Whether the game loop is running
   */
  isGameRunning() {
    return this.isRunning;
  }

  /**
   * Clean up game loop
   */
  dispose() {
    this.stop();
    this.updateCallbacks = [];
    this.renderCallback = null;
    this.physicsWorld = null;
    console.log('[GameLoop] Disposed');
  }
}
