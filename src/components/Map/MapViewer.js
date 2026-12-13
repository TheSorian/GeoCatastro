import React, { forwardRef, memo, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { getLeafletHtml } from './mapTemplate';

const MapViewer = forwardRef(
  (
    {
      onMapClick,
      onMapMoved,
      onMeasureUpdate,
      onMeasureTapGeoquery,
      onFavoritePinClick,
      onMapReady,
      style,
    },
    ref
  ) => {
    const webViewRef = useRef(null);
    const isReadyRef = useRef(false);
    const pendingQueueRef = useRef([]);
    const [mapEpoch, setMapEpoch] = useState(0);
    const [mapDown, setMapDown] = useState(false);

    const source = useMemo(() => ({ html: getLeafletHtml() }), []);

    useImperativeHandle(ref, () => ({
      postMessage: (message) => {
        const msgStr = typeof message === 'string' ? message : JSON.stringify(message);
        if (!isReadyRef.current) {
          pendingQueueRef.current.push(msgStr);
          return;
        }
        webViewRef.current?.postMessage(msgStr);
      },
    }));

    const handleMessage = (e) => {
      try {
        const data = JSON.parse(e.nativeEvent.data);
        if (data.type === 'MAP_READY') {
          isReadyRef.current = true;
          if (pendingQueueRef.current.length > 0) {
            const queue = pendingQueueRef.current;
            pendingQueueRef.current = [];
            queue.forEach((msgStr) => webViewRef.current?.postMessage(msgStr));
          }
          onMapReady?.();
        } else if (data.type === 'MAP_CLICK') {
          onMapClick?.(data.lat, data.lon);
        } else if (data.type === 'MAP_MOVED') {
          onMapMoved?.(data.lat, data.lon);
        } else if (data.type === 'MEASURE_UPDATE') {
          onMeasureUpdate?.(data);
        } else if (data.type === 'MEASURE_TAP_GEOQUERY') {
          onMeasureTapGeoquery?.(data.lat, data.lon);
        } else if (data.type === 'FAVORITE_PIN_CLICK') {
          onFavoritePinClick?.(data.favorite || data.id);
        }
      } catch (err) {
        console.warn('Error parseando mensaje de MapViewer:', err);
      }
    };

    if (mapDown) {
      return (
        <View style={[styles.container, styles.mapFallback, style]}>
          <Text style={styles.mapFallbackText}>El mapa se ha cerrado de forma inesperada.</Text>
          <Pressable
            onPress={() => {
              isReadyRef.current = false;
              pendingQueueRef.current = [];
              setMapDown(false);
              setMapEpoch((epoch) => epoch + 1);
            }}
            style={styles.mapFallbackButton}
          >
            <Text style={styles.mapFallbackButtonText}>Reintentar</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={[styles.container, style]}>
        <WebView
          key={mapEpoch}
          ref={webViewRef}
          originWhitelist={['*']}
          source={source}
          style={styles.webView}
          onMessage={handleMessage}
          onRenderProcessGone={() => {
            setMapDown(true);
          }}
          androidLayerType="software"
          javaScriptEnabled={true}
          domStorageEnabled={true}
          mixedContentMode="always"
          // Caché de teselas del WebView: permite reabrir la última zona vista
          // sin conexión. Es best-effort (Android respeta cacheMode; iOS no),
          // por eso no se promete mapa offline completo.
          cacheEnabled={true}
          cacheMode="LOAD_CACHE_ELSE_NETWORK"
        />
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  webView: {
    flex: 1,
    backgroundColor: '#e5e3df',
  },
  mapFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#f5f5f5',
  },
  mapFallbackText: {
    fontSize: 15,
    color: '#111111',
    textAlign: 'center',
    marginBottom: 16,
  },
  mapFallbackButton: {
    backgroundColor: '#0066cc',
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  mapFallbackButtonText: {
    color: '#ffffff',
    fontWeight: '700',
  },
});

MapViewer.displayName = 'MapViewer';

export default memo(MapViewer);
