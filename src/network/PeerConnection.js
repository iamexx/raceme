/**
 * PeerConnection
 * WebRTC peer-to-peer connection for vehicle state synchronization
 */

import { NETWORK_CONFIG } from '../game/GameConfig.js';

export class PeerConnection {
  constructor(playerId, isInitiator = false) {
    this.playerId = playerId;
    this.isInitiator = isInitiator;
    this.config = NETWORK_CONFIG;
    
    // WebRTC components
    this.peerConnection = null;
    this.dataChannel = null;
    
    // Connection state
    this.isConnected = false;
    this.isConnecting = false;
    this.connectionTimeout = null;
    
    // Event listeners
    this.connectionListeners = [];
    this.dataListeners = [];
    this.errorListeners = [];
    
    console.log(`[PeerConnection] Created for player ${playerId}, initiator: ${isInitiator}`);
  }

  /**
   * Initialize WebRTC connection
   * @param {Object} iceServers - ICE servers configuration
   */
  async initialize(iceServers = []) {
    try {
      // Create RTCPeerConnection
      this.peerConnection = new RTCPeerConnection({
        iceServers: iceServers.length > 0 ? iceServers : [
          { urls: 'stun:stun.l.google.com:19302' }
        ]
      });
      
      // Set up event listeners
      this.setupConnectionListeners();
      
      // Create data channel if initiator
      if (this.isInitiator) {
        this.dataChannel = this.peerConnection.createDataChannel('vehicleState', {
          ordered: true
        });
        this.setupDataChannelListeners();
      }
      
      console.log(`[PeerConnection] Initialized for player ${this.playerId}`);
      
    } catch (error) {
      console.error(`[PeerConnection] Failed to initialize for player ${this.playerId}:`, error);
      throw error;
    }
  }

