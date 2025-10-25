import * as THREE from 'three';

class OverflightCamera {
    constructor(threeCamera, trackPoints) {
        this.threeCamera = threeCamera;
        this.trackPoints = trackPoints;
        this.isAnimating = false;
        this.isLooping = false;
        this.animationDuration = 22500; // 22.5 seconds (50% slower than 15s)
        this.startTime = 0;
        this.currentProgress = 0;
        this.lastUpdateTime = 0;
        this.updateInterval = 16; // ~60 FPS for smooth updates
        
        // Speed variation settings
        this.speedVariation = {
            min: 0.75, // 75% speed
            max: 1.0,  // 100% speed
            frequency: 0.3 // How often speed changes (lower = more frequent)
        };
        
        // Camera path settings - more cinematic
        this.heightOffset = 35; // Higher for better overview
        this.distanceOffset = 25; // Further back for smoother following
        this.lookAheadDistance = 8; // Look further ahead
        
        // Animation curve for smooth movement
        this.animationCurve = new THREE.CatmullRomCurve3();
        this.setupCameraPath();
    }

    setupCameraPath() {
        if (!this.trackPoints || this.trackPoints.length < 2) return;
        
        // Create a smooth curve following the track
        const trackCurve = new THREE.CatmullRomCurve3(this.trackPoints, true, 'catmullrom', 0.3);
        
        // Generate camera positions along the track - much more points for smoother path
        const cameraPositions = [];
        const numPoints = Math.max(200, this.trackPoints.length * 8); // Much more points for smoothness
        
        for (let i = 0; i <= numPoints; i++) {
            const t = i / numPoints;
            const trackPoint = trackCurve.getPoint(t);
            const tangent = trackCurve.getTangent(t);
            
            // Calculate camera position (behind and above track point)
            const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
            const up = new THREE.Vector3(0, 1, 0);
            
            // Add some variation to camera height for more cinematic feel
            const heightVariation = Math.sin(t * Math.PI * 4) * 5; // Gentle height variation
            const finalHeight = this.heightOffset + heightVariation;
            
            // Position camera behind the track point with smooth offset
            const cameraPosition = new THREE.Vector3()
                .copy(trackPoint)
                .add(new THREE.Vector3().copy(tangent).multiplyScalar(-this.distanceOffset))
                .add(new THREE.Vector3().copy(up).multiplyScalar(finalHeight))
                .add(new THREE.Vector3().copy(right).multiplyScalar(Math.sin(t * Math.PI * 2) * 3)); // Gentle side movement
            
            cameraPositions.push(cameraPosition);
        }
        
        // Create ultra-smooth camera path with higher tension for smoother curves
        this.animationCurve = new THREE.CatmullRomCurve3(cameraPositions, true, 'catmullrom', 0.1);
    }

    start() {
        if (!this.trackPoints || this.trackPoints.length < 2) {
            console.warn('[OverflightCamera] No track points available for animation');
            return;
        }
        
        this.isAnimating = true;
        this.startTime = performance.now();
        this.currentProgress = 0;
        
        console.log('[OverflightCamera] Starting overflight animation');
    }

    startLoop() {
        if (!this.trackPoints || this.trackPoints.length < 2) {
            console.warn('[OverflightCamera] No track points available for animation');
            return;
        }
        
        this.isAnimating = true;
        this.startTime = performance.now();
        this.currentProgress = 0;
        this.isLooping = true;
        
        console.log('[OverflightCamera] Starting looping overflight animation');
    }

    stop() {
        this.isAnimating = false;
        this.isLooping = false;
        console.log('[OverflightCamera] Stopped overflight animation');
    }

    update() {
        if (!this.isAnimating || !this.animationCurve) return;
        
        const currentTime = performance.now();
        
        // Frame rate limiting for smoother updates
        if (currentTime - this.lastUpdateTime < this.updateInterval) {
            return;
        }
        this.lastUpdateTime = currentTime;
        
        const elapsed = currentTime - this.startTime;
        
        // Calculate speed variation based on progress
        const speedMultiplier = this.calculateSpeedVariation(this.currentProgress);
        const adjustedElapsed = elapsed * speedMultiplier;
        
        this.currentProgress = Math.min(adjustedElapsed / this.animationDuration, 1);
        
        // Much smoother easing function
        const easedProgress = this.easeInOutQuart(this.currentProgress);
        
        // Get camera position along the path
        const cameraPosition = this.animationCurve.getPoint(easedProgress);
        
        // Calculate look-at point (ahead on the track) with smoother look-ahead
        const lookAheadProgress = Math.min(easedProgress + 0.1, 1); // Fixed look-ahead distance
        const lookAtPoint = this.animationCurve.getPoint(lookAheadProgress);
        
        // Ultra-smooth camera position interpolation
        this.threeCamera.position.lerp(cameraPosition, 0.05); // Much smoother interpolation
        
        // Ultra-smooth look-at with lerp for cinematic camera movement
        const targetLookAt = lookAtPoint.clone();
        const currentLookAt = this.threeCamera.position.clone().add(this.threeCamera.getWorldDirection(new THREE.Vector3()).multiplyScalar(10));
        const smoothLookAt = currentLookAt.lerp(targetLookAt, 0.02); // Very smooth look-at
        this.threeCamera.lookAt(smoothLookAt);
        
        // Check if animation is complete
        if (this.currentProgress >= 1) {
            if (this.isLooping) {
                // Smooth restart for looping - fade out and in
                this.startTime = performance.now();
                this.currentProgress = 0;
                this.lastUpdateTime = 0; // Reset frame limiter
                console.log('[OverflightCamera] Restarting loop');
            } else {
                this.stop();
            }
        }
    }

    easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    easeInOutQuart(t) {
        return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
    }

    easeInOutSine(t) {
        return -(Math.cos(Math.PI * t) - 1) / 2;
    }

    calculateSpeedVariation(progress) {
        // Create smooth speed variation using multiple sine waves
        const wave1 = Math.sin(progress * Math.PI * 2 * this.speedVariation.frequency) * 0.5 + 0.5;
        const wave2 = Math.sin(progress * Math.PI * 4 * this.speedVariation.frequency * 0.7) * 0.3 + 0.7;
        const wave3 = Math.sin(progress * Math.PI * 6 * this.speedVariation.frequency * 0.5) * 0.2 + 0.8;
        
        // Combine waves for natural variation
        const combinedWave = (wave1 + wave2 + wave3) / 3;
        
        // Map to speed range (75% to 100%)
        const speedMultiplier = this.speedVariation.min + 
            (combinedWave * (this.speedVariation.max - this.speedVariation.min));
        
        return speedMultiplier;
    }

    getProgress() {
        return this.currentProgress;
    }

    isComplete() {
        return this.currentProgress >= 1;
    }

    updateTrackPoints(newTrackPoints) {
        this.trackPoints = newTrackPoints;
        this.setupCameraPath();
        console.log('[OverflightCamera] Updated track points and camera path');
    }
}

export default OverflightCamera;
