/**
 * VehicleController
 * Input handler for vehicle control
 * Decouples input from physics for clean architecture
 */

import { VEHICLE_CONFIG } from '../game/GameConfig.js';

export class VehicleController {
  constructor(vehiclePhysics) {
    this.vehiclePhysics = vehiclePhysics;
    this.config = VEHICLE_CONFIG;
    
    // Input state
    this.inputState = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      brake: false
    };
    
    // Control state
    this.steeringValue = 0;
    this.isEngineOn = false;
    this.isBraking = false;
    
    console.log('[VehicleController] Initialized');
  }

  /**
   * Update input state
   * @param {Object} inputState - New input state
   */
  updateInput(inputState) {
    this.inputState = { ...this.inputState, ...inputState };
    this.processInput();
  }

  /**
   * Process input and apply to vehicle physics
   */
  processInput() {
    const { forward, backward, left, right, brake } = this.inputState;
    
    // Engine control
    this.vehiclePhysics.applyEngineForce(forward, backward);
    this.isEngineOn = forward || backward;
    
    // Steering control
    this.vehiclePhysics.applySteering(left, right);
    
    // Brake control
    this.vehiclePhysics.applyBrake(brake);
    this.isBraking = brake;
  }

  /**
   * Set forward input
   * @param {boolean} forward - Whether to go forward
   */
  setForward(forward) {
    this.updateInput({ forward });
  }

  /**
   * Set backward input
   * @param {boolean} backward - Whether to go backward
   */
  setBackward(backward) {
    this.updateInput({ backward });
  }

  /**
   * Set left steering input
   * @param {boolean} left - Whether to steer left
   */
  setLeft(left) {
    this.updateInput({ left });
  }

  /**
   * Set right steering input
   * @param {boolean} right - Whether to steer right
   */
  setRight(right) {
    this.updateInput({ right });
  }

  /**
   * Set brake input
   * @param {boolean} brake - Whether to brake
   */
  setBrake(brake) {
    this.updateInput({ brake });
  }

  /**
   * Get current input state
   * @returns {Object} Current input state
   */
  getInputState() {
    return { ...this.inputState };
  }

  /**
   * Get vehicle physics instance
   * @returns {VehiclePhysics} Vehicle physics instance
   */
  getVehiclePhysics() {
    return this.vehiclePhysics;
  }

  /**
   * Check if engine is on
   * @returns {boolean} Whether engine is on
   */
  isEngineRunning() {
    return this.isEngineOn;
  }

  /**
   * Check if braking
   * @returns {boolean} Whether braking
   */
  isBrakeApplied() {
    return this.isBraking;
  }

  /**
   * Get current steering value
   * @returns {number} Current steering value (-1 to 1)
   */
  getSteeringValue() {
    return this.steeringValue;
  }

  /**
   * Reset all inputs
   */
  resetInputs() {
    this.updateInput({
      forward: false,
      backward: false,
      left: false,
      right: false,
      brake: false
    });
  }

  /**
   * Clean up controller
   */
  dispose() {
    this.resetInputs();
    this.vehiclePhysics = null;
    console.log('[VehicleController] Disposed');
  }
}
