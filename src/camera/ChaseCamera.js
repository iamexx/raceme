/**
 * ChaseCamera
 * Standalone camera controller for following vehicles
 * Extracted from React components for clean architecture
 */

import * as THREE from 'three';
import { CAMERA_CONFIG } from '../game/GameConfig.js';

export class ChaseCamera {
  constructor(camera, target = null) {
    this.camera = camera;
    this.target = target;
    this.config = CAMERA_CONFIG;
    
    // Camera state
    this.currentPosition = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();
    this.targetPosition = new THREE.Vector3();
    this.targetLookAt = new THREE.Vector3();
    
    // Smoothing
    this.positionLerpFactor = this.config.LERP_FACTOR;
    this.quaternionSlerpFactor = this.config.QUATERNION_SLERP_FACTOR;
    
    // Offset vectors
    this.offset = new THREE.Vector3(...this.config.OFFSET);
    this.lookAtOffset = new THREE.Vector3(...this.config.LOOK_AT_OFFSET);
    
    console.log('[ChaseCamera] Initialized');
  }

  /**
   * Set camera target
   * @param {THREE.Object3D|THREE.Vector3} target - Target to follow
   */
  setTarget(target) {
    this.target = target;
    console.log('[ChaseCamera] Target set');
  }

  /**
   * Update camera position and rotation
   * @param {number} deltaTime - Time since last update
   */
  update(deltaTime) {
    if (!this.target) return;

    // Get target position and rotation
    let targetPosition, targetQuaternion;
    
    if (this.target.position && this.target.quaternion) {
      // Target is an Object3D
      targetPosition = this.target.position;
      targetQuaternion = this.target.quaternion;
    } else if (this.target.x !== undefined) {
      // Target is a Vector3
      targetPosition = this.target;
      targetQuaternion = new THREE.Quaternion(); // Default rotation
    } else {
      return; // Invalid target
    }

    // Calculate ideal camera position
    this.targetPosition.copy(this.offset);
    this.targetPosition.applyQuaternion(targetQuaternion);
    this.targetPosition.add(targetPosition);

    // Calculate ideal look-at point
    this.targetLookAt.copy(this.lookAtOffset);
    this.targetLookAt.applyQuaternion(targetQuaternion);
    this.targetLookAt.add(targetPosition);

    // Smooth interpolation
    const lerpFactor = 1.0 - Math.exp(-deltaTime * 5); // Damping factor
    this.currentPosition.lerp(this.targetPosition, lerpFactor);
    this.currentLookAt.lerp(this.targetLookAt, lerpFactor);

    // Update camera
    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookAt);
  }

  /**
   * Set camera offset
   * @param {THREE.Vector3} offset - Camera offset from target
   */
  setOffset(offset) {
    this.offset.copy(offset);
  }

  /**
   * Set look-at offset
   * @param {THREE.Vector3} lookAtOffset - Look-at point offset from target
   */
  setLookAtOffset(lookAtOffset) {
    this.lookAtOffset.copy(lookAtOffset);
  }

  /**
   * Set smoothing factors
   * @param {number} positionLerp - Position lerp factor
   * @param {number} quaternionSlerp - Quaternion slerp factor
   */
  setSmoothingFactors(positionLerp, quaternionSlerp) {
    this.positionLerpFactor = positionLerp;
    this.quaternionSlerpFactor = quaternionSlerp;
  }

  /**
   * Get current camera position
   * @returns {THREE.Vector3} Current camera position
   */
  getPosition() {
    return this.camera.position.clone();
  }

  /**
   * Get current camera rotation
   * @returns {THREE.Euler} Current camera rotation
   */
  getRotation() {
    return this.camera.rotation.clone();
  }

  /**
   * Get camera target
   * @returns {THREE.Object3D|THREE.Vector3} Camera target
   */
  getTarget() {
    return this.target;
  }

  /**
   * Check if camera has a target
   * @returns {boolean} Whether camera has a target
   */
  hasTarget() {
    return this.target !== null;
  }

  /**
   * Reset camera to default position
   */
  reset() {
    this.currentPosition.set(0, 0, 0);
    this.currentLookAt.set(0, 0, -1);
    this.targetPosition.set(0, 0, 0);
    this.targetLookAt.set(0, 0, -1);
  }

  /**
   * Clean up camera
   */
  dispose() {
    this.target = null;
    this.camera = null;
    console.log('[ChaseCamera] Disposed');
  }
}
