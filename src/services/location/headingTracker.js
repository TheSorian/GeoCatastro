import * as Location from 'expo-location';

class HeadingTracker {
  constructor() {
    this.positionSubscription = null;
    this.headingSubscription = null;
    this.currentPosition = null;
    this.currentHeading = 0;
    this.listeners = new Set();
    this.isTracking = false;
  }

  /**
   * Solicita permisos de ubicación.
   */
  async requestPermissions() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    return status === 'granted';
  }

  /**
   * Obtiene la posición actual única.
   */
  async getCurrentPosition() {
    const hasPermission = await this.requestPermissions();
    if (!hasPermission) throw new Error('Permiso de ubicación no concedido');

    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    if (loc?.coords) {
      this.currentPosition = loc.coords;
      if (
        loc.coords.heading !== undefined &&
        loc.coords.heading !== null &&
        loc.coords.heading >= 0
      ) {
        this.currentHeading = loc.coords.heading;
      }
    }
    return loc?.coords;
  }

  /**
   * Inicia el seguimiento en vivo de ubicación y rumbo.
   */
  async startTracking(callback) {
    if (callback) this.listeners.add(callback);
    if (this.isTracking) {
      if (this.currentPosition) this._notify();
      return;
    }

    const hasPermission = await this.requestPermissions();
    if (!hasPermission) return;

    this.isTracking = true;

    this.getCurrentPosition()
      .then((coords) => {
        if (coords && this.isTracking) {
          this.currentPosition = coords;
          this._notify();
        }
      })
      .catch(() => {});

    try {
      this.positionSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 1000,
          distanceInterval: 1,
        },
        (loc) => {
          if (!this.isTracking || !loc?.coords) return;
          this.currentPosition = loc.coords;
          if (
            loc.coords.heading !== undefined &&
            loc.coords.heading !== null &&
            loc.coords.heading >= 0
          ) {
            this.currentHeading = loc.coords.heading;
          }
          this._notify();
        }
      );

      this.headingSubscription = await Location.watchHeadingAsync((headingData) => {
        if (!this.isTracking || !headingData) return;
        const headingVal =
          headingData.trueHeading >= 0 ? headingData.trueHeading : headingData.magHeading;
        if (headingVal !== undefined && headingVal !== null && !isNaN(headingVal)) {
          this.currentHeading = headingVal;
          this._notify();
        }
      });
    } catch (e) {
      console.warn('Error iniciando seguimiento de ubicación/brújula:', e);
    }
  }

  /**
   * Detiene todos los listeners y suscripciones activas.
   */
  stopAll() {
    this.listeners.clear();
    if (this.positionSubscription) {
      this.positionSubscription.remove();
      this.positionSubscription = null;
    }
    if (this.headingSubscription) {
      this.headingSubscription.remove();
      this.headingSubscription = null;
    }
    this.isTracking = false;
  }

  /**
   * Detiene un callback concreto, o todo si no se especifica callback.
   */
  stopTracking(callback) {
    if (!callback) {
      this.stopAll();
      return;
    }
    this.listeners.delete(callback);
    if (this.listeners.size === 0) {
      this.stopAll();
    }
  }

  _notify() {
    if (!this.currentPosition) return;
    const payload = {
      lat: this.currentPosition.latitude,
      lon: this.currentPosition.longitude,
      heading: this.currentHeading,
      accuracy: this.currentPosition.accuracy,
    };
    this.listeners.forEach((fn) => {
      try {
        fn(payload);
      } catch (e) {}
    });
  }
}

export const headingTracker = new HeadingTracker();
