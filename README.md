# 🏎️ RaceMe - Real-World Racing Game

A web-based multiplayer racing game where players race on real-world tracks generated from OpenStreetMap data. Built with Three.js, React, and WebRTC for seamless multiplayer experiences.

![RaceMe Preview](https://img.shields.io/badge/Status-In%20Development-yellow)
![React](https://img.shields.io/badge/React-19.0.0-blue)
![Three.js](https://img.shields.io/badge/Three.js-0.176.0-green)
![WebRTC](https://img.shields.io/badge/WebRTC-P2P%20Multiplayer-orange)

## 🎮 Features

### 🗺️ Real-World Track Generation
- **OpenStreetMap Integration**: Generate racing tracks from real-world road networks
- **Smart Pathfinding**: Dijkstra algorithm finds optimal racing routes
- **Circuit & Point-to-Point**: Support for both racing formats
- **Custom Track Creation**: Define your own track points on the map
- **Enhanced Map Data**: POIs, vegetation, landmarks, and water features

### 🚗 Advanced Physics
- **Cannon.js Physics**: Realistic vehicle dynamics with raycast vehicles
- **Collision Detection**: Track boundaries and vehicle-to-vehicle collisions
- **Realistic Handling**: Acceleration, braking, steering, and momentum
- **Fixed Timestep Physics**: Consistent 60 FPS physics simulation

### 🌐 Multiplayer Architecture
- **WebRTC Peer-to-Peer**: Direct player-to-player communication
- **Colyseus Signaling**: Robust room management and connection handling
- **State Synchronization**: Smooth interpolation of remote player positions
- **Single-Player Toggle**: Easy testing and development mode

### 🎨 Rich 3D Environment
- **Realistic Buildings**: 3D structures based on actual map data
- **Points of Interest**: Churches, schools, restaurants, banks with distinct visuals
- **Vegetation**: Parks, gardens, and natural areas
- **Dynamic Lighting**: Day/night cycles with realistic shadows
- **Cinematic Camera**: Overflight previews and chase camera

### 🎯 Game Features
- **Checkpoint System**: Progress tracking and lap completion
- **Loading Screens**: Beautiful animated loading with progress tracking
- **Responsive UI**: Modern interface with real-time map integration
- **Track Preview**: Cinematic overflight animations before races
- **Minimap**: Real-time track overview during races

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/raceme.git
cd raceme
```

2. **Install client dependencies**
```bash
npm install
```

3. **Install server dependencies**
```bash
cd server
npm install
cd ..
```

4. **Start the development servers**

Terminal 1 (Client):
```bash
npm run dev
```

Terminal 2 (Server):
```bash
cd server
npm run dev
```

5. **Open your browser**
Navigate to `http://localhost:5173`

## 🏗️ Architecture

### Client-Side Architecture

```
src/
├── game/                    # Core game systems
│   ├── GameStateManager.js  # Central state management
│   ├── GameLoop.js          # Main update loop
│   └── GameConfig.js        # Configuration
├── physics/                 # Physics simulation
│   ├── PhysicsWorld.js      # Cannon.js world wrapper
│   ├── VehiclePhysics.js    # Vehicle physics
│   └── TrackCollider.js     # Track collision
├── network/                 # Multiplayer networking
│   ├── NetworkManager.js    # Network mode switching
│   ├── PeerConnection.js    # WebRTC connections
│   └── StateSync.js         # State interpolation
├── vehicles/                # Vehicle system
│   ├── VehicleController.js # Input handling
│   └── VehicleRenderer.js   # 3D rendering
├── camera/                  # Camera system
│   └── ChaseCamera.js       # Chase camera logic
├── threejs/                 # 3D components
│   ├── Track.jsx            # Track rendering
│   └── EnvironmentRenderer.jsx # Buildings & POIs
└── components/              # UI components
    ├── MapDisplay.jsx        # Leaflet map
    └── LoadingScreen.jsx     # Loading animations
```

### Server-Side Architecture

```
server/
├── src/
│   ├── rooms/               # Colyseus rooms
│   │   ├── LobbyRoom.ts     # Matchmaking
│   │   ├── RaceSignalingRoom.ts # WebRTC signaling
│   │   └── schema/          # Data schemas
│   ├── routes/              # API routes
│   │   ├── osmRoutes.js     # OpenStreetMap API
│   │   └── enhancedOsmRoutes.js # Enhanced map data
│   └── index.ts            # Server entry point
```

## 🎮 How to Play

### 1. Choose Your Location
- Search for any location worldwide using the search bar
- The map will load with real-world road networks
- Select your racing area

### 2. Define Your Track
- **Circuit Mode**: Click 4 points to create a racing circuit
- **Point-to-Point**: Click 2 points for a straight race
- **Custom Track**: Manually place track points for unique routes

### 3. Generate & Preview
- Click "Finalize & Preview" to generate your track
- Watch the cinematic overflight animation
- Explore the 3D environment with real landmarks

### 4. Start Racing
- Click "Start Race!" to begin
- Use WASD or arrow keys to control your vehicle
- Complete laps and checkpoints to win

## 🛠️ Development

### Game Configuration

Toggle between single-player and multiplayer modes in `src/game/GameConfig.js`:

```javascript
export const MULTIPLAYER_ENABLED = false; // Set to true for multiplayer
```

### Physics System

The game uses a fixed timestep physics system (60 FPS) with Cannon.js:

```javascript
// Fixed timestep ensures consistent physics
const PHYSICS_TIMESTEP = 1/60;
physicsWorld.step(PHYSICS_TIMESTEP);
```

### Networking

**Single-Player Mode:**
- Pure local physics simulation
- No network overhead
- Perfect for testing and development

**Multiplayer Mode:**
- WebRTC peer-to-peer connections
- Colyseus handles signaling and room management
- Client-side prediction with state synchronization

### Adding New Features

1. **New Vehicle Types**: Extend `VehiclePhysics.js`
2. **Custom Tracks**: Modify `utils/trackUtils.js`
3. **UI Components**: Add to `components/` directory
4. **3D Objects**: Extend `EnvironmentRenderer.jsx`

## 📊 Technical Specifications

### Performance
- **Physics**: 60 FPS fixed timestep
- **Rendering**: Variable framerate (requestAnimationFrame)
- **Network**: 20 Hz state synchronization
- **Memory**: Optimized for web browsers

### Browser Support
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

### Dependencies
- **Frontend**: React 19, Three.js 0.176, Cannon.js 0.20
- **Backend**: Node.js, Express, Colyseus
- **Maps**: Leaflet, OpenStreetMap API
- **Networking**: WebRTC, WebSocket

## 🗺️ Map Data Integration

### OpenStreetMap Features
- **Road Networks**: Primary, secondary, residential roads
- **Buildings**: 3D structures with realistic heights
- **Points of Interest**: Churches, schools, restaurants, banks
- **Vegetation**: Parks, gardens, forests
- **Water Features**: Rivers, lakes, streams
- **Land Use**: Residential, commercial, industrial areas

### Enhanced Data Types
- **Religious POIs**: Churches, temples, mosques
- **Educational**: Schools, universities, libraries
- **Commercial**: Restaurants, banks, shops
- **Recreation**: Parks, playgrounds, sports facilities
- **Transportation**: Bus stops, train stations, parking

## 🎨 Visual Features

### 3D Environment
- **Realistic Buildings**: Based on actual map data
- **Dynamic Lighting**: Day/night cycles
- **Particle Effects**: Dust, tire trails
- **Shadows**: Real-time shadow mapping
- **Textures**: Asphalt roads, grass, water

### Camera System
- **Chase Camera**: Smooth following with configurable distance
- **Overflight Camera**: Cinematic track previews
- **Free Camera**: Manual camera control
- **Minimap**: Top-down track overview

## 🚀 Deployment

### Production Build
```bash
npm run build
cd server
npm run build
```

### Environment Variables
```bash
# Client (.env)
VITE_API_URL=http://localhost:2567

# Server
PORT=2567
NODE_ENV=production
```

### Docker Deployment
```dockerfile
# Client
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build

# Server
FROM node:18-alpine
WORKDIR /app
COPY server/package*.json ./
RUN npm ci --only=production
COPY server/ .
RUN npm run build
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines
- Follow the existing code structure
- Add tests for new features
- Update documentation
- Ensure cross-browser compatibility

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **OpenStreetMap** for providing free map data
- **Three.js** community for 3D graphics
- **Cannon.js** for physics simulation
- **Colyseus** for multiplayer networking
- **Leaflet** for map integration

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/raceme/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/raceme/discussions)
- **Documentation**: [Wiki](https://github.com/yourusername/raceme/wiki)

## 🗺️ Roadmap

### Phase 1: Core Features ✅
- [x] Real-world track generation
- [x] Physics simulation
- [x] 3D environment rendering
- [x] Single-player mode

### Phase 2: Multiplayer 🚧
- [x] WebRTC peer-to-peer networking
- [x] Colyseus signaling server
- [x] State synchronization
- [ ] Lobby system
- [ ] Matchmaking

### Phase 3: Enhanced Features 📋
- [ ] Power-ups and boosts
- [ ] Custom car skins
- [ ] Leaderboards and rankings
- [ ] Replay system
- [ ] Mobile support

### Phase 4: Advanced Features 🔮
- [ ] AI opponents
- [ ] Tournament mode
- [ ] Track editor
- [ ] VR support
- [ ] Cloud saves

---

**Built with ❤️ for the racing game community**

*Race on real roads, compete with friends, and experience the thrill of racing in your own neighborhood!*