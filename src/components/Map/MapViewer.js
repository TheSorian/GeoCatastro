import React, { forwardRef, memo, useImperativeHandle, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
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

    return (
      <View style={[styles.container, style]}>
        <WebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={source}
          style={styles.webView}
          onMessage={handleMessage}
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
});

MapViewer.displayName = 'MapViewer';

export default memo(MapViewer);
