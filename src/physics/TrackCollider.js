/**
 * TrackCollider
 * Manages track collision mesh for physics
 */

import * as CANNON from 'cannon-es';
import { COLLISION_FILTERS } from './CollisionGroups.js';

export class TrackCollider {
  constructor(physicsWorld, trackGeometry) {
    this.physicsWorld = physicsWorld;
    this.world = physicsWorld.getWorld();
    this.trackBody = null;
    
    if (trackGeometry) {
      this.createTrackCollider(trackGeometry);
    }
  }

  /**
   * Create track collision mesh from Three.js geometry
   * @param {THREE.BufferGeometry} geometry - Three.js track geometry
   */
  createTrackCollider(geometry) {
    if (!geometry.attributes.position || !geometry.index) {
      console.error('[TrackCollider] Invalid track geometry provided');
      return;
    }

    // Extract vertices and indices
    const vertices = geometry.attributes.position.array;
    const indices = geometry.index.array;

    // Create trimesh shape
    const trimeshShape = new CANNON.Trimesh(vertices, indices);
    
    // Create physics body
    this.trackBody = new CANNON.Body({ 
      mass: 0, // Static body
      type: CANNON.Body.KINEMATIC
    });
    
    this.trackBody.addShape(trimeshShape);
    
    // Set collision filter
    const filter = COLLISION_FILTERS.TRACK;
    this.trackBody.collisionFilterGroup = filter.group;
    this.trackBody.collisionFilterMask = filter.mask;
    
    // Add to physics world
    this.world.addBody(this.trackBody);
    
    console.log('[TrackCollider] Created track collider with', 
                vertices.length / 3, 'vertices and', 
                indices.length / 3, 'triangles');
  }

  /**
   * Update track collision mesh
   * @param {THREE.BufferGeometry} geometry - New track geometry
   */
  updateTrackCollider(geometry) {
    if (this.trackBody) {
      this.world.removeBody(this.trackBody);
    }
    
    this.createTrackCollider(geometry);
  }

  /**
   * Remove track collider from physics world
   */
  dispose() {
    if (this.trackBody) {
      this.world.removeBody(this.trackBody);
      this.trackBody = null;
      console.log('[TrackCollider] Disposed track collider');
    }
  }

  /**
   * Get track physics body
   * @returns {CANNON.Body|null} Track physics body
   */
  getTrackBody() {
    return this.trackBody;
  }
}
