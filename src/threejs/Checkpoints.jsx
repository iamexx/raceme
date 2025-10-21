import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Text } from '@react-three/drei';

const CHECKPOINT_HEIGHT = 5; // How tall the barrier is
const CHECKPOINT_THICKNESS = 0.2; // How deep the barrier is
const CHECKPOINT_COLOR = new THREE.Color('#f7c85a'); // Yellow from theme
const START_FINISH_COLOR = new THREE.Color('#ffffff'); // White for start/finish
const CHECKPOINT_OPACITY = 0.5;
const TEXT_COLOR = '#222222'; // Dark color for text

// Default progress points - no longer exported as constant
// export const CHECKPOINT_PROGRESS = [0, 0.25, 0.5, 0.75]; 

function CheckpointBarrier({ position, tangent, normal, width, height, thickness, color, opacity, label }) {
  const geometry = useMemo(() => new THREE.BoxGeometry(width, height, thickness), [width, height, thickness]);
  const material = useMemo(() => new THREE.MeshStandardMaterial({
    color: color,
    transparent: true,
    opacity: opacity,
    side: THREE.DoubleSide, // Render both sides
    metalness: 0.2,
    roughness: 0.6
  }), [color, opacity]);

  // Calculate rotation
  const rotationQuaternion = useMemo(() => {
    const quaternion = new THREE.Quaternion();
    // Target direction is the tangent, up is default (0,1,0)
    const target = position.clone().add(tangent);
    const matrix = new THREE.Matrix4();
    // Use the default up vector (0, 1, 0) for lookAt
    matrix.lookAt(position, target, new THREE.Vector3(0, 1, 0));
    quaternion.setFromRotationMatrix(matrix);
    return quaternion;
  }, [position, tangent]);

  // Adjust position to be centered vertically
  const adjustedPosition = useMemo(() => position.clone().add(new THREE.Vector3(0, height / 2, 0)), [position, height]);

  return (
    <mesh
      position={adjustedPosition}
      quaternion={rotationQuaternion}
      geometry={geometry}
      material={material}
    >
      <Text
        position={[0, 0, thickness / 2 + 0.1]}
        fontSize={height * 0.4}
        color={TEXT_COLOR}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.05}
        outlineColor="#ffffff"
        material-depthWrite={false}
      >
        {label}
      </Text>
    </mesh>
  );
}

function Checkpoints({ trackPoints, trackWidth, trackType }) {
  const curve = useMemo(() => {
    if (!trackPoints || trackPoints.length < 2) return null;
    const points = trackPoints.map(p => new THREE.Vector3(p.x, p.y, p.z));
    // Use trackType to determine if curve should be closed (affects tangent at end)
    return new THREE.CatmullRomCurve3(points, trackType === 'circuit', 'centripetal'); 
  }, [trackPoints, trackType]);

  const checkpointData = useMemo(() => {
    if (!curve) return [];
    
    // Determine progress points based on type
    let progressPoints;
    if (trackType === 'a-to-b') {
      progressPoints = [0, 0.5, 1]; // Start, Middle, End
    } else { // Default to circuit
      progressPoints = [0, 0.25, 0.5, 0.75]; // Start, 25%, 50%, 75%
    }

    const data = [];
    const up = new THREE.Vector3(0, 1, 0);

    progressPoints.forEach((progress, index) => {
      const position = curve.getPointAt(progress);
      const tangent = curve.getTangentAt(progress).normalize();
      
      const normal = new THREE.Vector3().crossVectors(up, tangent).normalize();
      if (normal.lengthSq() < 0.1) {
          normal.set(1, 0, 0); 
      }

      let label = '';
      let color = CHECKPOINT_COLOR;
      if (trackType === 'a-to-b') {
          if (index === 0) { label = 'Start'; color = START_FINISH_COLOR; }
          else if (index === progressPoints.length - 1) { label = 'Finish'; color = START_FINISH_COLOR; }
          else { label = `${index + 1}`; } // Midpoint label
      } else { // Circuit
          if (index === 0) { label = 'Start'; color = START_FINISH_COLOR; }
          else { label = `${index + 1}`; }
      }
      
      data.push({
        key: `checkpoint-${trackType}-${progress}`,
        position: position,
        tangent: tangent,
        normal: normal,
        color: color,
        label: label 
      });
    });
    return data;
  }, [curve, trackType]);

  if (!curve) return null;

  return (
    <group>
      {checkpointData.map(data => (
        <CheckpointBarrier
          key={data.key}
          position={data.position}
          tangent={data.tangent}
          normal={data.normal}
          width={trackWidth}
          height={CHECKPOINT_HEIGHT}
          thickness={CHECKPOINT_THICKNESS}
          color={data.color}
          opacity={CHECKPOINT_OPACITY}
          label={data.label} 
        />
      ))}
    </group>
  );
}

export default Checkpoints; 