/**
 * Collision Groups
 * Defines collision filtering for different game objects
 */

import { PHYSICS_CONFIG } from '../game/GameConfig.js';

export const COLLISION_GROUPS = PHYSICS_CONFIG.COLLISION_GROUPS;

/**
 * Create collision filter for a specific group
 * @param {number} group - Collision group
 * @param {number} mask - Collision mask (what this group can collide with)
 * @returns {Object} Collision filter object
 */
export function createCollisionFilter(group, mask) {
  return { group, mask };
}

/**
 * Predefined collision filters for common objects
 */
export const COLLISION_FILTERS = {
  // Track collides with vehicles
  TRACK: createCollisionFilter(COLLISION_GROUPS.TRACK, COLLISION_GROUPS.VEHICLE),
  
  // Vehicle collides with track and other vehicles
  VEHICLE: createCollisionFilter(COLLISION_GROUPS.VEHICLE, COLLISION_GROUPS.TRACK | COLLISION_GROUPS.VEHICLE),
  
  // Checkpoints are sensors (no collision, just detection)
  CHECKPOINT: createCollisionFilter(COLLISION_GROUPS.CHECKPOINT, 0)
};

/**
 * Check if two collision groups should collide
 * @param {number} group1 - First collision group
 * @param {number} group2 - Second collision group
 * @param {number} mask1 - First group's collision mask
 * @param {number} mask2 - Second group's collision mask
 * @returns {boolean} Whether the groups should collide
 */
export function shouldCollide(group1, group2, mask1, mask2) {
  return (group1 & mask2) !== 0 && (group2 & mask1) !== 0;
}