  /**
   * Set up connection event listeners
   */
  setupConnectionListeners() {
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.handleICECandidate(event.candidate);
      }
    };
    
    this.peerConnection.onconnectionstatechange = () => {
      const state = this.peerConnection.connectionState;
      console.log(`[PeerConnection] Connection state changed: ${state}`);
      
      if (state === 'connected') {
        this.isConnected = true;
        this.isConnecting = false;
        this.clearConnectionTimeout();
        this.notifyConnectionListeners('connected');
      } else if (state === 'disconnected' || state === 'failed') {
        this.isConnected = false;
        this.isConnecting = false;
        this.clearConnectionTimeout();
        this.notifyConnectionListeners('disconnected');
      }
    };
    
    this.peerConnection.ondatachannel = (event) => {
      if (!this.isInitiator) {
        this.dataChannel = event.channel;
        this.setupDataChannelListeners();
      }
    };
  }

  /**
   * Set up data channel event listeners
   */
  setupDataChannelListeners() {
    if (!this.dataChannel) return;
    
    this.dataChannel.onopen = () => {
      console.log(`[PeerConnection] Data channel opened for player ${this.playerId}`);
    };
    
    this.dataChannel.onclose = () => {
      console.log(`[PeerConnection] Data channel closed for player ${this.playerId}`);
    };
    
    this.dataChannel.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.handleDataReceived(data);
      } catch (error) {
        console.error(`[PeerConnection] Failed to parse data from player ${this.playerId}:`, error);
      }
    };
  }

  /**
   * Start connection process
   * @param {Object} offer - SDP offer (if not initiator)
   */
  async connect(offer = null) {
    if (this.isConnecting || this.isConnected) {
      console.warn(`[PeerConnection] Already connecting/connected for player ${this.playerId}`);
      return;
    }

    this.isConnecting = true;
    this.setConnectionTimeout();
    
    try {
      if (this.isInitiator) {
        // Create offer
        const localOffer = await this.peerConnection.createOffer();
        await this.peerConnection.setLocalDescription(localOffer);
        return localOffer;
      } else if (offer) {
        // Set remote offer and create answer
        await this.peerConnection.setRemoteDescription(offer);
        const answer = await this.peerConnection.createAnswer();
        await this.peerConnection.setLocalDescription(answer);
        return answer;
      } else {
        throw new Error('Offer required for non-initiator connection');
      }
    } catch (error) {
      this.isConnecting = false;
      this.clearConnectionTimeout();
      console.error(`[PeerConnection] Connection failed for player ${this.playerId}:`, error);
      throw error;
    }
  }

  /**
   * Handle ICE candidate
   * @param {RTCIceCandidate} candidate - ICE candidate
   */
  async handleICECandidate(candidate) {
    // This would typically be sent through the signaling server
    console.log(`[PeerConnection] ICE candidate for player ${this.playerId}:`, candidate);
  }

  /**
   * Add ICE candidate
   * @param {RTCIceCandidate} candidate - ICE candidate to add
   */
  async addICECandidate(candidate) {
    if (this.peerConnection) {
      await this.peerConnection.addIceCandidate(candidate);
    }
  }

  /**
   * Set remote description
   * @param {RTCSessionDescription} description - Remote description
   */
  async setRemoteDescription(description) {
    if (this.peerConnection) {
      await this.peerConnection.setRemoteDescription(description);
    }
  }

  /**
   * Send data through data channel
   * @param {Object} data - Data to send
   */
  sendData(data) {
    if (this.dataChannel && this.dataChannel.readyState === 'open') {
      try {
        this.dataChannel.send(JSON.stringify(data));
      } catch (error) {
        console.error(`[PeerConnection] Failed to send data to player ${this.playerId}:`, error);
      }
    }
  }

  /**
   * Handle received data
   * @param {Object} data - Received data
   */
  handleDataReceived(data) {
    this.notifyDataListeners(data);
  }

  /**
   * Set connection timeout
   */
  setConnectionTimeout() {
    this.connectionTimeout = setTimeout(() => {
      if (this.isConnecting) {
        console.error(`[PeerConnection] Connection timeout for player ${this.playerId}`);
        this.isConnecting = false;
        this.notifyErrorListeners(new Error('Connection timeout'));
      }
    }, this.config.CONNECTION_TIMEOUT);
  }

  /**
   * Clear connection timeout
   */
  clearConnectionTimeout() {
    if (this.connectionTimeout) {
      clearTimeout(this.connectionTimeout);
      this.connectionTimeout = null;
    }
  }

  /**
   * Check if connected
   * @returns {boolean} Whether connected
   */
  isConnectedToPeer() {
    return this.isConnected;
  }

  /**
   * Check if connecting
   * @returns {boolean} Whether connecting
   */
  isConnectingToPeer() {
    return this.isConnecting;
  }

  /**
   * Get player ID
   * @returns {string} Player ID
   */
  getPlayerId() {
    return this.playerId;
  }

  /**
   * Add connection listener
   * @param {Function} listener - Connection listener
   */
  addConnectionListener(listener) {
    this.connectionListeners.push(listener);
  }

  /**
   * Add data listener
   * @param {Function} listener - Data listener
   */
  addDataListener(listener) {
    this.dataListeners.push(listener);
  }

  /**
   * Add error listener
   * @param {Function} listener - Error listener
   */
  addErrorListener(listener) {
    this.errorListeners.push(listener);
  }

  /**
   * Notify connection listeners
   * @param {string} event - Connection event
   */
  notifyConnectionListeners(event) {
    this.connectionListeners.forEach(listener => {
      try {
        listener(event, this.playerId);
      } catch (error) {
        console.error('[PeerConnection] Connection listener error:', error);
      }
    });
  }

  /**
   * Notify data listeners
   * @param {Object} data - Received data
   */
  notifyDataListeners(data) {
    this.dataListeners.forEach(listener => {
      try {
        listener(data, this.playerId);
      } catch (error) {
        console.error('[PeerConnection] Data listener error:', error);
      }
    });
  }

  /**
   * Notify error listeners
   * @param {Error} error - Error object
   */
  notifyErrorListeners(error) {
    this.errorListeners.forEach(listener => {
      try {
        listener(error, this.playerId);
      } catch (listenerError) {
        console.error('[PeerConnection] Error listener error:', listenerError);
      }
    });
  }

  /**
   * Close connection
   */
  close() {
    this.clearConnectionTimeout();
    
    if (this.dataChannel) {
      this.dataChannel.close();
      this.dataChannel = null;
    }
    
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }
    
    this.isConnected = false;
    this.isConnecting = false;
    
    console.log(`[PeerConnection] Closed connection for player ${this.playerId}`);
  }

  /**
   * Clean up
   */
  dispose() {
    this.close();
    
    this.connectionListeners = [];
    this.dataListeners = [];
    this.errorListeners = [];
    
    console.log(`[PeerConnection] Disposed for player ${this.playerId}`);
  }
}
