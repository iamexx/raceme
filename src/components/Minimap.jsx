import React, { useRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';

const LINE_COLOR = '#e04b4b'; // Red for track path (matches theme)
const DOT_COLOR = '#3a8c5b'; // Green for player indicator (matches theme)
const BG_COLOR = '#e9e2d0'; // Match stats column bg
const BUILDING_COLOR = '#d4ccb8'; // Slightly darker shade for buildings
const CHECKPOINT_MARKER_COLOR = '#ffffff'; // White marker
const CHECKPOINT_TEXT_COLOR = '#333333'; // Dark text
const DOT_SIZE = 5; // Size of the indicator dot
const CHECKPOINT_MARKER_SIZE = 4; // Size of checkpoint dots

function Minimap({ trackPoints, currentProgress, buildingData, checkpointProgressPoints, size = 200 }) { // Add checkpointProgressPoints prop
  const canvasRef = useRef(null);
  const trackCurve = useMemo(() => {
    if (!trackPoints || trackPoints.length < 2) return null;
    // Create curve for calculating indicator position accurately
    return new THREE.CatmullRomCurve3(
      trackPoints.map(p => new THREE.Vector3(p.x, p.y, p.z))
    );
  }, [trackPoints]);

  useEffect(() => {
    if (!trackCurve || !canvasRef.current) return;

    console.log("[Minimap] Received checkpointProgressPoints:", checkpointProgressPoints); // Keep debug log

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    // --- High-DPI Canvas Setup ---
    const dpr = window.devicePixelRatio || 1;
    const logicalWidth = size;
    const logicalHeight = size;

    canvas.width = logicalWidth * dpr;
    canvas.height = logicalHeight * dpr;
    canvas.style.width = `${logicalWidth}px`;
    canvas.style.height = `${logicalHeight}px`;

    // Scale the context to account for DPR
    ctx.scale(dpr, dpr);
    // --- End High-DPI Setup ---

    // Now use logicalWidth/Height for calculations
    const width = logicalWidth; 
    const height = logicalHeight;

    // 1. Calculate Bounds (using track points only is fine for now, 
    //    buildings are expected to be near the track)
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    trackPoints.forEach(p => {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z);
      maxZ = Math.max(maxZ, p.z);
    });

    const worldWidth = maxX - minX;
    const worldHeight = maxZ - minZ;

    // Include building bounds if needed, though it might zoom out too much.
    // For now, let's assume buildings are clustered near the track.
    // if (buildingData) {
    //   buildingData.forEach(building => {
    //     building.forEach(corner => {
    //       minX = Math.min(minX, corner.x);
    //       maxX = Math.max(maxX, corner.x);
    //       minZ = Math.min(minZ, corner.z);
    //       maxZ = Math.max(maxZ, corner.z);
    //     });
    //   });
    //   worldWidth = maxX - minX;
    //   worldHeight = maxZ - minZ;
    // }

    if (worldWidth <= 0 || worldHeight <= 0) return; // Avoid division by zero

    // 2. Calculate Scale & Offset (with padding)
    const padding = 15;
    const effectiveWidth = width - 2 * padding;
    const effectiveHeight = height - 2 * padding;

    const scaleX = effectiveWidth / worldWidth;
    const scaleZ = effectiveHeight / worldHeight;
    const scale = Math.min(scaleX, scaleZ);

    // Center the drawing
    const offsetX = padding + (effectiveWidth - worldWidth * scale) / 2 - minX * scale;
    const offsetY = padding + (effectiveHeight - worldHeight * scale) / 2 - minZ * scale;

    // 3. Transform function
    const worldToCanvas = (worldX, worldZ) => ({
      x: offsetX + worldX * scale,
      y: offsetY + worldZ * scale
    });

    // 4. Draw
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, width, height);

    // Draw Buildings (Before Track)
    if (buildingData) {
      ctx.fillStyle = BUILDING_COLOR;
      ctx.strokeStyle = BUILDING_COLOR; // Keep outline same as fill for simplicity
      ctx.lineWidth = 1;
      buildingData.forEach(building => { // Iterate through building objects
        // Access the corners property which should be the array
        const buildingCorners = building.corners;
        if (!buildingCorners || buildingCorners.length < 3) return; // Check if corners exist and have enough points

        ctx.beginPath();
        buildingCorners.forEach((corner, index) => { // Iterate through the corners array
          const canvasPos = worldToCanvas(corner.x, corner.z);
          if (index === 0) {
            ctx.moveTo(canvasPos.x, canvasPos.y);
          } else {
            ctx.lineTo(canvasPos.x, canvasPos.y);
          }
        });
        ctx.closePath(); // Close the polygon shape
        ctx.fill();
        // ctx.stroke(); // Optional: Draw outline if desired
      });
    }
    
    // Draw Track Path (On Top of Buildings)
    ctx.strokeStyle = LINE_COLOR;
    ctx.lineWidth = 2;
    ctx.beginPath();
    trackPoints.forEach((p, index) => {
      const canvasPos = worldToCanvas(p.x, p.z);
      if (index === 0) {
        ctx.moveTo(canvasPos.x, canvasPos.y);
      } else {
        ctx.lineTo(canvasPos.x, canvasPos.y);
      }
    });
    ctx.stroke();

    // Draw Checkpoints Markers & Text
    if (checkpointProgressPoints && checkpointProgressPoints.length > 0) {
      ctx.fillStyle = CHECKPOINT_MARKER_COLOR;
      ctx.strokeStyle = CHECKPOINT_TEXT_COLOR; // Outline for marker
      ctx.lineWidth = 0.5; // Keep thin line for marker outline
      ctx.font = 'bold 9px sans-serif'; // Slightly smaller font might fit better
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      checkpointProgressPoints.forEach((progress, index) => {
        const position3D = trackCurve.getPointAt(progress);
        const positionCanvas = worldToCanvas(position3D.x, position3D.z);
        const label = (index === 0) ? 'Start' : `${index + 1}`;
        // --- DEBUG LOGGING --- 
        console.log(`[Minimap] Drawing Checkpoint ${index}: Progress=${progress.toFixed(4)}, Pos3D=(${position3D.x.toFixed(1)}, ${position3D.z.toFixed(1)}), PosCanvas=(${positionCanvas.x.toFixed(1)}, ${positionCanvas.y.toFixed(1)}), Label=${label}`);
        // --- END DEBUG --- 

        // Draw marker circle
        ctx.beginPath();
        // Round canvas coordinates for crisp drawing
        const markerX = Math.round(positionCanvas.x);
        const markerY = Math.round(positionCanvas.y);
        ctx.arc(markerX, markerY, CHECKPOINT_MARKER_SIZE / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Draw text label slightly above the marker
        ctx.fillStyle = CHECKPOINT_TEXT_COLOR;
        // Use rounded coordinates for text placement
        ctx.fillText(label, markerX, markerY - CHECKPOINT_MARKER_SIZE / 2 - 2); 
      });
    }

    // Draw Indicator Dot (On Top)
    if (currentProgress >= 0 && currentProgress <= 1) {
      const indicatorPos3D = trackCurve.getPointAt(currentProgress);
      const indicatorPosCanvas = worldToCanvas(indicatorPos3D.x, indicatorPos3D.z);
      ctx.fillStyle = DOT_COLOR;
      ctx.beginPath();
      // Round coordinates for crisp drawing
      ctx.arc(Math.round(indicatorPosCanvas.x), Math.round(indicatorPosCanvas.y), DOT_SIZE / 2, 0, Math.PI * 2);
      ctx.fill();
    }

  }, [trackPoints, trackCurve, currentProgress, size, buildingData, checkpointProgressPoints]); // Add checkpointProgressPoints dependency

  return (
    <canvas 
      ref={canvasRef} 
      // width/height attributes are set dynamically in useEffect
      // style width/height are also set dynamically in useEffect
      style={{ border: '1px solid #d4ccb8', borderRadius: '4px' }} // Keep styling
    />
  );
}

export default Minimap; 