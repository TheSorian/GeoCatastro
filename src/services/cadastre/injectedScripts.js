/**
 * Generadores de scripts JS inyectados para Visores In-App de Catastros Forales
 * y plantilla HTML para visor PDF directo de Cédulas Oficiales.
 */

export const getGipuzkoaInjectedJs = (targetFinca = '', targetDigito = '') => `
  (function() {
    if (window.__gipuzkoaInjected) return;
    window.__gipuzkoaInjected = true;

    function applyMobileStyles() {
      try {
        if (!document.querySelector('meta[name="viewport"]')) {
          var meta = document.createElement('meta');
          meta.name = 'viewport';
          meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=3.0, user-scalable=yes';
          (document.head || document.documentElement).appendChild(meta);
        }

        var styleId = 'catastro-gipuzkoa-responsive-style';
        if (!document.getElementById(styleId)) {
          var style = document.createElement('style');
          style.id = styleId;
          style.innerHTML = \`
            html, body {
              margin: 0 !important;
              padding: 6px !important;
              width: 100% !important;
              min-width: 100% !important;
              max-width: 100% !important;
              overflow-x: auto !important;
              overflow-y: auto !important;
              background-color: #ffffff !important;
              -webkit-text-size-adjust: 100% !important;
              box-sizing: border-box !important;
            }
            * {
              box-sizing: border-box !important;
            }
            body > table > tbody > tr > td:first-child,
            body > table > tr > td:first-child {
              display: none !important;
              width: 0 !important;
              height: 0 !important;
            }
            .selector1, .selector2, .datosIdentificado,
            img[src*="escudo"], img[src*="flecha"], img[src*="contaritos"], img[src*="punto"],
            table[width="85%"] td[style*="min-width: 260px"],
            table[width="75%"] td[style*="min-width: 260px"],
            td[style*="min-width: 260px"] {
              display: none !important;
            }
            table {
              width: 100% !important;
              min-width: 100% !important;
              max-width: 100% !important;
              border-collapse: collapse !important;
              table-layout: auto !important;
              margin: 0 0 8px 0 !important;
            }
            #bodyTable, #tblParcelas {
              width: 100% !important;
              display: table !important;
            }
            tr {
              display: table-row !important;
              visibility: visible !important;
            }
            td, th {
              font-size: 13px !important;
              line-height: 1.4 !important;
              padding: 6px 4px !important;
              white-space: normal !important;
              word-break: break-word !important;
              display: table-cell !important;
              visibility: visible !important;
            }
            .textSec td, tr.textSec td, td[bgcolor="#CCCCCC"], td[bgcolor="#cc9900"] {
              background-color: #666666 !important;
              color: #ffffff !important;
              font-weight: bold !important;
              font-size: 12px !important;
            }
            .textGrid td, tr.textGrid td {
              background-color: #f9f9f9 !important;
              color: #000000 !important;
              font-size: 13px !important;
            }
            a {
              color: #0055a5 !important;
              text-decoration: underline !important;
              font-weight: bold !important;
              font-size: 13px !important;
            }
            .header {
              font-size: 15px !important;
              font-weight: bold !important;
              padding: 8px !important;
              background-color: #0055a5 !important;
              color: #ffffff !important;
            }
            .downGroup {
              min-height: 60px !important;
              padding: 6px !important;
              border: 1px solid #ccc !important;
              border-radius: 6px !important;
              background-color: #f5f5f5 !important;
            }
            form {
              float: none !important;
              width: 100% !important;
              display: block !important;
            }
          \`;
          (document.head || document.documentElement).appendChild(style);
        }
      } catch (e) {}
    }

    var styleScheduled = false;
    function scheduleStyles() {
      if (styleScheduled) return;
      styleScheduled = true;
      setTimeout(function() {
        styleScheduled = false;
        applyMobileStyles();
      }, 60);
    }

    applyMobileStyles();
    if (typeof MutationObserver !== 'undefined') {
      var obs = new MutationObserver(function(mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var t = mutations[i].target;
          if (!t || t.id !== 'catastro-gipuzkoa-responsive-style') {
            scheduleStyles();
            break;
          }
        }
      });
      obs.observe(document.documentElement || document.body, { childList: true, subtree: true });
    }

    var targetFinca = ${JSON.stringify(targetFinca)};
    var targetDigito = ${JSON.stringify(targetDigito)};

    if (targetFinca && !window.__fincaSubmitted) {
      var fincaAttempts = 0;
      var fincaPoller = setInterval(function() {
        fincaAttempts++;
        if (window.__fincaSubmitted || fincaAttempts > 65) {
          clearInterval(fincaPoller);
          return;
        }

        var currentUrl = window.location.href || '';
        if (currentUrl.indexOf('finca.asp') !== -1) {
          window.__fincaSubmitted = true;
          clearInterval(fincaPoller);
          return;
        }

        try {
          var cleanFinca = String(targetFinca).trim();
          var cleanDig = String(targetDigito).trim();

          if (currentUrl.indexOf('urbana.aspx') !== -1 || currentUrl.indexOf('rustica.aspx') !== -1) {
            var verLink = document.querySelector('table#tblParcelas a[href*="refMapa.asp"]');
            if (verLink) {
              window.__fincaSubmitted = true;
              clearInterval(fincaPoller);
              window.location.href = verLink.href;
              return;
            }
          }

          var links = document.querySelectorAll('a[onclick*="EnviarDatosFinca"]');
          for (var i = 0; i < links.length; i++) {
            var oc = links[i].getAttribute('onclick') || '';
            if (oc.indexOf(cleanFinca) !== -1) {
              window.__fincaSubmitted = true;
              clearInterval(fincaPoller);
              links[i].click();
              return;
            }
          }

          var f = document.fincas || document.forms['fincas'] || document.querySelector('form[name="fincas"]');
          if (f && f.idFinca) {
            window.__fincaSubmitted = true;
            clearInterval(fincaPoller);
            f.idFinca.value = cleanFinca;
            if (f.codDigito) f.codDigito.value = cleanDig;
            f.action = 'https://ssl7.gipuzkoa.net/OgasunaNet/Catastro/finca.asp';
            if (typeof f.submit === 'function') {
              f.submit();
            } else {
              HTMLFormElement.prototype.submit.call(f);
            }
            return;
          }
        } catch (e) {}
      }, 150);
    }
  })();
  true;
`;

