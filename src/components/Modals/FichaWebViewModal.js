import React, { useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { getPdfViewerHtml } from '../../services/cadastre/injectedScripts';

const FichaWebViewModal = ({
  visible,
  onClose,
  title,
  mode = 'web',
  url,
  injectedJs,
  headers,
  accentColor = '#0066cc',
  pdfUrl,
  pdfDataUrl,
  pdfBase64,
  portalUrl,
  onSwitchToPortal,
  onSharePdf,
  onMessage,
}) => {
  const webViewRef = useRef(null);

  const webViewSource = useMemo(() => {
    if (mode === 'pdf' && pdfBase64) {
      return { html: getPdfViewerHtml(pdfBase64, title, accentColor) };
    }
    const sourceObj = { uri: url || 'about:blank' };
    if (headers && Object.keys(headers).length > 0) {
      sourceObj.headers = headers;
    }
    return sourceObj;
  }, [mode, pdfBase64, title, accentColor, url, headers]);

  const canShare = !!(pdfDataUrl || pdfUrl || pdfBase64);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: accentColor }]}
        edges={['top', 'bottom', 'left', 'right']}
      >
        <StatusBar barStyle="light-content" backgroundColor={accentColor} />

        <View style={[styles.header, { backgroundColor: accentColor }]}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title || 'Ficha Catastral'}
          </Text>

          <View style={styles.headerButtonsRow}>
            {canShare && (
              <TouchableOpacity onPress={onSharePdf} style={styles.btnShare}>
                <Text style={[styles.btnShareText, { color: accentColor }]}>📤 PDF</Text>
              </TouchableOpacity>
            )}

            {mode === 'pdf' && !!portalUrl && (
              <TouchableOpacity onPress={onSwitchToPortal} style={styles.btnPortal}>
                <Text style={styles.btnPortalText}>🌐 Portal</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity onPress={onClose} style={styles.btnClose}>
              <Text style={styles.btnCloseText}>✕</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.webViewContainer}>
          {visible && (
            <WebView
              key={`${mode}_${url || 'pdf'}`}
              ref={webViewRef}
              source={webViewSource}
              injectedJavaScript={mode === 'web' ? injectedJs : undefined}
              injectedJavaScriptForMainFrameOnly={false}
              onMessage={onMessage}
              javaScriptEnabled={true}
              domStorageEnabled={true}
              allowFileAccess={true}
              allowFileAccessFromFileURLs={true}
              allowUniversalAccessFromFileURLs={true}
              setSupportMultipleWindows={false}
              javaScriptCanOpenWindowsAutomatically={true}
              startInLoadingState={mode === 'web'}
              scalesPageToFit={true}
              originWhitelist={['*']}
              mixedContentMode="always"
              onShouldStartLoadWithRequest={(request) => {
                if (
                  request.url &&
                  (request.url.endsWith('.pdf') ||
                    request.url.includes('blob:') ||
                    request.url.startsWith('intent:') ||
                    request.url.startsWith('market:'))
                ) {
                  Linking.openURL(request.url).catch(() => {});
                  return false;
                }
                return true;
              }}
              renderLoading={() => (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={accentColor} />
                  <Text style={styles.loadingText}>Cargando ficha oficial...</Text>
                </View>
              )}
            />
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    flex: 1,
    marginRight: 8,
  },
  headerButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  btnShare: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  btnShareText: {
    fontWeight: 'bold',
    fontSize: 12,
  },
  btnPortal: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  btnPortalText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  btnClose: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  btnCloseText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  webViewContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  loadingText: {
    marginTop: 12,
    color: '#666',
    fontWeight: '600',
  },
});

export default FichaWebViewModal;
