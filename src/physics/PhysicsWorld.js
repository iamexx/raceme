/**
 * PhysicsWorld
 * Standalone Cannon.js physics world with fixed timestep
 * Following Sketchbook patterns for decoupled physics
 */

import * as CANNON from 'cannon-es';
import { PHYSICS_CONFIG } from '../game/GameConfig.js';

export class PhysicsWorld {
  constructor() {
    this.world = new CANNON.World();
    this.timestep = PHYSICS_CONFIG.TIMESTEP;
    this.maxSubSteps = PHYSICS_CONFIG.MAX_SUBSTEPS;
    this.accumulator = 0;
    this.lastTime = 0;
    this.isRunning = false;
    
    // Setup world properties
    this.world.gravity.set(...PHYSICS_CONFIG.GRAVITY);
    this.world.broadphase = new CANNON.NaiveBroadphase();
    this.world.solver.iterations = 10;
    this.world.solver.tolerance = 0.1;
    
    // Collision groups
    this.collisionGroups = PHYSICS_CONFIG.COLLISION_GROUPS;
    
    // Debug renderer (optional)
    this.debugRenderer = null;
    this.debugMode = false;
    
    console.log('[PhysicsWorld] Initialized with timestep:', this.timestep);
  }

  /**
   * Start the physics simulation
   */
  start() {
    this.isRunning = true;
    this.lastTime = performance.now();
    console.log('[PhysicsWorld] Started physics simulation');
  }

  /**
   * Stop the physics simulation
   */
  stop() {
    this.isRunning = false;
    console.log('[PhysicsWorld] Stopped physics simulation');
  }

  /**
   * Update physics with fixed timestep
   * @param {number} deltaTime - Time since last update in seconds
   */
  update(deltaTime) {
    if (!this.isRunning) return;

    this.accumulator += deltaTime;

    // Step physics with fixed timestep
    while (this.accumulator >= this.timestep) {
      this.world.step(this.timestep);
      this.accumulator -= this.timestep;
    }

    // Update debug renderer if enabled
    if (this.debugMode && this.debugRenderer) {
      this.debugRenderer.update();
    }
  }

  /**
   * Add a body to the physics world
   * @param {CANNON.Body} body - Physics body to add
   */
  addBody(body) {
    this.world.addBody(body);
  }

  /**
   * Remove a body from the physics world
   * @param {CANNON.Body} body - Physics body to remove
   */
  removeBody(body) {
    this.world.removeBody(body);
  }

  /**
   * Add a constraint to the physics world
   * @param {CANNON.Constraint} constraint - Constraint to add
   */
  addConstraint(constraint) {
    this.world.addConstraint(constraint);
  }

  /**
   * Remove a constraint from the physics world
   * @param {CANNON.Constraint} constraint - Constraint to remove
   */
  removeConstraint(constraint) {
    this.world.removeConstraint(constraint);
  }

  /**
   * Set up collision groups for filtering
   * @param {number} group - Collision group
   * @param {number} mask - Collision mask
   */
  setCollisionFilter(group, mask) {
    // This will be used by bodies when they're created
    return { group, mask };
  }

  /**
   * Enable debug rendering
   * @param {THREE.Scene} scene - Three.js scene for debug rendering
   * @param {THREE.Camera} camera - Three.js camera
   */
  enableDebug(scene, camera) {
    if (!this.debugRenderer) {
      this.debugRenderer = new CANNON.CannonDebugRenderer(this.world, scene);
    }
    this.debugMode = true;
    console.log('[PhysicsWorld] Debug rendering enabled');
  }

  /**
   * Disable debug rendering
   */
  disableDebug() {
    this.debugMode = false;
    if (this.debugRenderer) {
      this.debugRenderer.clear();
    }
    console.log('[PhysicsWorld] Debug rendering disabled');
  }

  /**
   * Get the current physics world
   * @returns {CANNON.World} The Cannon.js world
   */
  getWorld() {
    return this.world;
  }

  /**
   * Get collision groups
   * @returns {Object} Collision groups configuration
   */
  getCollisionGroups() {
    return this.collisionGroups;
  }

  /**
   * Clean up physics world
   */
  dispose() {
    this.stop();
    if (this.debugRenderer) {
      this.debugRenderer.clear();
      this.debugRenderer = null;
    }
    // Clear all bodies and constraints
    this.world.bodies.forEach(body => this.world.removeBody(body));
    this.world.constraints.forEach(constraint => this.world.removeConstraint(constraint));
    console.log('[PhysicsWorld] Disposed');
  }
}
