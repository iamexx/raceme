import React, { useMemo, useRef, useContext } from 'react';
import * as THREE from 'three';
import { useTrimesh } from '@react-three/cannon';
import { TrackContext } from '../App';

const TRACK_WIDTH = 20;
const TRACK_THICKNESS = 0.2; // Visual thickness only for extrusion
const BORDER_WIDTH = 0.5; 
const BORDER_HEIGHT = 0.5;

// --- Helper: Create a checkered texture for the finish line ---
function createCheckeredTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const squareSize = size / 4;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      context.fillStyle = (i + j) % 2 === 0 ? '#ffffff' : '#000000';
      context.fillRect(j * squareSize, i * squareSize, squareSize, squareSize);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(TRACK_WIDTH / 8, 1); // Adjust repeat based on track width
  return texture;
}

const finishLineTexture = createCheckeredTexture();
// -----------------------------------------------------------

function Track() {
    // Consume context
    const { processedTrackPoints, trackType } = useContext(TrackContext);

    // Log the received context value
    console.log(`[Track Component] Render triggered. Context processedTrackPoints length: ${processedTrackPoints?.length}`);

    const trackData = useMemo(() => {
        console.log(`[Track useMemo] Running. Context processedTrackPoints length: ${processedTrackPoints?.length}`);
        if (!processedTrackPoints || processedTrackPoints.length < 2) {
            console.log("[Track useMemo] Exiting: Not enough points.");
            return null;
        }
        
        try {
            // 1. Create the curve from points
            const curve = new THREE.CatmullRomCurve3(processedTrackPoints, trackType === 'circuit', 'catmullrom', 0.3);
            const numCurvePoints = processedTrackPoints.length * 10; 
            console.log(`[Track useMemo] Curve created. numCurvePoints: ${numCurvePoints}`);

            // 2. Generate geometry using TubeGeometry instead of ExtrudeGeometry
            console.log("[Track useMemo] Attempting TubeGeometry...");
            // Use TRACK_WIDTH / 2 as radius. 8 segments around tube. Closed = false.
            const geometry = new THREE.TubeGeometry(curve, numCurvePoints, TRACK_WIDTH / 2, 8, false);
            console.log("[Track useMemo] TubeGeometry created:", geometry);
            // Note: No rotation or centering needed for TubeGeometry usually
            // geometry.rotateX(-Math.PI / 2); 
            // geometry.center(); 
            
            // 3. Extract vertices and indices for physics
            const vertices = geometry.attributes.position?.array; // Safe access
            const indices = geometry.index?.array; // Safe access
            console.log(`[Track useMemo] Extracted Vertices Length: ${vertices?.length}, Indices Length: ${indices?.length}`);
            console.log(`[Track useMemo] geometry.index object:`, geometry.index);

            // Final Check
            if (!vertices || vertices.length === 0 || !indices || indices.length === 0) {
                console.error("[Track useMemo] Exiting: Invalid vertices or indices after extraction!");
                return null;
            }

            console.log("[Track useMemo] Successfully generated trackData object.");
            return { geometry, vertices, indices, curve }; 

        } catch (error) {
            console.error("[Track useMemo] Error during geometry generation:", error);
            return null; // Return null on error
        }

    }, [processedTrackPoints, trackType]);

    // Calculate trimesh args separately, ensuring valid defaults
    const trimeshArgs = useMemo(() => {
        const vertices = trackData?.vertices ?? new Float32Array(0);
        const indices = trackData?.indices ?? new Uint32Array(0);
        // Optional validation log:
        // console.log(`[Track Trimesh Args] Vertices Length: ${vertices.length}, Indices Length: ${indices.length}`);
        if (vertices.length === 0 || indices.length === 0) {
             // Don't log error here, just return empty, useMemo above handles geometry errors
             return [new Float32Array(0), new Uint32Array(0)];
        }
        return [vertices, indices];
    }, [trackData]);

    // Create the physics body using pre-calculated args
    const [physicsRef] = useTrimesh(() => ({
        mass: 0,
        type: 'Static',
        args: trimeshArgs, // Pass the computed args directly
        collisionFilterGroup: 1, // Track is group 1
        collisionFilterMask: 2,  // Collides with group 2 (car)
    }), useRef(), [trimeshArgs]); // Depend on the calculated args

    // --- Optional: Render Borders (Visual Only) ---
    const borders = useMemo(() => {
      if (!trackData) return null;
      const { curve } = trackData;
      const numPoints = 100; // Number of border segments
      const borderPointsLeft = [];
      const borderPointsRight = [];
      const up = new THREE.Vector3(0, 1, 0);

      for (let i = 0; i <= numPoints; i++) {
          const t = i / numPoints;
          const point = curve.getPointAt(t);
          const tangent = curve.getTangentAt(t);
          const normal = new THREE.Vector3().crossVectors(tangent, up).normalize(); // Perpendicular to track direction
          
          const offsetDist = TRACK_WIDTH / 2 + BORDER_WIDTH / 2; // Position border outside track edge
          borderPointsLeft.push(point.clone().add(normal.clone().multiplyScalar(offsetDist)).add(new THREE.Vector3(0, BORDER_HEIGHT/2, 0)));
          borderPointsRight.push(point.clone().add(normal.clone().multiplyScalar(-offsetDist)).add(new THREE.Vector3(0, BORDER_HEIGHT/2, 0)));
      }

      // Create simple tube geometries for borders
      const borderGeometryLeft = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(borderPointsLeft), numPoints, BORDER_WIDTH/2, 8, false);
      const borderGeometryRight = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(borderPointsRight), numPoints, BORDER_WIDTH/2, 8, false);

      return (
          <>
            <mesh geometry={borderGeometryLeft}>
              <meshStandardMaterial color="#ffffff" />
            </mesh>
            <mesh geometry={borderGeometryRight}>
              <meshStandardMaterial color="#ff0000" />
            </mesh>
          </>
      );
  }, [trackData]);
  // ------------------------------------------

    if (!trackData) {
        console.log("[Track Component] Returning null because trackData is null.");
        return null; // Don't render if geometry couldn't be generated
    }

    // Assign the physics ref to the visual mesh
    return (
        <>
            <mesh ref={physicsRef} geometry={trackData.geometry} receiveShadow>
                <meshStandardMaterial color={0xcccccc} side={THREE.DoubleSide} />
            </mesh>
            {borders}
        </>
    );
}

export default Track; 