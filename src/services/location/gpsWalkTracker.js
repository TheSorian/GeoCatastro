import * as Location from 'expo-location';
import { calculateDistanceMeters } from '../../utils/coordinates';

class GpsWalkTracker {
  constructor() {
    this.subscription = null;
    this.isRecording = false;
    this.recordedPoints = [];
    this.listeners = new Set();
    this.accuracyListeners = new Set();
    this.totalDistanceMeters = 0;
    this.maxAccuracyMeters = 12;
  }

  setMaxAccuracy(meters) {
    const val = Number(meters);
    if (!isNaN(val) && val > 0) {
      this.maxAccuracyMeters = val;
    }
  }

  /**
   * Inicia la grabación del recorrido GPS caminando.
   */
  async startRecording(onPointAdded, options = {}) {
    if (typeof options.maxAccuracyMeters === 'number') {
      this.maxAccuracyMeters = options.maxAccuracyMeters;
    }
    if (onPointAdded) this.listeners.add(onPointAdded);
    if (options.onAccuracyUpdate) this.accuracyListeners.add(options.onAccuracyUpdate);

    if (this.isRecording) return;

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      this.listeners.clear();
      this.accuracyListeners.clear();
      throw new Error('Permiso de ubicación denegado');
    }

    this.isRecording = true;
    this.recordedPoints = [];
    this.totalDistanceMeters = 0;

    try {
      const initialPos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      });

      if (initialPos?.coords) {
        const initAcc = initialPos.coords.accuracy;
        this._notifyAccuracy(initAcc);
        if (!initAcc || initAcc <= this.maxAccuracyMeters) {
          const firstPt = {
            lat: initialPos.coords.latitude,
            lon: initialPos.coords.longitude,
            accuracy: initAcc,
            timestamp: Date.now(),
          };
          this.recordedPoints.push(firstPt);
          this._notify(firstPt);
        }
      }

      this.subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 1000,
          distanceInterval: 2,
        },
        (location) => {
          if (!this.isRecording || !location?.coords) return;
          const { latitude: lat, longitude: lon, accuracy } = location.coords;

          this._notifyAccuracy(accuracy);

          // Descartar lecturas con precisión peor que el umbral configurado
          if (accuracy && accuracy > this.maxAccuracyMeters) return;

          // Descartar ruido estático (< 3.5 m respecto al último punto)
          if (this.recordedPoints.length > 0) {
            const lastPt = this.recordedPoints[this.recordedPoints.length - 1];
            const dist = calculateDistanceMeters(lastPt.lat, lastPt.lon, lat, lon);
            if (dist < 3.5) return;
            this.totalDistanceMeters += dist;
          }

          const newPt = { lat, lon, accuracy, timestamp: Date.now() };
          this.recordedPoints.push(newPt);
          this._notify(newPt);
        }
      );
    } catch (e) {
      console.warn('Error iniciando grabación de caminata GPS:', e);
      this.stopRecording();
      throw e;
    }
  }

  /**
   * Detiene la grabación y limpia listeners para evitar duplicados.
   */
  stopRecording(onPointAdded) {
    if (onPointAdded) {
      this.listeners.delete(onPointAdded);
    } else {
      this.listeners.clear();
      this.accuracyListeners.clear();
    }

    if (this.subscription) {
      this.subscription.remove();
      this.subscription = null;
    }
    this.isRecording = false;
    return [...this.recordedPoints];
  }

  clear() {
    this.recordedPoints = [];
    this.totalDistanceMeters = 0;
  }

  getPoints() {
    return [...this.recordedPoints];
  }

  _notifyAccuracy(accuracy) {
    this.accuracyListeners.forEach((fn) => {
      try {
        fn(accuracy);
      } catch (e) {}
    });
  }

  _notify(point) {
    const payload = {
      point,
      totalPoints: this.recordedPoints.length,
      points: [...this.recordedPoints],
      totalDistanceMeters: Math.round(this.totalDistanceMeters),
    };
    this.listeners.forEach((fn) => {
      try {
        fn(payload);
      } catch (e) {}
    });
  }
}

export const gpsWalkTracker = new GpsWalkTracker();