/**
 * Script de autorrellenado inteligente para Bizkaia (soporta modo NF, BI y PAR)
 * con resaltado persistente mediante MutationObserver y captura automática de PDF.
 */
export const getBizkaiaInjectedJs = (
  dni,
  queryValue,
  searchMode = 'PAR',
  targetNumFijo = '',
  targetDoor = '',
  targetCargo = ''
) => `
  (function() {
    if (window.__bizkaiaInjected) return;
    window.__bizkaiaInjected = true;

    var dni = ${JSON.stringify(dni)};
    var ref = ${JSON.stringify(queryValue)};
    var searchMode = ${JSON.stringify(searchMode)};
    var targetNumFijo = ${JSON.stringify(targetNumFijo)};
    var targetDoor = ${JSON.stringify(targetDoor)};
    var targetCargo = ${JSON.stringify(targetCargo)};

    window.latestPdfUrl = '';
    window.latestPdfBase64 = '';
    window.__bizkaiaDocClicked = false;

    window.triggerSharePdf = function() {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'TRIGGER_SHARE'
        }));
      }
    };

    function loadPdfJs(callback) {
      if (window.pdfjsLib) {
        callback();
        return;
      }
      var script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      script.onload = function() {
        if (window.pdfjsLib) {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        }
        callback();
      };
      document.head.appendChild(script);
    }

    function renderPdfPages(docTab, fullUrl) {
      if (docTab.getAttribute('data-pdf-rendered')) return;
      docTab.setAttribute('data-pdf-rendered', 'true');

      fetch(fullUrl, { credentials: 'include' })
        .then(function(res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.blob();
        })
        .then(function(blob) {
          var reader = new FileReader();
          reader.onloadend = function() {
            var base64data = reader.result;
            window.latestPdfBase64 = base64data;

            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'PDF_BASE64',
                dataUrl: base64data,
                url: fullUrl
              }));
            }

            var banner = document.createElement('div');
            banner.style.cssText = 'padding:14px;background:#fef2f2;border:2px solid #ef4444;border-radius:10px;margin:12px;text-align:center;box-shadow:0 2px 8px rgba(0,0,0,0.1);';
            banner.innerHTML = '<p style="font-weight:bold;color:#991b1b;margin-bottom:10px;font-size:15px;">📄 Ficha Catastral Oficial Lista</p>' +
              '<button type="button" onclick="window.triggerSharePdf()" style="display:inline-block;background:#cc0000;color:#fff;font-weight:bold;padding:12px 24px;border-radius:8px;border:none;font-size:15px;box-shadow:0 3px 6px rgba(0,0,0,0.2);cursor:pointer;">📤 GUARDAR / COMPARTIR FICHA</button>' +
              '<div id="pdf-canvas-container" style="margin-top:15px;"><p style="color:#666;font-size:13px;">Cargando visor de páginas...</p></div>';
            docTab.insertBefore(banner, docTab.firstChild);

            loadPdfJs(function() {
              if (!window.pdfjsLib) return;
              var raw = window.atob(base64data.split(',')[1]);
              var rawLength = raw.length;
              var array = new Uint8Array(new ArrayBuffer(rawLength));
              for (var i = 0; i < rawLength; i++) {
                array[i] = raw.charCodeAt(i);
              }

              window.pdfjsLib.getDocument({ data: array }).promise.then(function(pdfDoc) {
                var container = document.getElementById('pdf-canvas-container');
                if (container) container.innerHTML = '';
                var numPages = pdfDoc.numPages;
                for (var pageNum = 1; pageNum <= numPages; pageNum++) {
                  (function(num) {
                    pdfDoc.getPage(num).then(function(page) {
                      var viewport = page.getViewport({ scale: 1.5 });
                      var canvas = document.createElement('canvas');
                      var ctx = canvas.getContext('2d');
                      canvas.height = viewport.height;
                      canvas.width = viewport.width;
                      canvas.style.cssText = 'max-width:100%;height:auto;margin:10px auto;border:1px solid #ccc;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,0.15);display:block;background:#fff;';
                      if (container) container.appendChild(canvas);

                      page.render({
                        canvasContext: ctx,
                        viewport: viewport
                      });
                    });
                  })(pageNum);
                }
              });
            });
          };
          reader.readAsDataURL(blob);
        })
        .catch(function() {
          var banner = document.createElement('div');
          banner.style.cssText = 'padding:14px;background:#fef2f2;border:2px solid #ef4444;border-radius:10px;margin:12px;text-align:center;';
          banner.innerHTML = '<p style="font-weight:bold;color:#991b1b;margin-bottom:10px;">📄 Ficha Catastral Lista</p>' +
            '<button type="button" onclick="window.triggerSharePdf()" style="background:#cc0000;color:#fff;font-weight:bold;padding:12px 24px;border-radius:8px;border:none;cursor:pointer;">📤 GUARDAR / COMPARTIR FICHA</button>';
          docTab.insertBefore(banner, docTab.firstChild);
        });
    }

    function checkPdfReady() {
      try {
        var docTab = document.getElementById('form1:resultadopdf:idTabResultadopdfCDocumentoCodigo');
        if (docTab) {
          var ifr = docTab.querySelector('iframe, object, embed');
          var pSrc = ifr ? (ifr.src || ifr.data) : '';
          if (pSrc && !pSrc.includes('recaptcha') && !pSrc.includes('google.com') && !pSrc.includes('gstatic')) {
            var fullPSrc = pSrc.startsWith('/') ? (window.location.origin + pSrc) : pSrc;
            window.latestPdfUrl = fullPSrc;
            renderPdfPages(docTab, fullPSrc);

            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'PDF_READY',
                url: fullPSrc
              }));
            }
          }
        }

        var pdfLinks = document.querySelectorAll('a[href*=".pdf"], iframe[src*=".pdf"], object[data*=".pdf"], embed[src*=".pdf"]');
        for (var p = 0; p < pdfLinks.length; p++) {
          var pEl = pdfLinks[p];
          var linkSrc = pEl.href || pEl.src || pEl.data;
          if (linkSrc && !linkSrc.includes('recaptcha') && !linkSrc.includes('google.com') && !linkSrc.includes('gstatic') && !pEl.getAttribute('data-pdf-notified')) {
            pEl.setAttribute('data-pdf-notified', 'true');
            var fullLinkSrc = linkSrc.startsWith('/') ? (window.location.origin + linkSrc) : linkSrc;
            window.latestPdfUrl = fullLinkSrc;
            if (window.ReactNativeWebView) {
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'PDF_READY',
                url: fullLinkSrc
              }));
            }
          }
        }
      } catch (e) {}
    }

    function highlightMatchingRow() {
      var rows = document.querySelectorAll('tr[role="row"]');
      if (rows.length <= 1) return false;

      var matchedRow = null;
      for (var i = 1; i < rows.length; i++) {
        var rowText = rows[i].innerText || '';
        if (targetNumFijo && rowText.indexOf(targetNumFijo) !== -1) {
          matchedRow = rows[i];
          break;
        }
        if (targetDoor && rowText.toLowerCase().indexOf(targetDoor.toLowerCase().trim()) !== -1) {
          matchedRow = rows[i];
          break;
        }
      }

      if (!matchedRow && rows.length > 1) {
        matchedRow = rows[1];
      }

      if (matchedRow) {
        if (!matchedRow.getAttribute('data-highlighted')) {
          matchedRow.setAttribute('data-highlighted', 'true');
          matchedRow.style.backgroundColor = '#fff3cd';
          matchedRow.style.outline = '3px solid #cc0000';
          var firstCell = matchedRow.querySelector('td');
          if (firstCell && !firstCell.querySelector('.geo-badge-selected')) {
            var badge = document.createElement('div');
            badge.className = 'geo-badge-selected';
            badge.textContent = '👉 Inmueble seleccionado';
            badge.style.cssText = 'display:inline-block;background:#cc0000;color:#fff;font-size:11px;font-weight:bold;padding:2px 6px;border-radius:4px;margin-bottom:4px;';
            firstCell.insertBefore(badge, firstCell.firstChild);
          }
          try {
            matchedRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } catch (eScroll) {}
        }

        var isSpecific = (searchMode === 'NF' || searchMode === 'BI' || !!targetNumFijo || !!targetDoor);
        if (isSpecific && !window.__bizkaiaDocClicked) {
          var docLink = matchedRow.querySelector('a[id*="idCommandLinkCargaCaptchaFichaCatastral"], a.ui-commandlink');
          if (docLink) {
            window.__bizkaiaDocClicked = true;
            setTimeout(function() {
              docLink.click();
            }, 500);
          }
        }
        return true;
      }
      return false;
    }

    if (typeof MutationObserver !== 'undefined') {
      var domObserver = new MutationObserver(function() {
        highlightMatchingRow();
        checkPdfReady();
      });
      domObserver.observe(document.documentElement || document.body, { childList: true, subtree: true });
    }
    setInterval(checkPdfReady, 800);

    function fillField(id, val) {
      var el = document.getElementById(id);
      if (el) {
        el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.dispatchEvent(new Event('blur', { bubbles: true }));
      }
      return el;
    }

    function startAutofill() {
      try {
        var grafRadio = document.getElementById('form1:grafico:0');
        if (grafRadio && !grafRadio.checked) {
          grafRadio.checked = true;
          if (typeof PrimeFaces !== 'undefined' && PrimeFaces.ab) {
            PrimeFaces.ab({
              s: "form1:grafico",
              e: "change",
              p: "form1:grafico",
              u: "form1:panelFiltroGrafico",
              ps: true
            });
          } else if (grafRadio.onchange) {
            grafRadio.onchange();
          }
        }

        fillField('form1:textNifSolicitanteFichaCatastral', dni);
        fillField('form1:panelBusquedaNifCheckSolicitanteFichaCatastral', '1');

        if (typeof buscarSolicitanteFichaCatastral === 'function') {
          buscarSolicitanteFichaCatastral();
        }

        setTimeout(function() {
          var radioId = 'form1:consolePublico:3';
          var inputId = 'form1:textParcela';

          if (searchMode === 'NF') {
            radioId = 'form1:consolePublico:0';
            inputId = 'form1:textNumeroFijo';
          } else if (searchMode === 'BI') {
            radioId = 'form1:consolePublico:1';
            inputId = 'form1:textBI';
          }

          var radioOpt = document.getElementById(radioId);
          if (radioOpt) {
            radioOpt.checked = true;
            if (typeof PrimeFaces !== 'undefined' && PrimeFaces.ab) {
              PrimeFaces.ab({
                s: "form1:consolePublico",
                e: "change",
                p: "form1:consolePublico",
                u: "form1:panelSeleccionFichaCatastral form1:panelBotoneraBuscar"
              });
            } else if (radioOpt.onchange) {
              radioOpt.onchange();
            }
          }

          var attempts = 0;
          var interval = setInterval(function() {
            attempts++;
            var textInput = document.getElementById(inputId);
            var btnBuscar = document.getElementById('form1:cmdButtonBuscar');
            if (textInput && btnBuscar) {
              clearInterval(interval);
              fillField(inputId, ref);
              setTimeout(function() {
                btnBuscar.click();
                var resAttempts = 0;
                var resInterval = setInterval(function() {
                  resAttempts++;
                  if (highlightMatchingRow() || resAttempts > 35) {
                    clearInterval(resInterval);
                  }
                }, 400);
              }, 350);
            }
            if (attempts > 35) clearInterval(interval);
          }, 250);
        }, 550);
      } catch (e) {
        console.error('Error autorrellenando Bizkaia:', e);
      }
    }

    if (document.readyState === 'complete') {
      setTimeout(startAutofill, 350);
    } else {
      window.addEventListener('load', function() { setTimeout(startAutofill, 350); });
    }
  })();
  true;
`;

