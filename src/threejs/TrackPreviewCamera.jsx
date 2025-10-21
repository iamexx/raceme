import React, { useRef, useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const CAMERA_SPEED = 0.015; // Slightly slower speed
const CAMERA_HEIGHT = 2.5; // Lower camera height
const CAMERA_DISTANCE_BEHIND = 8; // Distance behind the current point
const LOOK_AHEAD_DISTANCE = 20; // How far ahead the camera looks
const LERP_FACTOR = 0.08; // Smoothing factor (smaller means smoother/lazier)
const CAMERA_LOOKAHEAD_FACTOR = 0.005; // How far ahead the camera looks (fraction of track)
const CAMERA_FOLLOW_DISTANCE = 25; // How far behind the target point the camera is

function TrackPreviewCamera({ trackPoints, onProgressUpdate }) {
  const { camera } = useThree();
  const progress = useRef(0); // Current progress along the track (0 to 1)
  const curve = useMemo(() => {
    if (!trackPoints || trackPoints.length < 2) return null;
    // Convert Vector3-like objects to actual THREE.Vector3 if needed
    const points = trackPoints.map(p => new THREE.Vector3(p.x, p.y, p.z)); 
    return new THREE.CatmullRomCurve3(points);
  }, [trackPoints]);

  // Create the CatmullRomCurve3 when trackPoints change
  useEffect(() => {
    if (trackPoints && trackPoints.length >= 2) {
      console.log("TrackPreviewCamera: Creating curve...");
      curve.current = new THREE.CatmullRomCurve3(
        trackPoints.map(p => new THREE.Vector3(p.x, p.y, p.z)) // Ensure Vector3 instances
      );
      progress.current = 0; // Reset progress when track changes
      
      // Set initial camera position slightly behind the start
      const startPos = curve.current.getPointAt(0);
      const startTangent = curve.current.getTangentAt(0).normalize();
      const initialCamPos = startPos.clone().sub(startTangent.multiplyScalar(CAMERA_DISTANCE_BEHIND));
      initialCamPos.y += CAMERA_HEIGHT; // Add height

      const lookAtPos = curve.current.getPointAt(0.01);
      
      camera.position.copy(initialCamPos);
      camera.lookAt(lookAtPos);
      camera.updateProjectionMatrix();

    } else {
      console.log("TrackPreviewCamera: Not enough points for curve.");
      curve.current = null;
    }
  }, [trackPoints, camera]); // Rerun effect if trackPoints or camera changes

  useFrame((state, delta) => {
    if (!curve || !camera) return;

    // Update progress
    progress.current += CAMERA_SPEED * delta; 
    if (progress.current > 1) {
      progress.current -= 1; // Loop back to the start
    }
    
    // Call the callback with the current progress
    if (onProgressUpdate) {
        onProgressUpdate(progress.current);
    }

    // Calculate target position (slightly ahead on the curve)
    const lookAheadProgress = (progress.current + CAMERA_LOOKAHEAD_FACTOR) % 1;
    const targetPosition = curve.getPointAt(lookAheadProgress);

    // Calculate camera position (behind and above the current point)
    const cameraPosition = curve.getPointAt(progress.current);
    const tangent = curve.getTangentAt(progress.current).normalize();
    
    // Calculate offset: Go backward along the tangent, then up
    const backwardOffset = tangent.clone().multiplyScalar(-CAMERA_FOLLOW_DISTANCE);
    const upOffset = new THREE.Vector3(0, CAMERA_HEIGHT, 0); // Simple up offset

    cameraPosition.add(backwardOffset).add(upOffset);
    
    // Update camera
    state.camera.position.copy(cameraPosition);
    state.camera.lookAt(targetPosition);
    state.camera.updateProjectionMatrix(); // Important if changing properties like fov, aspect, etc., though not strictly needed for pos/lookAt
  });

  return null; // This component doesn't render anything itself
}

export default TrackPreviewCamera; 