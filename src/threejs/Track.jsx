import React, { useMemo, useRef, useContext, useEffect } from 'react';
import * as THREE from 'three';
import { TrackContext } from '../AppNew';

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
    const context = useContext(TrackContext);
    console.log('[Track Component] Full context:', context);
    
    const { processedTrackPoints, trackType } = context || {};

    // Log the received context value
    console.log(`[Track Component] Render triggered. Context processedTrackPoints length: ${processedTrackPoints?.length}`);
    console.log(`[Track Component] Context trackType: ${trackType}`);
    console.log(`[Track Component] Context processedTrackPoints:`, processedTrackPoints);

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

            // 2. Create a flat road surface like in the examples
            console.log("[Track useMemo] Creating flat road surface...");
            
            // Generate points along the curve
            const curvePoints = [];
            for (let i = 0; i <= numCurvePoints; i++) {
                const t = i / numCurvePoints;
                curvePoints.push(curve.getPoint(t));
            }
            
            // Create road geometry
            const roadGeometry = new THREE.BufferGeometry();
            const vertices = [];
            const uvs = [];
            const indices = [];
            
            // Create road segments
            for (let i = 0; i < curvePoints.length - 1; i++) {
                const current = curvePoints[i];
                const next = curvePoints[i + 1];
                
                // Calculate direction vector
                const direction = new THREE.Vector3().subVectors(next, current).normalize();
                const right = new THREE.Vector3().crossVectors(direction, new THREE.Vector3(0, 1, 0)).normalize();
                
                // Create road segment vertices
                const halfWidth = TRACK_WIDTH / 2;
                const leftEdge = new THREE.Vector3().copy(current).add(new THREE.Vector3().copy(right).multiplyScalar(-halfWidth));
                const rightEdge = new THREE.Vector3().copy(current).add(new THREE.Vector3().copy(right).multiplyScalar(halfWidth));
                const nextLeftEdge = new THREE.Vector3().copy(next).add(new THREE.Vector3().copy(right).multiplyScalar(-halfWidth));
                const nextRightEdge = new THREE.Vector3().copy(next).add(new THREE.Vector3().copy(right).multiplyScalar(halfWidth));
                
                // Add vertices
                const baseIndex = vertices.length / 3;
                vertices.push(leftEdge.x, leftEdge.y, leftEdge.z);
                vertices.push(rightEdge.x, rightEdge.y, rightEdge.z);
                vertices.push(nextLeftEdge.x, nextLeftEdge.y, nextLeftEdge.z);
                vertices.push(nextRightEdge.x, nextRightEdge.y, nextRightEdge.z);
                
                // Add UVs
                const u = i / (curvePoints.length - 1);
                uvs.push(0, u);
                uvs.push(1, u);
                uvs.push(0, u + 1 / (curvePoints.length - 1));
                uvs.push(1, u + 1 / (curvePoints.length - 1));
                
                // Add triangles
                indices.push(baseIndex, baseIndex + 1, baseIndex + 2);
                indices.push(baseIndex + 1, baseIndex + 3, baseIndex + 2);
            }
            
            roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
            roadGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
            roadGeometry.setIndex(indices);
            roadGeometry.computeVertexNormals();
            
            // Calculate bounding box to see track dimensions
            roadGeometry.computeBoundingBox();
            const bbox = roadGeometry.boundingBox;
            console.log("[Track useMemo] Track bounding box:", bbox);
            console.log("[Track useMemo] Track size:", {
                width: bbox.max.x - bbox.min.x,
                height: bbox.max.y - bbox.min.y,
                depth: bbox.max.z - bbox.min.z
            });
            console.log("[Track useMemo] Track center:", {
                x: (bbox.max.x + bbox.min.x) / 2,
                y: (bbox.max.y + bbox.min.y) / 2,
                z: (bbox.max.z + bbox.min.z) / 2
            });
            console.log("[Track useMemo] Track min/max:", {
                min: { x: bbox.min.x, y: bbox.min.y, z: bbox.min.z },
                max: { x: bbox.max.x, y: bbox.max.y, z: bbox.max.z }
            });
            
            console.log("[Track useMemo] Road geometry created:", roadGeometry);
            console.log(`[Track useMemo] Vertices: ${vertices.length}, Indices: ${indices.length}`);
            console.log("[Track useMemo] First few vertices:", vertices.slice(0, 12));
            console.log("[Track useMemo] First few indices:", indices.slice(0, 12));

            console.log("[Track useMemo] Successfully generated trackData object.");
            return { geometry: roadGeometry, vertices, indices, curve }; 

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

    // Physics integration is now handled by TrackCollider in the new architecture
    // This component only handles visual rendering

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
        console.log("[Track Component] trackData is null, returning null.");
        return null;
    }

    // Assign the physics ref to the visual mesh
    return (
        <>
            {trackData && trackData.geometry && (
                <>
                    <mesh geometry={trackData.geometry} receiveShadow castShadow>
                        <meshStandardMaterial 
                            color={0x2a2a2a} 
                            side={THREE.DoubleSide}
                            roughness={0.9}
                            metalness={0.0}
                            transparent={false}
                            opacity={1.0}
                        />
                    </mesh>
                </>
            )}
            {borders}
        </>
    );
}

export default Track; 