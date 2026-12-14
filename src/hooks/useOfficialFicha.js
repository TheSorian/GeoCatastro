import { useCallback, useEffect, useState } from 'react';
import { Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { cadastreService } from '../services/cadastre/CadastreService';
import { clearStoredDni, getStoredDni, saveStoredDni } from '../services/storage/dniStorage';
import { notify } from '../design/notify';

export function useOfficialFicha({ selectedRegion, parcelDetails }) {
  const [savedDni, setSavedDni] = useState('');
  const [dniModalVisible, setDniModalVisible] = useState(false);
  const [dniInput, setDniInput] = useState('');
  const [pendingFichaItem, setPendingFichaItem] = useState(null);

  const [fichaWebViewVisible, setFichaWebViewVisible] = useState(false);
  const [fichaMode, setFichaMode] = useState('web'); // 'web' | 'pdf'
  const [fichaWebViewUrl, setFichaWebViewUrl] = useState('');
  const [fichaInjectedJs, setFichaInjectedJs] = useState('');
  const [fichaHeaders, setFichaHeaders] = useState({});
  const [fichaAccentColor, setFichaAccentColor] = useState('#0066cc');
  const [fichaTitle, setFichaTitle] = useState('Ficha Catastral');
  const [fichaPdfUrl, setFichaPdfUrl] = useState(null);
  const [fichaPdfDataUrl, setFichaPdfDataUrl] = useState(null);
  const [fichaPdfBase64, setFichaPdfBase64] = useState(null);
  const [fichaPdfFileUri, setFichaPdfFileUri] = useState(null);
  const [fichaPortalUrl, setFichaPortalUrl] = useState('');
  const [fichaPortalInjectedJs, setFichaPortalInjectedJs] = useState('');
  const [fichaLoading, setFichaLoading] = useState(false);

  useEffect(() => {
    getStoredDni()
      .then((val) => {
        if (val) {
          setSavedDni(val);
          setDniInput(val);
        }
      })
      .catch(() => {});
  }, []);

  const executeOpenOfficialFicha = useCallback(
    async (item, dni) => {
      const ref = item?.ref20 || item?.refCat;
      const config = cadastreService.getFichaConfig(selectedRegion, item, parcelDetails, dni);

      if (config.mode === 'pdf_or_web') {
        setFichaPortalUrl(config.portalUrl || '');
        setFichaPortalInjectedJs(config.portalInjectedJs || '');
        setFichaHeaders(config.headers || {});
        setFichaAccentColor(config.accentColor || '#0066cc');
        setFichaTitle(config.title || 'Cédula Catastral');
        setFichaPdfDataUrl(null);
        setFichaPdfBase64(null);
        setFichaPdfFileUri(null);
        setFichaPdfUrl(null);
        setFichaLoading(true);

        try {
          const pdfRes = await config.fetchPdf();
          if (pdfRes?.success && pdfRes.pdfBase64) {
            setFichaMode('pdf');
            setFichaPdfBase64(pdfRes.pdfBase64);
            setFichaPdfFileUri(pdfRes.fileUri || null);
            setFichaPdfUrl(pdfRes.pdfUrl || null);
            setFichaWebViewVisible(true);
            return;
          }
        } catch (e) {
        } finally {
          setFichaLoading(false);
        }

        // Fallback automático al portal oficial con la fila resaltada
        setFichaMode('web');
        setFichaWebViewUrl(config.portalUrl);
        setFichaInjectedJs(config.portalInjectedJs || '');
        setFichaWebViewVisible(true);
        return;
      }

      if (config.mode === 'web') {
        setFichaMode('web');
        setFichaTitle(config.title || 'Ficha Catastral');
        setFichaWebViewUrl(config.url);
        setFichaInjectedJs(config.injectedJs || '');
        setFichaHeaders(config.headers || {});
        setFichaAccentColor(config.accentColor || '#0066cc');
        setFichaPortalUrl('');
        setFichaPortalInjectedJs('');
        setFichaPdfDataUrl(null);
        setFichaPdfBase64(null);
        setFichaPdfFileUri(null);
        setFichaPdfUrl(null);
        setFichaWebViewVisible(true);
        return;
      }

      await cadastreService.openOfficialFicha(
        ref,
        item?.del,
        item?.mun,
        item?.parCode,
        item?.subareaCode,
        selectedRegion,
        item?.polCode,
        dni,
        !!(item?.isRustic || parcelDetails?.isRustic)
      );
    },
    [selectedRegion, parcelDetails]
  );

  const openOfficialFicha = useCallback(
    async (item) => {
      if (selectedRegion === 'BI' && !savedDni) {
        setPendingFichaItem(item);
        setDniModalVisible(true);
        return;
      }
      await executeOpenOfficialFicha(item, savedDni);
    },
    [selectedRegion, savedDni, executeOpenOfficialFicha]
  );

  const saveUserDni = useCallback(
    async (dniToSave) => {
      const clean = await saveStoredDni(dniToSave);
      setSavedDni(clean);
      setDniInput(clean);
      setDniModalVisible(false);

      if (pendingFichaItem) {
        const itm = pendingFichaItem;
        setPendingFichaItem(null);
        executeOpenOfficialFicha(itm, clean);
      }
    },
    [pendingFichaItem, executeOpenOfficialFicha]
  );

  const removeUserDni = useCallback(async () => {
    await clearStoredDni();
    setSavedDni('');
    setDniInput('');
  }, []);

  const switchToPortalView = useCallback(() => {
    if (!fichaPortalUrl) return;
    setFichaMode('web');
    setFichaWebViewUrl(fichaPortalUrl);
    setFichaInjectedJs(fichaPortalInjectedJs || '');
  }, [fichaPortalUrl, fichaPortalInjectedJs]);

  const handleSharePdf = useCallback(async () => {
    try {
      if (fichaPdfFileUri) {
        const existing = new File(fichaPdfFileUri);
        if (existing.exists && (await Sharing.isAvailableAsync())) {
          await Sharing.shareAsync(fichaPdfFileUri, {
            mimeType: 'application/pdf',
            dialogTitle: 'Guardar o Compartir Ficha Catastral',
          });
          return;
        }
      }

      const rawBase64 = fichaPdfDataUrl
        ? fichaPdfDataUrl.split(',')[1] || fichaPdfDataUrl
        : fichaPdfBase64;

      if (rawBase64) {
        const fileName = `Ficha_Catastral_${(fichaTitle || 'Documento').replace(
          /[^a-zA-Z0-9]/g,
          '_'
        )}.pdf`;
        const outFile = new File(Paths.document, fileName);
        outFile.create({ intermediates: true, overwrite: true });
        outFile.write(rawBase64, { encoding: 'base64' });

        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(outFile.uri, {
            mimeType: 'application/pdf',
            dialogTitle: 'Guardar o Compartir Ficha Catastral',
          });
        }
      } else if (fichaPdfUrl) {
        await Share.share({
          title: 'Ficha Catastral Oficial',
          message: fichaPdfUrl,
          url: fichaPdfUrl,
        });
      }
    } catch (error) {
      console.error('Error compartiendo PDF:', error);
      notify('No se pudo compartir el PDF de la ficha.', 'error', { title: 'Error' });
    }
  }, [fichaPdfFileUri, fichaPdfDataUrl, fichaPdfBase64, fichaTitle, fichaPdfUrl]);

  const handleFichaMessage = useCallback(
    (event) => {
      try {
        const data = JSON.parse(event.nativeEvent.data);
        if (data.type === 'PDF_BASE64') {
          setFichaPdfDataUrl(data.dataUrl);
          if (data.url) setFichaPdfUrl(data.url);
        } else if (data.type === 'PDF_READY' && data.url) {
          const urlLower = data.url.toLowerCase();
          if (
            !urlLower.includes('recaptcha') &&
            !urlLower.includes('google.com') &&
            !urlLower.includes('gstatic') &&
            !urlLower.includes('about:blank')
          ) {
            setFichaPdfUrl(data.url);
          }
        } else if (data.type === 'TRIGGER_SHARE') {
          handleSharePdf();
        }
      } catch (e) {}
    },
    [handleSharePdf]
  );

  const closeFichaModal = useCallback(() => {
    setFichaWebViewVisible(false);
    setFichaPdfUrl(null);
    setFichaPdfDataUrl(null);
    setFichaPdfBase64(null);
    setFichaPdfFileUri(null);
    setFichaPortalUrl('');
    setFichaPortalInjectedJs('');
  }, []);

  return {
    savedDni,
    dniModalVisible,
    setDniModalVisible,
    dniInput,
    setDniInput,
    saveUserDni,
    removeUserDni,
    fichaWebViewVisible,
    fichaMode,
    fichaWebViewUrl,
    fichaInjectedJs,
    fichaHeaders,
    fichaAccentColor,
    fichaTitle,
    fichaPdfUrl,
    fichaPdfDataUrl,
    fichaPdfBase64,
    fichaPortalUrl,
    fichaLoading,
    openOfficialFicha,
    switchToPortalView,
    handleSharePdf,
    handleFichaMessage,
    closeFichaModal,
  };
}