/**
 * Script para el portal de Álava (catastroalava.tracasa.es):
 * adapta tablas a móvil y resalta la fila del inmueble seleccionado.
 */
export const getAlavaHighlightInjectedJs = (targetRef = '', targetUuId = '') => `
  (function() {
    if (window.__alavaInjected) return;
    window.__alavaInjected = true;

    try {
      if (!document.querySelector('meta[name="viewport"]')) {
        var meta = document.createElement('meta');
        meta.name = 'viewport';
        meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=3.0, user-scalable=yes';
        (document.head || document.documentElement).appendChild(meta);
      }

      var style = document.createElement('style');
      style.innerHTML = \`
        html, body { margin: 0 !important; padding: 6px !important; width: 100% !important; box-sizing: border-box !important; font-family: sans-serif !important; }
        table { width: 100% !important; max-width: 100% !important; border-collapse: collapse !important; font-size: 13px !important; }
        td, th { padding: 6px 4px !important; font-size: 12px !important; word-break: break-word !important; }
        select.combo { max-width: 100% !important; font-size: 12px !important; padding: 4px !important; }
      \`;
      (document.head || document.documentElement).appendChild(style);
    } catch (e) {}

    var targetRef = ${JSON.stringify(String(targetRef || '').trim().toUpperCase())};
    var targetUuId = ${JSON.stringify(String(targetUuId || '').trim())};

    function highlightAlavaRow() {
      var rows = document.querySelectorAll('tr');
      var matched = null;
      for (var i = 0; i < rows.length; i++) {
        var tds = rows[i].querySelectorAll('td');
        if (tds.length < 2) continue;
        var cell0 = (tds[0].innerText || '').trim();
        var cell1 = (tds[1].innerText || '').trim().toUpperCase();
        if ((targetRef && cell1.indexOf(targetRef) !== -1) || (targetUuId && cell0 === targetUuId)) {
          matched = rows[i];
          break;
        }
      }
      if (matched && !matched.getAttribute('data-geo-hl')) {
        matched.setAttribute('data-geo-hl', '1');
        matched.style.backgroundColor = '#fff3cd';
        matched.style.outline = '3px solid #a5294a';
        var firstTd = matched.querySelector('td');
        if (firstTd) {
          var badge = document.createElement('div');
          badge.textContent = '👉 Inmueble seleccionado';
          badge.style.cssText = 'background:#a5294a;color:#fff;font-size:10px;font-weight:bold;padding:2px 5px;border-radius:4px;margin-bottom:3px;display:inline-block;';
          firstTd.insertBefore(badge, firstTd.firstChild);
        }
        try {
          matched.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch (e) {}
      }
    }

    if (targetRef || targetUuId) {
      setTimeout(highlightAlavaRow, 200);
      window.addEventListener('load', function() { setTimeout(highlightAlavaRow, 150); });
    }
  })();
  true;
`;

