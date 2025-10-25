/**
 * VehiclePhysics
 * Pure Cannon.js raycast vehicle physics (no Three.js dependencies)
 * Following Sketchbook patterns for decoupled physics
 */

import * as CANNON from 'cannon-es';
import { VEHICLE_CONFIG, PHYSICS_CONFIG } from '../game/GameConfig.js';
import { COLLISION_FILTERS } from './CollisionGroups.js';

export class VehiclePhysics {
  constructor(physicsWorld, position = [0, 1, 0]) {
    this.physicsWorld = physicsWorld;
    this.world = physicsWorld.getWorld();
    
    // Vehicle configuration
    this.config = VEHICLE_CONFIG;
    
    // Create chassis body
    this.chassisBody = this.createChassisBody(position);
    
    // Create raycast vehicle
    this.vehicle = this.createRaycastVehicle();
    
    // Add to physics world
    this.world.addBody(this.chassisBody);
    this.vehicle.addToWorld(this.world);
    
    // State tracking
    this.isEngineOn = false;
    this.steeringValue = 0;
    this.brakeValue = 0;
    
    console.log('[VehiclePhysics] Created vehicle at position:', position);
  }

  /**
   * Create the chassis physics body
   * @param {Array} position - Initial position [x, y, z]
   * @returns {CANNON.Body} Chassis body
   */
  createChassisBody(position) {
    const chassisShape = new CANNON.Box(new CANNON.Vec3(
      this.config.CHASSIS_WIDTH / 2,
      this.config.CHASSIS_HEIGHT / 2,
      this.config.CHASSIS_LENGTH / 2
    ));

    const chassisBody = new CANNON.Body({ 
      mass: this.config.MASS,
      position: new CANNON.Vec3(...position)
    });
    
    chassisBody.addShape(chassisShape);
    
    // Set collision filter
    const filter = COLLISION_FILTERS.VEHICLE;
    chassisBody.collisionFilterGroup = filter.group;
    chassisBody.collisionFilterMask = filter.mask;
    
    // Add damping for stability
    chassisBody.linearDamping = 0.3;
    chassisBody.angularDamping = 0.5;
    chassisBody.allowSleep = false;
    
    return chassisBody;
  }

  /**
   * Create the raycast vehicle
   * @returns {CANNON.RaycastVehicle} Raycast vehicle
   */
  createRaycastVehicle() {
    const vehicle = new CANNON.RaycastVehicle({
      chassisBody: this.chassisBody
    });

    // Create wheel configurations
    const wheelInfos = this.createWheelInfos();
    
    // Add wheels to vehicle
    wheelInfos.forEach(wheelInfo => {
      vehicle.addWheel(wheelInfo);
    });

    return vehicle;
  }

  /**
   * Create wheel information for the vehicle
   * @returns {Array} Array of wheel info objects
   */
  createWheelInfos() {
    const wheelInfo = {
      radius: this.config.WHEEL_RADIUS,
      directionLocal: new CANNON.Vec3(0, -1, 0),
      suspensionStiffness: 30,
      suspensionRestLength: 0.3,
      maxSuspensionForce: 100000,
      maxSuspensionTravel: 0.3,
      dampingRelaxation: 2.3,
      dampingCompression: 4.4,
      axleLocal: new CANNON.Vec3(-1, 0, 0),
      useCustomSlidingRotationalSpeed: true,
      customSlidingRotationalSpeed: -30,
      frictionSlip: 2
    };

    return [
      // Front Left
      {
        ...wheelInfo,
        isFrontWheel: true,
        chassisConnectionPointLocal: new CANNON.Vec3(
          -this.config.WHEEL_HALF_TRACK,
          this.config.WHEEL_HEIGHT_OFFSET,
          this.config.WHEEL_AXIS_FRONT
        )
      },
      // Front Right
      {
        ...wheelInfo,
        isFrontWheel: true,
        chassisConnectionPointLocal: new CANNON.Vec3(
          this.config.WHEEL_HALF_TRACK,
          this.config.WHEEL_HEIGHT_OFFSET,
          this.config.WHEEL_AXIS_FRONT
        )
      },
      // Rear Left
      {
        ...wheelInfo,
        isFrontWheel: false,
        chassisConnectionPointLocal: new CANNON.Vec3(
          -this.config.WHEEL_HALF_TRACK,
          this.config.WHEEL_HEIGHT_OFFSET,
          this.config.WHEEL_AXIS_REAR
        )
      },
      // Rear Right
      {
        ...wheelInfo,
        isFrontWheel: false,
        chassisConnectionPointLocal: new CANNON.Vec3(
          this.config.WHEEL_HALF_TRACK,
          this.config.WHEEL_HEIGHT_OFFSET,
          this.config.WHEEL_AXIS_REAR
        )
      }
    ];
  }

