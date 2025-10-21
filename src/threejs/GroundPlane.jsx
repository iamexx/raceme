import React from 'react';
import { usePlane } from '@react-three/cannon';
import * as THREE from 'three';

function GroundPlane(props) {
  const [ref] = usePlane(() => ({
    // Plane rotates around the x-axis by -90 degrees to become flat
    rotation: [-Math.PI / 2, 0, 0], 
    // Position it slightly below the track origin (adjust Y as needed)
    position: [0, -1, 0], 
    // Make it static (mass 0)
    mass: 0,
    // High friction
    friction: 0.8, 
    // Low restitution (bounce)
    restitution: 0.1,
    // Belongs to collision group 1 (like the track)
    collisionFilterGroup: 1, 
    // Collides with group 2 (the car)
    collisionFilterMask: 2, 
    ...props // Allow passing other props like position if needed
  }));

  return (
    <mesh ref={ref} receiveShadow>
      {/* Make the visual plane large enough to cover the potential area */}
      <planeGeometry args={[10000, 10000]} /> 
      {/* Simple material, can be transparent or colored */}
      <meshStandardMaterial color="#444444" side={THREE.DoubleSide} /> 
    </mesh>
  );
}

export default GroundPlane; 