/**
 * Script para el portal de Navarra (catastro.navarra.es):
 * adapta tablas a móvil y resalta la fila exacta de la unidad seleccionada.
 */
export const getNavarraHighlightInjectedJs = (targetRef = '', targetUuId = '') => `
  (function() {
    if (window.__navarraInjected) return;
    window.__navarraInjected = true;

    try {
      if (!document.querySelector('meta[name="viewport"]')) {
        var meta = document.createElement('meta');
        meta.name = 'viewport';
        meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=3.0, user-scalable=yes';
        (document.head || document.documentElement).appendChild(meta);
      }

      var style = document.createElement('style');
      style.innerHTML = \`
        html, body { margin: 0 !important; padding: 6px !important; width: 100% !important; box-sizing: border-box !important; }
        table { width: 100% !important; max-width: 100% !important; border-collapse: collapse !important; }
        td, th { padding: 6px 4px !important; font-size: 12px !important; word-break: break-word !important; }
        select { max-width: 100% !important; font-size: 12px !important; }
      \`;
      (document.head || document.documentElement).appendChild(style);
    } catch (e) {}

    var targetRef = ${JSON.stringify(String(targetRef || '').trim().toUpperCase())};
    var targetUuId = ${JSON.stringify(String(targetUuId || '').trim())};

    function highlightNavarraRow() {
      var rows = document.querySelectorAll('tr');
      var matched = null;
      for (var i = 0; i < rows.length; i++) {
        var biCell = rows[i].querySelector('td.bi');
        var uuCell = rows[i].querySelector('td.unidadUrbana');
        if (!biCell && !uuCell) continue;
        var biText = biCell ? (biCell.innerText || '').trim().toUpperCase() : '';
        var uuText = uuCell ? (uuCell.innerText || '').trim() : '';
        var uuMatches = !targetUuId || uuText === targetUuId;
        var refMatches = !targetRef || biText.indexOf(targetRef) !== -1;
        if ((targetUuId && uuText === targetUuId && refMatches) || (!targetUuId && targetRef && biText.indexOf(targetRef) !== -1)) {
          matched = rows[i];
          break;
        }
        if (targetUuId && uuMatches && !matched) {
          matched = rows[i];
        }
      }
      if (matched && !matched.getAttribute('data-geo-hl')) {
        matched.setAttribute('data-geo-hl', '1');
        matched.style.backgroundColor = '#fff3cd';
        matched.style.outline = '3px solid #dc2626';
        var firstCell = matched.querySelector('td');
        if (firstCell) {
          var badge = document.createElement('div');
          badge.textContent = '👉 Inmueble seleccionado';
          badge.style.cssText = 'background:#dc2626;color:#fff;font-size:10px;font-weight:bold;padding:2px 5px;border-radius:4px;margin-bottom:3px;display:inline-block;';
          firstCell.insertBefore(badge, firstCell.firstChild);
        }
        try {
          matched.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch (e) {}
      }
    }

    if (targetRef || targetUuId) {
      setTimeout(highlightNavarraRow, 200);
      window.addEventListener('load', function() { setTimeout(highlightNavarraRow, 150); });
    }
  })();
  true;
`;

