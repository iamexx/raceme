/**
 * Game Configuration
 * Central configuration for the racing game including multiplayer toggle
 */

// Multiplayer Mode Toggle
export const MULTIPLAYER_ENABLED = false; // Set to true to enable multiplayer

// Physics Configuration
export const PHYSICS_CONFIG = {
  TIMESTEP: 1/60, // 60 FPS physics
  MAX_SUBSTEPS: 3,
  GRAVITY: [0, -20, 0],
  COLLISION_GROUPS: {
    TRACK: 1,
    VEHICLE: 2,
    CHECKPOINT: 4
  }
};

// Vehicle Configuration
export const VEHICLE_CONFIG = {
  CHASSIS_WIDTH: 1.8,
  CHASSIS_HEIGHT: 0.6,
  CHASSIS_LENGTH: 4,
  MASS: 150,
  WHEEL_RADIUS: 0.35,
  WHEEL_HALF_TRACK: 0.9, // chassisWidth * 0.5
  WHEEL_AXIS_FRONT: 1.6, // chassisLength * 0.4
  WHEEL_AXIS_REAR: -1.6, // -chassisLength * 0.4
  WHEEL_HEIGHT_OFFSET: -0.18, // -chassisHeight * 0.3
  ENGINE_FORCE: 1500,
  STEERING_INCREMENT: 0.04,
  STEERING_CLAMP: 0.5,
  BRAKE_FORCE: 100
};

// Camera Configuration
export const CAMERA_CONFIG = {
  OFFSET: [0, 4, 10], // [x, y, z] behind and above car
  LOOK_AT_OFFSET: [0, 2, -10], // Point in front of car
  LERP_FACTOR: 0.08, // Position smoothing
  QUATERNION_SLERP_FACTOR: 0.08 // Rotation smoothing
};

// Network Configuration
export const NETWORK_CONFIG = {
  STATE_SYNC_RATE: 20, // Hz - how often to send state updates
  INTERPOLATION_BUFFER_SIZE: 3, // Number of states to keep for interpolation
  MAX_PLAYERS: 8,
  CONNECTION_TIMEOUT: 10000, // 10 seconds
  RECONNECT_ATTEMPTS: 3
};

// Game States
export const GAME_STATES = {
  LOBBY: 'lobby',
  COUNTDOWN: 'countdown', 
  RACING: 'racing',
  FINISHED: 'finished'
};

// Race Configuration
export const RACE_CONFIG = {
  DEFAULT_LAPS: 3,
  COUNTDOWN_DURATION: 3, // seconds
  CHECKPOINT_TIMEOUT: 30, // seconds to reach next checkpoint
  FINISH_LINE_WIDTH: 5 // meters
};

// Development/Debug
export const DEBUG_CONFIG = {
  SHOW_PHYSICS_DEBUG: false,
  SHOW_NETWORK_DEBUG: true,
  LOG_PHYSICS_STEPS: false,
  LOG_NETWORK_EVENTS: true
};
