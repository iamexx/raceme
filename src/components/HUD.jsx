import React from 'react';

const HUD = ({ currentProgress, trackLength, trackType, currentSpeed }) => {
  // Format speed for display (mph like Mario Kart)
  const formattedSpeed = Math.round(currentSpeed * 2.237); // Convert m/s to mph

  // Format progress percentage
  const progressPercent = Math.round(currentProgress * 100);

  // Format track length
  const formattedLength = formatLength(trackLength);

  // Calculate completed distance
  const completedDistance = formatLength(trackLength * currentProgress);

  // Calculate lap number for circuit tracks (1/3, 2/3, etc.)
  const currentLap = trackType === 'circuit' ? Math.floor(currentProgress) + 1 : 1;
  const totalLaps = trackType === 'circuit' ? 3 : 1; // Assuming 3 laps for circuit tracks

  return (
    <div className="hud-container" style={styles.container}>
      {/* Mario Kart style layout */}
      <div style={styles.topRow}>
        {/* Lap Counter (Mario Kart style) */}
        {trackType === 'circuit' && (
          <div className="hud-lap" style={styles.lapContainer}>
            <div style={styles.lapText}>LAP</div>
            <div style={styles.lapValue}>{currentLap}/{totalLaps}</div>
          </div>
        )}

        {/* Timer (placeholder) */}
        <div className="hud-timer" style={styles.timerContainer}>
          <div style={styles.timerValue}>00:{Math.floor(currentProgress * 60).toString().padStart(2, '0')}</div>
        </div>
      </div>

      <div style={styles.bottomRow}>
        {/* Speed Display (Mario Kart style) */}
        <div className="hud-speed" style={styles.speedContainer}>
          <div style={styles.speedValue}>{formattedSpeed}</div>
          <div style={styles.speedUnit}>mph</div>
        </div>

        {/* Progress Bar (Mario Kart style) */}
        <div className="hud-progress" style={styles.progressContainer}>
          <div style={styles.progressBarOuter}>
            {/* Colored segments like Mario Kart */}
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                style={{
                  ...styles.progressSegment,
                  backgroundColor: getProgressColor(i),
                  opacity: i / 8 < currentProgress ? 1 : 0.3
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// Helper function to format track length
function formatLength(lengthInUnits) {
  // Assuming KM_TO_WORLD_SCALE was 2000
  const lengthInMeters = lengthInUnits / 2; // 2000 units per km -> 2 units per meter
  if (lengthInMeters < 1000) {
    return `${lengthInMeters.toFixed(0)} m`;
  }
  return `${(lengthInMeters / 1000).toFixed(2)} km`;
}

// Helper function to get Mario Kart style progress colors
function getProgressColor(index) {
  // Mario Kart style colors (green to red gradient)
  const colors = [
    '#00FFFF', // Cyan
    '#00FF00', // Green
    '#80FF00', // Lime
    '#FFFF00', // Yellow
    '#FFC000', // Orange
    '#FF8000', // Dark Orange
    '#FF4000', // Light Red
    '#FF0000'  // Red
  ];
  return colors[index % colors.length];
}

// Styles - Mario Kart inspired
const styles = {
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    padding: '20px',
    pointerEvents: 'none',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    fontFamily: '"Press Start 2P", "Courier New", monospace', // Pixel-style font
  },
  topRow: {
    display: 'flex',
    justifyContent: 'space-between',
    width: '100%',
    padding: '10px',
  },
  bottomRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    width: '100%',
    padding: '10px',
  },
  lapContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    color: 'yellow',
    padding: '10px 15px',
    borderRadius: '10px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    border: '2px solid yellow',
    textShadow: '2px 2px 0 #000',
  },
  lapText: {
    fontSize: '14px',
    fontWeight: 'bold',
  },
  lapValue: {
    fontSize: '24px',
    fontWeight: 'bold',
  },
  timerContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    color: 'white',
    padding: '10px 15px',
    borderRadius: '10px',
    border: '2px solid white',
    textShadow: '2px 2px 0 #000',
  },
  timerValue: {
    fontSize: '24px',
    fontWeight: 'bold',
  },
  speedContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    color: 'white',
    padding: '10px 15px',
    borderRadius: '10px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    border: '2px solid white',
    textShadow: '2px 2px 0 #000',
  },
  speedValue: {
    fontSize: '32px',
    fontWeight: 'bold',
    color: '#FFFF00', // Yellow like in Mario Kart
  },
  speedUnit: {
    fontSize: '14px',
  },
  progressContainer: {
    marginRight: '20px',
  },
  progressBarOuter: {
    display: 'flex',
    width: '200px',
    height: '20px',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: '10px',
    overflow: 'hidden',
    border: '2px solid white',
  },
  progressSegment: {
    flex: 1,
    height: '100%',
    margin: '0 1px',
    transition: 'opacity 0.3s ease',
  },
};

export default HUD;