  /**
   * Apply engine force to the vehicle
   * @param {boolean} forward - Whether to go forward
   * @param {boolean} backward - Whether to go backward
   */
  applyEngineForce(forward, backward) {
    const force = forward ? -this.config.ENGINE_FORCE : 
                  backward ? this.config.ENGINE_FORCE / 2 : 0;
    
    // Apply to rear wheels (indices 2, 3)
    this.vehicle.applyEngineForce(force, 2);
    this.vehicle.applyEngineForce(force, 3);
    
    this.isEngineOn = force !== 0;
  }

  /**
   * Set steering value
   * @param {number} steering - Steering value (-1 to 1)
   */
  setSteering(steering) {
    this.steeringValue = Math.max(-this.config.STEERING_CLAMP, 
                                  Math.min(this.config.STEERING_CLAMP, steering));
    
    // Apply to front wheels (indices 0, 1)
    this.vehicle.setSteeringValue(this.steeringValue, 0);
    this.vehicle.setSteeringValue(this.steeringValue, 1);
  }

  /**
   * Apply steering incrementally
   * @param {boolean} left - Turn left
   * @param {boolean} right - Turn right
   */
  applySteering(left, right) {
    if (left) {
      this.steeringValue = Math.min(
        this.steeringValue + this.config.STEERING_INCREMENT,
        this.config.STEERING_CLAMP
      );
    } else if (right) {
      this.steeringValue = Math.max(
        this.steeringValue - this.config.STEERING_INCREMENT,
        -this.config.STEERING_CLAMP
      );
    } else {
      // Gradually return to center
      if (this.steeringValue > 0) {
        this.steeringValue = Math.max(
          this.steeringValue - this.config.STEERING_INCREMENT,
          0
        );
      } else if (this.steeringValue < 0) {
        this.steeringValue = Math.min(
          this.steeringValue + this.config.STEERING_INCREMENT,
          0
        );
      }
    }
    
    this.setSteering(this.steeringValue);
  }

  /**
   * Apply brake force
   * @param {boolean} brake - Whether to brake
   */
  applyBrake(brake) {
    const brakeForce = brake ? this.config.BRAKE_FORCE : 0;
    
    // Apply to all wheels
    for (let i = 0; i < 4; i++) {
      this.vehicle.setBrake(brakeForce, i);
    }
    
    this.brakeValue = brakeForce;
  }

  /**
   * Get vehicle position
   * @returns {CANNON.Vec3} Position vector
   */
  getPosition() {
    return this.chassisBody.position;
  }

  /**
   * Get vehicle rotation quaternion
   * @returns {CANNON.Quaternion} Rotation quaternion
   */
  getQuaternion() {
    return this.chassisBody.quaternion;
  }

  /**
   * Get vehicle velocity
   * @returns {CANNON.Vec3} Velocity vector
   */
  getVelocity() {
    return this.chassisBody.velocity;
  }

  /**
   * Get vehicle angular velocity
   * @returns {CANNON.Vec3} Angular velocity vector
   */
  getAngularVelocity() {
    return this.chassisBody.angularVelocity;
  }

  /**
   * Get wheel world transforms
   * @returns {Array} Array of wheel world transforms
   */
  getWheelTransforms() {
    return this.vehicle.wheelInfos.map(wheel => ({
      position: wheel.worldTransform.position,
      quaternion: wheel.worldTransform.quaternion
    }));
  }

  /**
   * Get vehicle state for networking
   * @returns {Object} Vehicle state object
   */
  getState() {
    return {
      position: [
        this.chassisBody.position.x,
        this.chassisBody.position.y,
        this.chassisBody.position.z
      ],
      quaternion: [
        this.chassisBody.quaternion.x,
        this.chassisBody.quaternion.y,
        this.chassisBody.quaternion.z,
        this.chassisBody.quaternion.w
      ],
      velocity: [
        this.chassisBody.velocity.x,
        this.chassisBody.velocity.y,
        this.chassisBody.velocity.z
      ],
      angularVelocity: [
        this.chassisBody.angularVelocity.x,
        this.chassisBody.angularVelocity.y,
        this.chassisBody.angularVelocity.z
      ],
      steering: this.steeringValue,
      engineOn: this.isEngineOn,
      brakeOn: this.brakeValue > 0
    };
  }

  /**
   * Set vehicle state from network
   * @param {Object} state - Vehicle state object
   */
  setState(state) {
    if (state.position) {
      this.chassisBody.position.set(...state.position);
    }
    if (state.quaternion) {
      this.chassisBody.quaternion.set(...state.quaternion);
    }
    if (state.velocity) {
      this.chassisBody.velocity.set(...state.velocity);
    }
    if (state.angularVelocity) {
      this.chassisBody.angularVelocity.set(...state.angularVelocity);
    }
    if (state.steering !== undefined) {
      this.setSteering(state.steering);
    }
  }

  /**
   * Remove vehicle from physics world
   */
  dispose() {
    this.vehicle.removeFromWorld(this.world);
    this.world.removeBody(this.chassisBody);
    console.log('[VehiclePhysics] Disposed vehicle');
  }
}
