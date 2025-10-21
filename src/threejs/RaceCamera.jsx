import React, { useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

// Camera settings - Mario Kart style
const CAMERA_HEIGHT = 2.0; // Lower camera position like Mario Kart
const CAMERA_DISTANCE = 5; // Closer to the car like Mario Kart
const CAMERA_FOV = 75; // Wider field of view for more immersion
const LERP_FACTOR = 0.1; // More responsive camera movement
const CAMERA_TILT = 0.1; // Slight downward tilt

const RaceCamera = ({ target }) => {
  const { camera } = useThree();
  const cameraPosition = useRef(new THREE.Vector3());
  const cameraTarget = useRef(new THREE.Vector3());

  // Set initial camera properties
  useEffect(() => {
    camera.fov = CAMERA_FOV;
    camera.updateProjectionMatrix();
  }, [camera]);

  useFrame(() => {
    if (!target.current) return;

    // Get target position and rotation
    const targetPosition = new THREE.Vector3();
    const targetQuaternion = new THREE.Quaternion();

    // Extract position and rotation from the target (player car)
    target.current.getWorldPosition(targetPosition);
    target.current.getWorldQuaternion(targetQuaternion);

    // Calculate forward direction based on target's rotation
    const forward = new THREE.Vector3(0, 0, 1);
    forward.applyQuaternion(targetQuaternion);

    // Calculate camera position: behind and above the target (Mario Kart style)
    const idealCameraPos = targetPosition.clone()
      .sub(forward.clone().multiplyScalar(CAMERA_DISTANCE))
      .add(new THREE.Vector3(0, CAMERA_HEIGHT, 0));

    // Add slight horizontal offset for more dynamic view (like Mario Kart)
    const rightVector = new THREE.Vector3(1, 0, 0).applyQuaternion(targetQuaternion);
    idealCameraPos.add(rightVector.clone().multiplyScalar(0.3));

    // Smoothly interpolate current camera position to ideal position
    cameraPosition.current.lerp(idealCameraPos, LERP_FACTOR);

    // Calculate look-at position: slightly ahead and above the target (Mario Kart style)
    const lookAtPos = targetPosition.clone()
      .add(forward.clone().multiplyScalar(4)) // Look further ahead
      .add(new THREE.Vector3(0, 0.5, 0));     // Look slightly above the car

    // Smoothly interpolate current look-at position
    cameraTarget.current.lerp(lookAtPos, LERP_FACTOR);

    // Update camera
    camera.position.copy(cameraPosition.current);
    camera.lookAt(cameraTarget.current);

    // Add a slight tilt to the camera (Mario Kart style)
    const tiltMatrix = new THREE.Matrix4().makeRotationX(CAMERA_TILT);
    camera.up.set(0, 1, 0); // Reset up vector
    camera.up.applyMatrix4(tiltMatrix); // Apply tilt
  });

  return null; // This component doesn't render anything
};

export default RaceCamera;
