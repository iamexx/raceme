# Racing Game Refactor - Implementation Guide

## Overview
The racing game has been completely refactored to use a modern, decoupled architecture with WebRTC peer-to-peer multiplayer and improved physics systems.

## New Architecture

### Core Systems
- **GameStateManager**: Central state controller for single-player/multiplayer modes
- **PhysicsWorld**: Standalone Cannon.js physics with fixed timestep
- **GameLoop**: Separated physics (60 FPS) and rendering (variable FPS)
- **NetworkManager**: WebRTC P2P with Colyseus signaling
- **VehiclePhysics**: Pure physics vehicle (no Three.js dependencies)
- **VehicleRenderer**: Three.js visual representation
- **ChaseCamera**: Standalone camera controller

### File Structure
```
src/
├── game/
│   ├── GameConfig.js          # Configuration constants
│   ├── GameStateManager.js    # Central state controller
│   └── GameLoop.js            # Main update loop
├── physics/
│   ├── PhysicsWorld.js        # Cannon.js world wrapper
│   ├── VehiclePhysics.js      # Pure physics vehicle
│   ├── TrackCollider.js       # Track collision mesh
│   └── CollisionGroups.js     # Collision filtering
├── vehicles/
│   ├── VehicleRenderer.js     # Three.js visual vehicle
│   └── VehicleController.js  # Input handler
├── camera/
│   └── ChaseCamera.js         # Camera controller
├── network/
│   ├── NetworkManager.js      # Mode switching
│   ├── PeerConnection.js      # WebRTC P2P
│   ├── ColyseusClient.js      # Signaling client
│   └── StateSync.js           # Interpolation
└── AppNew.jsx                 # New integrated app
```

## Key Features

### 1. Single-Player/Multiplayer Toggle
```javascript
// In src/game/GameConfig.js
export const MULTIPLAYER_ENABLED = false; // Set to true for multiplayer
```

### 2. Fixed Timestep Physics
- Physics runs at 60 FPS regardless of render framerate
- Smooth, consistent vehicle behavior
- Following Sketchbook patterns

### 3. WebRTC Peer-to-Peer
- Direct player-to-player connections
- Colyseus handles signaling only
- 20Hz state synchronization
- Interpolated smooth movement

### 4. Decoupled Architecture
- Physics separate from rendering
- Network separate from game logic
- Easy to test and maintain

## Usage

### Single-Player Mode (Default)
1. Set `MULTIPLAYER_ENABLED = false` in `GameConfig.js`
2. Use `AppNew.jsx` instead of `App.jsx`
3. All existing functionality works locally

### Multiplayer Mode
1. Set `MULTIPLAYER_ENABLED = true` in `GameConfig.js`
2. Start the server: `cd server && npm run dev`
3. Start the client: `npm run dev`
4. Players can create/join race rooms

## Migration Steps

### Phase 1: Test Single-Player
1. Replace `App.jsx` import with `AppNew.jsx` in `main.jsx`
2. Verify all track generation and racing works
3. Test physics and camera systems

### Phase 2: Enable Multiplayer
1. Set `MULTIPLAYER_ENABLED = true`
2. Start server and test with multiple browser windows
3. Verify WebRTC connections and state sync

### Phase 3: UI Integration
1. Add multiplayer lobby UI
2. Add network status indicators
3. Add player list and ready status

## Server Setup

### Install Dependencies
```bash
cd server
npm install
```

### Start Development Server
```bash
npm run dev
```

### Production Build
```bash
npm run build
npm start
```

## Client Setup

### Install Dependencies
```bash
npm install
```

### Start Development Server
```bash
npm run dev
```

## Configuration

### Game Settings
Edit `src/game/GameConfig.js`:
- `MULTIPLAYER_ENABLED`: Enable/disable multiplayer
- `PHYSICS_CONFIG`: Physics timestep and settings
- `VEHICLE_CONFIG`: Car physics parameters
- `CAMERA_CONFIG`: Camera behavior
- `NETWORK_CONFIG`: Network settings

### Server Settings
Edit `server/src/index.ts`:
- Port configuration
- Room settings
- CORS settings

## Testing

### Single-Player Testing
1. Verify track generation works
2. Test vehicle physics and controls
3. Check camera following
4. Test day/night cycle

### Multiplayer Testing
1. Open two browser windows
2. Create/join race room
3. Verify WebRTC connection
4. Test state synchronization
5. Check interpolation smoothness

## Benefits

1. **Scalable**: P2P means no server physics simulation
2. **Testable**: Single-player mode for rapid iteration
3. **Maintainable**: Clean separation of concerns
4. **Performant**: Fixed timestep physics, optimized rendering
5. **Flexible**: Easy to add new features

## Troubleshooting

### Common Issues

1. **Physics not working**: Check PhysicsWorld is started
2. **Camera not following**: Verify ChaseCamera target is set
3. **Multiplayer not connecting**: Check server is running
4. **State sync issues**: Verify WebRTC connections

### Debug Mode
Set `DEBUG_CONFIG.SHOW_PHYSICS_DEBUG = true` for physics visualization.

## Next Steps

1. Add lobby UI components
2. Implement lap tracking
3. Add checkpoint system
4. Create race results screen
5. Add sound effects
6. Optimize for mobile
