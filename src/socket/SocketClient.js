import io from 'socket.io-client';

class SocketClient {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
    this.userId = null;
    this.userRight = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 1000;
    this.genericEvents = new Set();
  }

  /**
   * Connect to socket server with user authentication
   */
  connect(userId, userRight) {
    if (!userId) {
      console.error('❌ Cannot connect: No user ID provided');
      return;
    }

    // Don't reconnect if already connected with same user
    if (this.socket?.connected && this.userId === userId) {
      console.log('✅ Already connected with same user');
      return;
    }

    // Disconnect existing connection
    if (this.socket) {
      this.disconnect();
    }

    // Store user info
    this.userId = userId;
    this.userRight = this.normalizeRight(userRight);

    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

    console.log(`🔌 Connecting to socket server: ${apiUrl}`, { userId, userRight: this.userRight });

    // Connect to socket server with better reconnection options
    this.socket = io(apiUrl, {
      reconnection: true,
      reconnectionAttempts: this.maxReconnectAttempts,
      reconnectionDelay: this.reconnectDelay,
      reconnectionDelayMax: 5000,
      randomizationFactor: 0.5,
      timeout: 20000,
      transports: ['websocket', 'polling'],
      forceNew: true,
    });

    this.setupEventListeners();
  }

  /**
   * Normalize right to string format
   */
  normalizeRight(right) {
    if (!right) return null;

    if (typeof right === 'string') {
      return right.trim();
    }

    if (Array.isArray(right) && right.length > 0) {
      const validRight = right.find((r) => r && typeof r === 'string');
      return validRight ? validRight.trim() : null;
    }

    return null;
  }

  /**
   * Setup all socket event listeners
   */
  setupEventListeners() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('✅ Socket connected successfully');
      this.isConnected = true;
      this.reconnectAttempts = 0;

      // Authenticate with user ID
      this.socket.emit('authenticate', this.userId);

      // Join role-based room
      this.joinRoleRoom();

      // Request unread notifications
      this.requestUnreadNotifications();

      // Notify listeners
      this.notifyListeners('connect', {
        userId: this.userId,
        right: this.userRight,
      });
    });

    // Listen for notifications
    this.socket.on('notification', (notification) => {
      console.log('📨 New notification received:', notification);

      // Check if user should see this notification
      if (this.shouldShowNotification(notification)) {
        this.notifyListeners('notification', notification);
        this.showBrowserNotification(notification);
      }
    });

    // Listen for unread notifications batch
    this.socket.on('unread-notifications', (notifications) => {
      console.log(`📚 Received ${notifications.length} unread notifications`);
      this.notifyListeners('unread-notifications', notifications);
    });

    // Listen for unread count updates
    this.socket.on('unread-count', (count) => {
      console.log(`🔔 Unread count updated: ${count}`);
      this.notifyListeners('unread-count', count);
    });

    this.socket.on('disconnect', (reason) => {
      console.log(`❌ Socket disconnected: ${reason}`);
      this.isConnected = false;
      this.notifyListeners('disconnect', { reason });
    });

    this.socket.on('connect_error', (error) => {
      console.error('❌ Socket connection error:', error);
      this.reconnectAttempts++;
      this.notifyListeners('connect_error', {
        error,
        attempt: this.reconnectAttempts,
      });
    });

    this.socket.on('error', (error) => {
      console.error('❌ Socket error:', error);
      this.notifyListeners('error', error);
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log(`🔄 Socket reconnected after ${attemptNumber} attempts`);
      this.isConnected = true;
      this.reconnectAttempts = 0;

      // Re-authenticate and re-join rooms
      if (this.userId) {
        this.socket.emit('authenticate', this.userId);
        this.joinRoleRoom();
        this.requestUnreadNotifications();
      }

      this.notifyListeners('reconnect', { attemptNumber });
    });

    this.socket.on('reconnect_attempt', (attemptNumber) => {
      console.log(`🔄 Reconnection attempt ${attemptNumber}/${this.maxReconnectAttempts}`);
    });

    this.socket.on('reconnect_failed', () => {
      console.error('❌ Reconnection failed after maximum attempts');
      this.notifyListeners('reconnect_failed');
    });

    // Re-bind any generic events (see `on`) registered before this socket existed
    this.genericEvents.forEach((event) => {
      this.socket.on(event, (data) => this.notifyListeners(event, data));
    });
  }

  /**
   * Request unread notifications from server
   */
  requestUnreadNotifications() {
    if (this.socket && this.isConnected) {
      this.socket.emit('request-unread-notifications', this.userId);
    }
  }

  /**
   * Join role-based room
   */
  joinRoleRoom() {
    if (!this.socket || !this.userRight) {
      return;
    }

    // Join room for user's specific right
    console.log(`🏠 Joining role room: role-${this.userRight}`);
    this.socket.emit('join-role-room', this.userRight);

    // Also join the 'ALL' room if user has ALL right
    if (this.userRight === 'ALL') {
      this.socket.emit('join-role-room', 'ALL');
    }
  }

  /**
   * Check if user should see this notification
   */
  shouldShowNotification(notification) {
    // If notification is directly for this user
    if (notification.recipient_id === this.userId) {
      return true;
    }

    // Parse targetRoles
    let targetRoles = notification.targetRoles;

    if (!targetRoles) {
      return true;
    }

    if (typeof targetRoles === 'string') {
      try {
        targetRoles = JSON.parse(targetRoles);
      } catch {
        targetRoles = [targetRoles];
      }
    }

    if (!Array.isArray(targetRoles) || targetRoles.length === 0) {
      return true;
    }

    // Check if user's right matches any of the target roles
    return targetRoles.some((role) => {
      if (this.userRight === 'ALL') return true;
      if (role === this.userRight) return true;
      if (role === 'ALL') return true;
      if (role === 'ALL_NOTIFICATION') return true;
      return false;
    });
  }

  /**
   * Mark notification as read
   */
  markAsRead(notificationId) {
    if (this.socket && this.isConnected) {
      this.socket.emit('mark-notification-read', notificationId);
    }
  }

  /**
   * Mark all notifications as read
   */
  markAllAsRead() {
    if (this.socket && this.isConnected) {
      this.socket.emit('mark-all-read');
    }
  }

  // Event listener management methods
  onNotification(callback) {
    this.addListener('notification', callback);
  }

  offNotification(callback) {
    this.removeListener('notification', callback);
  }

  onUnreadNotifications(callback) {
    this.addListener('unread-notifications', callback);
  }

  offUnreadNotifications(callback) {
    this.removeListener('unread-notifications', callback);
  }

  onUnreadCount(callback) {
    this.addListener('unread-count', callback);
  }

  offUnreadCount(callback) {
    this.removeListener('unread-count', callback);
  }

  onConnect(callback) {
    this.addListener('connect', callback);
  }

  onDisconnect(callback) {
    this.addListener('disconnect', callback);
  }

  onError(callback) {
    this.addListener('error', callback);
  }

  addListener(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
  }

  /**
   * Generic subscribe for feature-specific events (e.g. ticket-reply) that
   * don't warrant a dedicated named method. Registers the underlying socket
   * listener once per event and fans out to all subscribers via notifyListeners.
   */
  on(event, callback) {
    if (!this.genericEvents.has(event)) {
      this.genericEvents.add(event);
      if (this.socket) {
        this.socket.on(event, (data) => this.notifyListeners(event, data));
      }
    }
    this.addListener(event, callback);
  }

  off(event, callback) {
    this.removeListener(event, callback);
  }

  removeListener(event, callback) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).delete(callback);
    }
  }

  notifyListeners(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach((callback) => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in ${event} listener:`, error);
        }
      });
    }
  }

  /**
   * Show browser notification
   */
  showBrowserNotification(notification) {
    if (!('Notification' in window)) {
      return;
    }

    if (Notification.permission === 'granted') {
      this.createNotification(notification);
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then((permission) => {
        if (permission === 'granted') {
          this.createNotification(notification);
        }
      });
    }
  }

  createNotification(notification) {
    const notificationOptions = {
      body: notification.message || notification.title,
      icon: '/notification-icon.png',
      tag: notification.id || notification.type,
      data: notification.data,
      requireInteraction: notification.important || false,
      silent: notification.silent || false,
    };

    try {
      const notif = new Notification(notification.title || 'New Notification', notificationOptions);

      if (notification.url) {
        notif.onclick = () => {
          window.open(notification.url, '_blank');
          notif.close();
        };
      }

      setTimeout(() => notif.close(), 5000);
    } catch (error) {
      console.error('Error creating notification:', error);
    }
  }

  /**
   * Emit custom event
   */
  emit(event, data) {
    if (this.socket && this.isConnected) {
      this.socket.emit(event, data);
    } else {
      console.warn('⚠️ Cannot emit: Socket not connected');
    }
  }

  /**
   * Disconnect from socket server
   */
  disconnect() {
    if (this.socket) {
      console.log('🔌 Disconnecting socket');
      this.socket.disconnect();
      this.socket = null;
      this.listeners.clear();
      this.isConnected = false;
      this.userId = null;
      this.userRight = null;
      this.reconnectAttempts = 0;
    }
  }

  /**
   * Check if connected
   */
  isConnected() {
    return this.isConnected;
  }

  /**
   * Get socket ID
   */
  getSocketId() {
    return this.socket?.id;
  }

  /**
   * Update user right
   */
  updateRight(newRight) {
    const oldRight = this.userRight;
    this.userRight = this.normalizeRight(newRight);

    if (this.socket && this.isConnected) {
      if (oldRight) {
        this.socket.emit('leave-role-room', oldRight);
      }
      this.joinRoleRoom();
    }
  }
}

export default new SocketClient();