/**
 * Plantilla HTML responsive para renderizar un PDF oficial en Base64 mediante pdf.js,
 * con fallback claro si no hay conectividad para cargar el script.
 */
export const getPdfViewerHtml = (pdfBase64, title = 'Cédula Catastral', accentColor = '#0066cc') => {
  const safeTitle = String(title || 'Cédula Catastral')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const cleanB64 = String(pdfBase64 || '').replace(/^data:application\/pdf;base64,/, '');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=3.0, user-scalable=yes" />
  <style>
    body { margin: 0; padding: 10px; background: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, sans-serif; color: #111; }
    .banner { background: #fff; border: 1.5px solid ${accentColor}; border-radius: 10px; padding: 12px; margin-bottom: 12px; text-align: center; box-shadow: 0 2px 6px rgba(0,0,0,0.08); }
    .banner-title { font-size: 14px; font-weight: bold; color: ${accentColor}; margin: 0 0 4px 0; }
    .banner-sub { font-size: 12px; color: #555; margin: 0; }
    #status { text-align: center; padding: 24px 12px; font-size: 13px; color: #555; }
    canvas { max-width: 100%; height: auto; display: block; margin: 0 auto 12px auto; border-radius: 6px; box-shadow: 0 2px 8px rgba(0,0,0,0.14); background: #fff; }
  </style>
</head>
<body>
  <div class="banner">
    <p class="banner-title">📄 ${safeTitle}</p>
    <p class="banner-sub">Usa el botón superior "📤 PDF" para guardar o compartir, o "🌐 Portal" para ver croquis/listado.</p>
  </div>
  <div id="status">Renderizando páginas del PDF oficial...</div>
  <div id="pages"></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"></script>
  <script>
    (function() {
      var b64 = ${JSON.stringify(cleanB64)};
      var statusEl = document.getElementById('status');
      var pagesEl = document.getElementById('pages');

      function showFallback(msg) {
        statusEl.innerHTML = '<strong>Documento PDF oficial descargado.</strong><br/><br/>' + msg + '<br/><br/>Pulsa el botón superior <b>📤 PDF</b> para abrirlo o compartirlo con tu visor nativo.';
      }

      if (!b64) {
        showFallback('No se recibieron datos del documento.');
        return;
      }

      if (typeof pdfjsLib === 'undefined') {
        showFallback('No se pudo cargar el renderizador web sin conexión.');
        return;
      }

      try {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
        var raw = window.atob(b64);
        var arr = new Uint8Array(raw.length);
        for (var i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);

        pdfjsLib.getDocument({ data: arr }).promise.then(function(pdfDoc) {
          statusEl.style.display = 'none';
          var scale = Math.min(window.devicePixelRatio || 1.5, 2.5);
          for (var p = 1; p <= pdfDoc.numPages; p++) {
            (function(num) {
              pdfDoc.getPage(num).then(function(page) {
                var vp = page.getViewport({ scale: scale });
                var canvas = document.createElement('canvas');
                canvas.width = vp.width;
                canvas.height = vp.height;
                pagesEl.appendChild(canvas);
                page.render({ canvasContext: canvas.getContext('2d'), viewport: vp });
              });
            })(p);
          }
        }).catch(function() {
          showFallback('No se pudo previsualizar el PDF dentro de la página.');
        });
      } catch (e) {
        showFallback('Previsualización no disponible en este dispositivo.');
      }
    })();
  </script>
</body>
</html>`;
};
