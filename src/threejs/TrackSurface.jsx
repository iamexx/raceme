import React, { useMemo } from 'react';
import * as THREE from 'three';

function TrackSurface({ trackCurve, roadWidth = 12, color = '#444444' }) {
  const geometry = useMemo(() => {
    if (!trackCurve) return null;

    const steps = Math.max(100, trackCurve.points.length * 4); // Number of segments along the curve
    const vertices = [];
    const indices = [];

    for (let i = 0; i <= steps; i++) {
      const progress = i / steps;
      const center = trackCurve.getPointAt(progress);
      const tangent = trackCurve.getTangentAt(progress).normalize();

      // Calculate the 'right' vector (perpendicular to tangent, flat on XZ plane)
      const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

      // Calculate vertices for this segment
      const vLeft = center.clone().sub(right.clone().multiplyScalar(roadWidth / 2));
      const vRight = center.clone().add(right.clone().multiplyScalar(roadWidth / 2));

      vertices.push(vLeft.x, vLeft.y, vLeft.z); // Add left vertex
      vertices.push(vRight.x, vRight.y, vRight.z); // Add right vertex

      // Define triangles for the segment (connecting to the previous segment)
      if (i > 0) {
        const i1 = (i - 1) * 2; // Index of previous left vertex
        const i2 = (i - 1) * 2 + 1; // Index of previous right vertex
        const i3 = i * 2; // Index of current left vertex
        const i4 = i * 2 + 1; // Index of current right vertex

        // Triangle 1 (prevLeft, prevRight, currLeft)
        indices.push(i1, i2, i3);
        // Triangle 2 (prevRight, currRight, currLeft)
        indices.push(i2, i4, i3);
      }
    }

    const bufferGeometry = new THREE.BufferGeometry();
    bufferGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    bufferGeometry.setIndex(indices);
    bufferGeometry.computeVertexNormals(); // Calculate normals for lighting

    console.log(`[TrackSurface] Generated geometry with ${vertices.length / 3} vertices, ${indices.length / 3} triangles.`);

    return bufferGeometry;
  }, [trackCurve, roadWidth]);

  if (!geometry) {
    return null; // Don't render if curve isn't ready
  }

  return (
    <mesh
      geometry={geometry}
      receiveShadow
      position={[0, -0.05, 0]} // Position slightly below physics plane to avoid z-fighting
    >
      <meshStandardMaterial color={color} side={THREE.DoubleSide} />
    </mesh>
  );
}

export default TrackSurface; 