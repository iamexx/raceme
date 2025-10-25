/**
 * VehicleRenderer
 * Three.js visual representation of a vehicle
 * Separated from physics for clean architecture
 */

import * as THREE from 'three';
import { VEHICLE_CONFIG } from '../game/GameConfig.js';

export class VehicleRenderer {
  constructor(scene, vehiclePhysics) {
    this.scene = scene;
    this.vehiclePhysics = vehiclePhysics;
    this.config = VEHICLE_CONFIG;
    
    // Visual elements
    this.chassisMesh = null;
    this.wheelMeshes = [];
    this.group = new THREE.Group();
    
    // Create visual representation
    this.createChassisMesh();
    this.createWheelMeshes();
    
    // Add to scene
    this.scene.add(this.group);
    
    console.log('[VehicleRenderer] Created visual vehicle');
  }

  /**
   * Create chassis visual mesh
   */
  createChassisMesh() {
    const geometry = new THREE.BoxGeometry(
      this.config.CHASSIS_WIDTH,
      this.config.CHASSIS_HEIGHT,
      this.config.CHASSIS_LENGTH
    );
    
    const material = new THREE.MeshStandardMaterial({ 
      color: 0xff0000, // Red color
      metalness: 0.3,
      roughness: 0.4
    });
    
    this.chassisMesh = new THREE.Mesh(geometry, material);
    this.chassisMesh.castShadow = true;
    this.chassisMesh.receiveShadow = true;
    
    this.group.add(this.chassisMesh);
  }

  /**
   * Create wheel visual meshes
   */
  createWheelMeshes() {
    const wheelGeometry = new THREE.CylinderGeometry(
      this.config.WHEEL_RADIUS,
      this.config.WHEEL_RADIUS,
      0.2,
      16
    );
    
    const wheelMaterial = new THREE.MeshStandardMaterial({
      color: 0x333333,
      metalness: 0.8,
      roughness: 0.2
    });

    // Create 4 wheels
    for (let i = 0; i < 4; i++) {
      const wheelMesh = new THREE.Mesh(wheelGeometry, wheelMaterial);
      wheelMesh.castShadow = true;
      wheelMesh.receiveShadow = true;
      
      // Rotate wheel to align with vehicle orientation
      wheelMesh.rotation.x = Math.PI / 2;
      
      this.wheelMeshes.push(wheelMesh);
      this.group.add(wheelMesh);
    }
  }

  /**
   * Update visual representation from physics
   */
  update() {
    if (!this.vehiclePhysics) return;

    // Update chassis position and rotation
    const position = this.vehiclePhysics.getPosition();
    const quaternion = this.vehiclePhysics.getQuaternion();
    
    this.group.position.set(position.x, position.y, position.z);
    this.group.quaternion.set(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
    
    // Update wheel positions and rotations
    const wheelTransforms = this.vehiclePhysics.getWheelTransforms();
    
    for (let i = 0; i < this.wheelMeshes.length && i < wheelTransforms.length; i++) {
      const wheel = this.wheelMeshes[i];
      const transform = wheelTransforms[i];
      
      wheel.position.set(
        transform.position.x,
        transform.position.y,
        transform.position.z
      );
      
      wheel.quaternion.set(
        transform.quaternion.x,
        transform.quaternion.y,
        transform.quaternion.z,
        transform.quaternion.w
      );
    }
  }

  /**
   * Set vehicle color
   * @param {number} color - Hex color value
   */
  setColor(color) {
    if (this.chassisMesh && this.chassisMesh.material) {
      this.chassisMesh.material.color.setHex(color);
    }
  }

  /**
   * Set vehicle position (for initial placement)
   * @param {Array} position - Position [x, y, z]
   */
  setPosition(position) {
    this.group.position.set(...position);
  }

  /**
   * Set vehicle rotation (for initial placement)
   * @param {Array} rotation - Rotation [x, y, z, w] quaternion
   */
  setRotation(rotation) {
    this.group.quaternion.set(...rotation);
  }

  /**
   * Get vehicle group for camera targeting
   * @returns {THREE.Group} Vehicle group
   */
  getGroup() {
    return this.group;
  }

  /**
   * Get chassis mesh
   * @returns {THREE.Mesh} Chassis mesh
   */
  getChassisMesh() {
    return this.chassisMesh;
  }

  /**
   * Get wheel meshes
   * @returns {Array} Array of wheel meshes
   */
  getWheelMeshes() {
    return this.wheelMeshes;
  }

  /**
   * Show/hide vehicle
   * @param {boolean} visible - Whether to show the vehicle
   */
  setVisible(visible) {
    this.group.visible = visible;
  }

  /**
   * Remove vehicle from scene
   */
  dispose() {
    if (this.scene && this.group) {
      this.scene.remove(this.group);
    }
    
    // Dispose geometries and materials
    if (this.chassisMesh) {
      this.chassisMesh.geometry.dispose();
      this.chassisMesh.material.dispose();
    }
    
    this.wheelMeshes.forEach(wheel => {
      wheel.geometry.dispose();
      wheel.material.dispose();
    });
    
    console.log('[VehicleRenderer] Disposed');
  }
}
