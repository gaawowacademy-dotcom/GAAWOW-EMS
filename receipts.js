/* =========================================================
   GAAWOW EMS — receipts.js  (V2, new design)
   window.GaawowReceipt.payment(data, opts)   -> preview. opts.viewOnly = no download/print (students), opts.watermark = tracing text
   window.GaawowReceipt.invoice(data)   -> same, for invoices
   window.GaawowReceipt.render(kind, data)            -> Promise<canvas>
   window.GaawowReceipt.download(kind, data, "png"|"pdf") -> Promise
   Nothing is stored; the document is drawn from the data passed in.
   ========================================================= */
(() => {
  "use strict";

  const LOGO_URL = "https://i.ibb.co/4ZCRpm30/gaawow-logo.png";
  const CONTACT = { address: "Burhakaba, Bay, Somalia", phones: ["+252 615 228 824", "+252 625 228 824"], email: "info@gaawowacademy.com" };
  const W = 1536, H = 1024, SCALE = 2, MM_W = 297, MM_H = 198;
  const NAVY = "#0A1A44", NAVY2 = "#0B3A8C", GOLD = "#D4AF37", GOLD_D = "#A8821A";
  const INK = "#111827", MUTED = "#5B6475", LINE = "#E5D9AE";
  const SANS = '"Montserrat", Arial, Helvetica, sans-serif';
  const SERIF = '"Cinzel", Georgia, "Times New Roman", serif';
  const SCRIPT = '"Great Vibes", "Snell Roundhand", cursive';
  const FONT_CSS = "https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Great+Vibes&family=Montserrat:wght@500;600;700;800&display=swap";

  const DEFAULT_DIRECTOR = "Dr. Osmaan Mohamed Ibraahin";
  const autoRef = d => "REF-" + String(d.receipt_number || d.payment_reference || d.invoice_number || "").replace(/[^A-Za-z0-9]/g, "").slice(-10).toUpperCase();

  let logoPromise = null, jsPdfPromise = null;

  /* ---------- helpers ---------- */
  const money = (n, cur) => `${cur || "USD"} ${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  function fdate(v) {
    if (!v) return "—";
    const d = new Date(String(v).length <= 10 ? `${v}T00:00:00` : v);
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" });
  }
  const safe = v => String(v || "document").replace(/[^\w\-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80);

  function words(n) {
    const a = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
    const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
    const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? "-" + a[x % 10] : "");
    const three = x => (x >= 100 ? a[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " : "") : "") + (x % 100 ? two(x % 100) : "");
    let v = Math.floor(Math.abs(n)); if (v === 0) return "Zero";
    const out = [];
    for (const [u, name] of [[1e9, "Billion"], [1e6, "Million"], [1e3, "Thousand"], [1, ""]]) { const q = Math.floor(v / u); if (q) { out.push(three(q) + (name ? " " + name : "")); v %= u; } }
    const c = Math.round((Math.abs(n) - Math.floor(Math.abs(n))) * 100);
    return out.join(" ") + (c ? ` and ${c}/100` : "");
  }

  /* ---------- assets ---------- */
  function ensureFontLink() {
    if (document.getElementById("gaawowReceiptFonts")) return;
    const l = document.createElement("link"); l.id = "gaawowReceiptFonts"; l.rel = "stylesheet"; l.href = FONT_CSS; document.head.appendChild(l);
  }
  async function ensureFonts() {
    ensureFontLink();
    if (!document.fonts?.load) return;
    try {
      await Promise.all([
        document.fonts.load('800 40px "Cinzel"', "RECEIPT"), document.fonts.load('700 40px "Cinzel"', "RASIID"),
        document.fonts.load('400 40px "Great Vibes"', "Name"),
        document.fonts.load('500 20px "Montserrat"', "Text"), document.fonts.load('700 20px "Montserrat"', "Text"), document.fonts.load('800 20px "Montserrat"', "Text")
      ]);
      await document.fonts.ready;
    } catch (e) { console.warn("Receipt fonts:", e); }
  }
  function loadImg(url, cors) { return new Promise((res, rej) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => rej(new Error("img")); i.src = url; }); }
  function getLogo() {
    if (!logoPromise) logoPromise = (async () => {
      try {
        const r = await fetch(LOGO_URL, { mode: "cors", credentials: "omit" }); if (!r.ok) throw 0;
        const u = URL.createObjectURL(await r.blob()); const img = await loadImg(u); setTimeout(() => URL.revokeObjectURL(u), 10000); return img;
      } catch (e) { try { return await loadImg(LOGO_URL, true); } catch (e2) { return null; } }
    })();
    return logoPromise;
  }
  function getJsPdf() {
    if (window.jspdf?.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (!jsPdfPromise) jsPdfPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
      s.onload = () => window.jspdf?.jsPDF ? resolve(window.jspdf.jsPDF) : (jsPdfPromise = null, reject(new Error("jsPDF lama soo shubin.")));
      s.onerror = () => { jsPdfPromise = null; reject(new Error("jsPDF download failed. Internet hubi.")); };
      document.head.appendChild(s);
    });
    return jsPdfPromise;
  }

  /* ---------- canvas helpers ---------- */
  function rr(ctx, x, y, w, h, r) { const q = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + q, y); ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q); ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath(); }
  function fitSize(ctx, t, maxW, size, fam, wt, min) { let s = size; while (s > min) { ctx.font = `${wt} ${s}px ${fam}`; if (ctx.measureText(t).width <= maxW) return s; s--; } return s; }
  function T(ctx, text, x, y, o) {
    const { size = 24, family = SANS, color = INK, weight = "500", align = "left", maxWidth = null, min = 12, ls = 0, stroke = 0 } = o || {};
    const s = String(text ?? "");
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${ls}px`;
    const fs = maxWidth ? fitSize(ctx, s, maxWidth, size, family, weight, min) : size;
    ctx.font = `${weight} ${fs}px ${family}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "alphabetic"; ctx.fillText(s, x, y);
    if (stroke) { ctx.save(); ctx.lineWidth = stroke; ctx.strokeStyle = color; ctx.lineJoin = "round"; ctx.strokeText(s, x, y); ctx.restore(); }
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
  }
  function gold(ctx, x0, y0, x1, y1) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "#9A7412"); g.addColorStop(.35, "#F2D472"); g.addColorStop(.6, "#D4AF37"); g.addColorStop(1, "#8A650E"); return g; }
  function wrap(ctx, text, maxW, font) { ctx.font = font; const out = []; let cur = ""; for (const w of String(text).split(/\s+/)) { const t = cur ? `${cur} ${w}` : w; if (ctx.measureText(t).width <= maxW) cur = t; else { if (cur) out.push(cur); cur = w; } } if (cur) out.push(cur); return out; }

  /* ---------- verification QR ---------- */
  function verifyUrlFor(d) {
    if (d.verify_url) return d.verify_url;
    try {
      const u = new URL("verify-receipt.html", location.href);
      return `${u.origin}${u.pathname}?no=${encodeURIComponent(d.receipt_number)}`;
    } catch (e) { return ""; }
  }
  /* QR generator is bundled (qrcode-generator 1.4.4, MIT, Kazuhiko Arase) — no CDN needed. */
  const QRGEN = (function () {
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();
    return qrcode;
  })();

  async function getQR(text) {
    if (!text) return null;
    try { const q = QRGEN(0, "M"); q.addData(text, "Byte"); q.make(); return q; }
    catch (e) { console.warn("QR failed:", e); return null; }
  }
  function drawQR(ctx, q, x, y, size) {
    rr(ctx, x - 6, y - 6, size + 12, size + 12, 10); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = LINE; ctx.stroke();
    const n = q.getModuleCount(), cell = size / n; ctx.fillStyle = NAVY;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(x + c * cell, y + r * cell, cell + 0.6, cell + 0.6);
  }
  function arcText(ctx, text, cx, cy, radius, font, color) {
    ctx.save(); ctx.font = font; ctx.fillStyle = color; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const chars = [...text], widths = chars.map(c => ctx.measureText(c).width);
    const total = widths.reduce((a, b) => a + b, 0), extra = (2 * Math.PI * radius - total) / chars.length;
    let ang = -Math.PI / 2;
    chars.forEach((c, i) => {
      const w = widths[i] + extra, a = ang + (w / 2) / radius;
      ctx.save(); ctx.translate(cx + radius * Math.cos(a), cy + radius * Math.sin(a)); ctx.rotate(a + Math.PI / 2); ctx.fillText(c, 0, 0); ctx.restore();
      ang += w / radius;
    });
    ctx.restore();
  }

  /* ---------- models (official receipt = invoice + payment) ---------- */
  function historyRows(d, cur, officialNo) {
    const h = Array.isArray(d.history) ? d.history : [];
    const rows = h.map(x => ({ date: fdate(x.date), method: x.method || "—", ref: x.reference || (x.receipt_no ? "REF-" + String(x.receipt_no).replace(/[^A-Za-z0-9]/g, "").slice(-10).toUpperCase() : "—"), rno: x.receipt_no || "—", amount: money(x.amount, cur), current: !!x.current }));
    return rows;
  }
  function paymentModel(d) {
    const cur = d.currency || "USD";
    const status = String(d.status || "").toLowerCase();
    const official = status === "successful" && d.receipt_number && d.receipt_number !== "NOT ISSUED";
    const amount = Number(d.amount || 0);
    const hasInv = d.invoice_amount !== undefined && d.invoice_amount !== null && d.invoice_amount !== "";
    const total = Number(d.invoice_amount || 0), paid = Number(d.invoice_paid || 0);
    const bal = Math.max(0, total - paid);
    let stamp;
    if (official) stamp = hasInv ? (bal <= 0 ? { t: "PAID IN FULL", c: "#166534" } : { t: "PARTIAL PAYMENT", c: "#B45309" }) : { t: "PAID", c: "#166534" };
    else stamp = { t: (status || "pending").toUpperCase(), c: status === "pending" ? "#B45309" : "#B91C1C" };
    let rows = historyRows(d, cur);
    if (!rows.length) rows = [{ date: fdate(d.payment_date), method: d.payment_method || "—", ref: d.transaction_reference || "—", rno: official ? d.receipt_number : "—", amount: money(amount, cur), current: true }];
    const ref = d.transaction_reference || d.payment_reference || autoRef(d);
    const summary = [];
    if (hasInv) { summary.push(["Amount Required", money(total, cur), INK]); summary.push(["Total Paid to Date", money(paid, cur), "#166534"]); }
    summary.push([official ? "This Payment" : "Payment Amount", money(amount, cur), NAVY, true]);
    if (hasInv) summary.push(["Remaining (Lagarawo)", money(bal, cur), bal > 0 ? "#B91C1C" : "#166534", false, true]);
    return {
      verifyUrl: official ? verifyUrlFor(d) : "",
      title: official ? "OFFICIAL RECEIPT" : "PAYMENT RECORD", subtitle: official ? "RASIIDKA LACAG-BIXINTA" : "XOGTA LACAG-BIXINTA",
      num: official ? d.receipt_number : (d.payment_reference || "—"), numLabel: official ? "RECEIPT NO" : "REFERENCE",
      boxes: [
        { label: "RECEIVED FROM", name: d.student_name || "—", lines: [["Student ID", d.student_id_number || "—"], ["Phone", d.payer_phone || "—"]] },
        { label: "INVOICE DETAILS", lines: [["Invoice No", d.invoice_number || "—"], ["For", d.description || "Payment received"], ["Institution", d.institution_name || "—"]] },
        { label: "PAYMENT DETAILS", lines: [["Date", fdate(d.payment_date)], ["Method", d.payment_method || "—"], ["Reference", ref]] }
      ],
      tableTitle: "PAYMENT HISTORY — THIS INVOICE", rows, summaryTitle: "ACCOUNT SUMMARY", summary,
      banner: { l1: official ? "AMOUNT RECEIVED" : "AMOUNT", a1: money(amount, cur), l2: hasInv ? "REMAINING (LAGARAWO)" : "", a2: hasInv ? (bal > 0 ? money(bal, cur) : "CLEARED ✓") : "", c2: bal > 0 ? "#B91C1C" : "#166534", words: `${words(amount)} ${cur === "USD" ? "US dollars" : cur} only` },
      stamp, note: d.notes || "", sigLeft: d.director_name || DEFAULT_DIRECTOR, leftLabel: "FOUNDER & DIRECTOR", leftSub: d.finance_manager_name ? `Processed by: ${d.finance_manager_name}` : "Gaawow Academy",
      sigRight: d.payer_name || d.student_name || "", rightLabel: "STUDENT / PAYER", rightName: "Gaawow Academy Student",
      institution: d.institution_name || "Gaawow Academy"
    };
  }
  function invoiceModel(d) {
    const cur = d.currency || "USD", amount = Number(d.amount || 0), paid = Number(d.paid_amount || 0);
    const bal = d.balance !== undefined ? Number(d.balance) : Math.max(0, amount - paid);
    const st = String(d.status || "").toLowerCase();
    const stamp = bal <= 0 || st === "paid" ? { t: "PAID", c: "#166534" } : paid > 0 ? { t: "PARTIAL", c: "#B45309" } : { t: "UNPAID", c: "#B91C1C" };
    let rows = historyRows(d, cur);
    if (!rows.length) rows = [{ date: "—", method: "No payments yet", ref: "—", rno: "—", amount: money(0, cur), current: false }];
    return {
      title: "INVOICE", subtitle: "FAATUURADDA LACAGTA", num: d.invoice_number || "—", numLabel: "INVOICE NO",
      boxes: [
        { label: "BILLED TO", name: d.student_name || "—", lines: [["Student ID", d.student_id_number || "—"], ["Institution", d.institution_name || "—"]] },
        { label: "INVOICE DETAILS", lines: [["Invoice No", d.invoice_number || "—"], ["For", d.description || "Education fees"], ["Status", String(d.status || "—").toUpperCase()]] },
        { label: "DATES", lines: [["Issued", fdate(d.issue_date)], ["Due", fdate(d.due_date)], ["Currency", cur]] }
      ],
      tableTitle: "PAYMENTS RECEIVED", rows, summaryTitle: "ACCOUNT SUMMARY",
      summary: [["Amount Required", money(amount, cur), INK], ["Total Paid to Date", money(paid, cur), "#166534"], ["Remaining (Lagarawo)", money(bal, cur), bal > 0 ? "#B91C1C" : "#166534", true, true]],
      banner: { l1: "TOTAL PAID", a1: money(paid, cur), l2: "REMAINING (LAGARAWO)", a2: bal > 0 ? money(bal, cur) : "CLEARED ✓", c2: bal > 0 ? "#B91C1C" : "#166534", words: `${words(bal)} ${cur === "USD" ? "US dollars" : cur} still due` },
      stamp, note: d.notes || "", sigLeft: d.director_name || DEFAULT_DIRECTOR, leftLabel: "FOUNDER & DIRECTOR", leftSub: d.finance_manager_name ? `Issued by: ${d.finance_manager_name}` : "Gaawow Academy",
      sigRight: d.payer_name || d.student_name || "", rightLabel: "STUDENT / PARENT", rightName: "Gaawow Academy Student",
      institution: d.institution_name || "Gaawow Academy"
    };
  }

  /* ---------- draw: royal navy & gold landscape receipt ---------- */
  function diamond(ctx, x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); }

  function fitLogo(ctx, img, x, y, size) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(size / iw, size / ih);
    ctx.drawImage(img, x + (size - iw * k) / 2, y + (size - ih * k) / 2, iw * k, ih * k);
  }

  function draw(ctx, m, logo, opts) {
    opts = opts || {};
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    const G = "#F2D472";
    const navy = (x0, y0, x1, y1) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "#06123A"); g.addColorStop(.55, "#0B2A6B"); g.addColorStop(1, "#06123A"); return g; };
    const panel = (x, y, w, h, r, fill, line) => { rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); if (line) { ctx.lineWidth = line; ctx.strokeStyle = gold(ctx, x, y, x + w, y + h); ctx.stroke(); } };
    const card = (x, y, w, h, title, icon) => {
      ctx.save(); ctx.shadowColor = "rgba(10,26,68,.18)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4; panel(x, y, w, h, 16, "#FFFFFF"); ctx.restore();
      ctx.save(); rr(ctx, x, y, w, h, 16); ctx.clip(); ctx.fillStyle = navy(x, y, x + w, y); ctx.fillRect(x, y, w, 52); ctx.restore();
      ctx.lineWidth = 2.5; ctx.strokeStyle = gold(ctx, x, y, x + w, y + h); rr(ctx, x, y, w, h, 16); ctx.stroke();
      T(ctx, icon, x + 22, y + 36, { size: 26, color: G });
      T(ctx, title, x + 66, y + 35, { size: 21, color: "#fff", weight: "800", maxWidth: w - 80 });
    };

    const bg = ctx.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#FFFFFF"); bg.addColorStop(1, "#F6F1E4");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    /* header with golden wave */
    const wave = (dy) => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 190 + dy); ctx.bezierCurveTo(1180, 250 + dy, 900, 170 + dy, 620, 205 + dy); ctx.bezierCurveTo(380, 236 + dy, 170, 240 + dy, 0, 175 + dy); ctx.closePath(); };
    wave(14); ctx.fillStyle = gold(ctx, 0, 0, W, 240); ctx.fill();
    wave(4); ctx.fillStyle = "#FFF6D8"; ctx.fill();
    wave(0); ctx.fillStyle = navy(0, 0, W, 220); ctx.fill();

    ctx.save(); ctx.beginPath(); ctx.arc(150, 108, 90, 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = gold(ctx, 60, 18, 240, 198); ctx.stroke(); ctx.clip();
    if (logo) fitLogo(ctx, logo, 66, 24, 168); else T(ctx, "G", 150, 148, { size: 120, family: SERIF, color: GOLD_D, weight: "800", align: "center" });
    ctx.restore();

    T(ctx, "GAAWOW ACADEMY", 672, 82, { size: 66, family: SERIF, color: gold(ctx, 320, 25, 1000, 110), weight: "800", align: "center", maxWidth: 780 });
    T(ctx, "Ilayska Aqoonta iyo Xirfadda", 672, 135, { size: 33, family: 'Georgia, "Times New Roman", serif', color: "#fff", weight: "italic 700", align: "center", maxWidth: 520 });
    ctx.fillStyle = gold(ctx, 320, 0, 1020, 0); ctx.fillRect(318, 122, 72, 3); ctx.fillRect(954, 122, 72, 3);
    T(ctx, CONTACT.address, 672, 177, { size: 24, color: G, weight: "700", align: "center" });

    /* title box */
    panel(1102, 30, 408, 176, 26, navy(1102, 30, 1510, 206), 3);
    T(ctx, m.title, 1306, 86, { size: 38, family: SERIF, color: "#fff", weight: "800", align: "center", maxWidth: 376, min: 20 });
    ctx.fillStyle = gold(ctx, 1130, 0, 1480, 0); ctx.fillRect(1134, 104, 344, 3);
    T(ctx, `${m.numLabel === "INVOICE NO" ? "Invoice No" : m.numLabel === "REFERENCE" ? "Reference" : "Receipt No"}: ${m.num}`, 1306, 142, { size: 19, color: "#fff", weight: "700", align: "center", maxWidth: 380, min: 10 });
    const dl = m.boxes[2].lines[0];
    T(ctx, `📅 ${dl[0] === "Date" ? "Payment Date" : dl[0]}: ${dl[1]}`, 1306, 180, { size: 19, color: "#fff", weight: "600", align: "center", maxWidth: 380 });

    /* three cards */
    const cy = 246, ch = 186, xs = [26, 510, 1052], ws = [458, 516, 458], icons = ["👤", "🧾", "💳"];
    m.boxes.forEach((b, i) => {
      const x = xs[i], w = ws[i];
      card(x, cy, w, ch, b.label, icons[i]);
      let ly = cy + 86, step = 37, vx = x + 150;
      if (b.name) { T(ctx, b.name, x + w / 2, cy + 103, { size: 46, family: SCRIPT, color: NAVY, weight: "400", align: "center", stroke: .9, maxWidth: w - 36, min: 22 }); ly = cy + 141; step = 31; }
      b.lines.forEach((l, j) => {
        const y = ly + j * step;
        T(ctx, `${l[0]}:`, x + 24, y, { size: 19, color: NAVY2, weight: "700", maxWidth: 118 });
        T(ctx, l[1], vx, y, { size: 20, color: INK, weight: "800", maxWidth: w - 164, min: 10 });
      });
    });

    /* payment history */
    const tx = 26, tw = 1066, ty = 456, rh = 40;
    let rows = m.rows, extra = 0; if (rows.length > 4) { extra = rows.length - 4; rows = rows.slice(-4); }
    const th = 52 + 40 + rows.length * rh;
    card(tx, ty, tw, th, m.tableTitle, "🕘");
    ctx.fillStyle = "#0B2A6B"; ctx.fillRect(tx + 2, ty + 54, tw - 4, 38);
    const edges = [0, 58, 220, 370, 636, 916, tx + tw - tx];
    const mid = i => tx + (edges[i] + edges[i + 1]) / 2;
    ["#", "DATE", "METHOD", "REFERENCE", "RECEIPT NO", "AMOUNT"].forEach((h, i) => T(ctx, h, mid(i), ty + 79, { size: 16, color: "#fff", weight: "800", align: "center" }));
    rows.forEach((r, j) => {
      const y = ty + 92 + j * rh;
      if (r.current) { ctx.fillStyle = "#FBE7AE"; ctx.fillRect(tx + 2, y, tw - 4, rh - 2); }
      [String(extra + j + 1), r.date, r.method, r.ref, r.rno, r.amount].forEach((v, i) =>
        T(ctx, v, mid(i), y + 27, { size: i === 5 ? 20 : i === 4 ? 15 : 18, color: i === 5 ? NAVY : INK, weight: "800", align: "center", maxWidth: edges[i + 1] - edges[i] - 14, min: 8 }));
      ctx.fillStyle = "#E5D9AE"; ctx.fillRect(tx + 2, y + rh - 2, tw - 4, 1);
    });
    if (extra) T(ctx, `+ ${extra} earlier`, tx + tw - 20, ty + 35, { size: 15, color: G, weight: "700", align: "right" });

    /* account summary */
    const sx = 1116, sw = 394, srh = 39;
    card(sx, 448, sw, 54 + m.summary.length * srh + 6, m.summaryTitle, "💰");
    m.summary.forEach((r, i) => {
      const y = 502 + i * srh;
      if (r[3]) { ctx.fillStyle = "#FBE7AE"; ctx.fillRect(sx + 2, y, sw - 4, srh); }
      T(ctx, r[0], sx + 18, y + 26, { size: 17, color: INK, weight: "700", maxWidth: 208 });
      T(ctx, r[1], sx + sw - 18, y + 27, { size: 20, color: r[2], weight: "800", align: "right", maxWidth: 140, min: 11 });
      ctx.fillStyle = "#E5D9AE"; ctx.fillRect(sx + 2, y + srh - 1, sw - 4, 1);
    });

    /* amount and status ribbons */
    const by = Math.max(676, Math.min(718, ty + th + 26)), bh = 116;
    ctx.fillStyle = gold(ctx, 0, by, W, by + bh);
    ctx.beginPath(); ctx.moveTo(0, by + 38); ctx.bezierCurveTo(300, by + 150, 520, by + 20, 768, by + 76); ctx.bezierCurveTo(1040, by + 140, 1280, by + 30, W, by + 44); ctx.lineTo(W, by + 66); ctx.bezierCurveTo(1280, by + 60, 1040, by + 165, 768, by + 102); ctx.bezierCurveTo(500, by + 45, 290, by + 180, 0, by + 66); ctx.closePath(); ctx.fill();
    panel(50, by, 520, bh, 34, navy(50, by, 570, by + bh), 5);
    T(ctx, "💰", 80, by + 80, { size: 60, color: G });
    T(ctx, m.banner.l1, 190, by + 36, { size: 22, color: "#fff", weight: "800", maxWidth: 350 });
    T(ctx, m.banner.a1, 190, by + 94, { size: 56, family: SERIF, color: G, weight: "800", maxWidth: 355, min: 22 });
    panel(1040, by + 8, 460, bh - 14, 34, navy(1040, by, 1500, by + bh), 5);
    const paidOk = /^PAID/.test(m.stamp.t), sc = paidOk ? G : /^PARTIAL/.test(m.stamp.t) || m.stamp.t === "PENDING" ? "#FDBA74" : "#FCA5A5";
    ctx.beginPath(); ctx.arc(1104, by + 59, 32, 0, 7); ctx.lineWidth = 5; ctx.strokeStyle = sc; ctx.stroke();
    T(ctx, paidOk ? "✓" : "!", 1104, by + 74, { size: 42, color: sc, weight: "800", align: "center" });
    T(ctx, "STATUS", 1158, by + 44, { size: 22, color: "#fff", weight: "800" });
    T(ctx, m.stamp.t, 1158, by + 86, { size: 34, family: SERIF, color: sc, weight: "800", maxWidth: 322, min: 16 });

    /* golden seal */
    ctx.save(); ctx.translate(780, by + 62);
    ctx.shadowColor = "rgba(120,85,10,.45)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
    ctx.beginPath(); for (let i = 0; i < 96; i++) { const r = i % 2 ? 112 : 120, a = Math.PI * 2 * i / 96; ctx.lineTo(r * Math.cos(a), r * Math.sin(a)); }
    ctx.closePath(); ctx.fillStyle = gold(ctx, -120, -120, 120, 120); ctx.fill(); ctx.shadowColor = "transparent";
    ctx.beginPath(); ctx.arc(0, 0, 100, 0, 7); ctx.fillStyle = "#FBEBB0"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = "#8A650E"; ctx.stroke();
    arcText(ctx, "GAAWOW ACADEMY ★ OFFICIAL • EMS ★ ", 0, 0, 85, `800 15px ${SANS}`, NAVY);
    ctx.beginPath(); ctx.arc(0, 0, 70, 0, 7); ctx.fillStyle = "#FFFDF3"; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
    if (logo) fitLogo(ctx, logo, -60, -62, 120); else T(ctx, "G", 0, 30, { size: 90, family: SERIF, color: GOLD_D, weight: "800", align: "center" });
    ctx.beginPath(); ctx.moveTo(-148, 66); ctx.lineTo(148, 66); ctx.lineTo(128, 93); ctx.lineTo(148, 120); ctx.lineTo(-148, 120); ctx.lineTo(-128, 93); ctx.closePath();
    ctx.fillStyle = paidOk ? navy(-148, 66, 148, 120) : m.stamp.c; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = gold(ctx, -148, 66, 148, 120); ctx.stroke();
    const word = paidOk ? "PAID" : /^PARTIAL/.test(m.stamp.t) ? "PARTIAL" : m.stamp.t;
    T(ctx, `★ ${word} ★`, 0, 106, { size: 36, family: SERIF, color: G, weight: "800", align: "center", maxWidth: 240, min: 14 });
    ctx.restore();

    /* signatures */
    const gy = 904;
    ctx.fillStyle = gold(ctx, 0, 0, W, 0); ctx.fillRect(70, gy, 390, 3); ctx.fillRect(W - 466, gy, 390, 3);
    [[265, m.sigLeft, m.leftLabel, m.leftSub], [W - 271, m.sigRight, m.rightLabel, ""]].forEach(([x, sig, label, sub]) => {
      T(ctx, sig, x, gy - 12, { size: 42, family: SCRIPT, color: NAVY, weight: "400", align: "center", stroke: .7, maxWidth: 385, min: 16 });
      T(ctx, label, x, gy + 28, { size: 19, color: NAVY, weight: "800", align: "center" });
      if (sub) T(ctx, sub, x, gy + 47, { size: 12, color: MUTED, align: "center", maxWidth: 400, min: 9 });
    });
    if (m.note) T(ctx, `Note: ${m.note}`, 50, by + bh + 26, { size: 14, color: MUTED, weight: "600", maxWidth: 460, min: 9 });
    /* footer */
    const foot = dy => { ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, 946 + dy); ctx.bezierCurveTo(380, 990 + dy, 720, 940 + dy, 1020, 958 + dy); ctx.bezierCurveTo(1250, 972 + dy, 1400, 962 + dy, W, 934 + dy); ctx.lineTo(W, H); ctx.closePath(); };
    foot(0); ctx.fillStyle = gold(ctx, 0, 940, W, H); ctx.fill();
    foot(9); ctx.fillStyle = navy(0, 955, W, H); ctx.fill();
    T(ctx, `📍 ${CONTACT.address}`, 90, H - 22, { size: 22, color: "#fff", maxWidth: 400 });
    T(ctx, `📞 ${CONTACT.phones.join(" | ")}`, W / 2 + 20, H - 22, { size: 22, color: "#fff", align: "center", maxWidth: 500 });
    T(ctx, `✉ ${CONTACT.email}`, W - 70, H - 22, { size: 22, color: "#fff", align: "right", maxWidth: 420 });
    ctx.lineWidth = 4; ctx.strokeStyle = gold(ctx, 0, 0, W, H); ctx.strokeRect(5, 5, W - 10, H - 10);

    /* framed verification QR: white quiet zone keeps it scannable */
    if (opts.qr) {
      ctx.save(); ctx.shadowColor = "rgba(10,26,68,.28)"; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
      rr(ctx, 492, 837, 120, 132, 12); ctx.fillStyle = "#fff"; ctx.fill(); ctx.restore();
      rr(ctx, 492, 837, 120, 132, 12); ctx.lineWidth = 3; ctx.strokeStyle = gold(ctx, 492, 837, 612, 969); ctx.stroke();
      const q = opts.qr, n = q.getModuleCount(), cell = 98 / n;
      ctx.fillStyle = NAVY;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(503 + c * cell, 845 + r * cell, cell + 0.4, cell + 0.4);
      T(ctx, "SCAN TO VERIFY", 552, 961, { size: 11, color: NAVY, weight: "800", align: "center" });
    }

    /* official logo, centred under the seal */
    if (logo) {
      ctx.beginPath(); ctx.arc(780, 938, 39, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = gold(ctx, 741, 899, 819, 977); ctx.stroke();
      fitLogo(ctx, logo, 753, 911, 54);
    }

    /* tracing watermark (view-only copies): who looked at it and when */
    if (opts.watermark) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      ctx.globalAlpha = 0.085; ctx.fillStyle = NAVY; ctx.font = `800 20px ${SANS}`; ctx.textBaseline = "middle";
      const tw = ctx.measureText(opts.watermark).width + 70;
      ctx.rotate(-0.42);
      for (let y = -400, row = 0; y < H + 600; y += 86, row++) for (let x = -700 + (row % 2) * tw / 2; x < W + 700; x += tw) ctx.fillText(opts.watermark, x, y);
      ctx.restore();
    }
  }

  /* ---------- public: render / download ---------- */
  async function render(kind, data, opts) {
    opts = opts || {};
    await ensureFonts();
    const logo = await getLogo();
    const m = kind === "invoice" ? invoiceModel(data || {}) : paymentModel(data || {});
    const canvas = document.createElement("canvas"); canvas.width = W * SCALE; canvas.height = H * SCALE;
    const ctx = canvas.getContext("2d", { alpha: false }); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    const qr = m.verifyUrl ? await getQR(m.verifyUrl) : null;
    draw(ctx, m, logo, { qr, watermark: opts.watermark || "" }); canvas._model = m; return canvas;
  }
  function baseName(kind, canvas, data) {
    const m = canvas._model; return `GAAWOW-${kind === "invoice" ? "Invoice" : "Receipt"}-${safe(m.num)}-${safe(data.student_name)}`;
  }
  function saveBlobUrl(url, name) { const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  async function download(kind, data, format) {
    const canvas = await render(kind, data); const base = baseName(kind, canvas, data);
    if (format === "png") { saveBlobUrl(canvas.toDataURL("image/png", 1.0), `${base}.png`); return; }
    if (format === "pdf") {
      const J = await getJsPdf(); const pdf = new J({ orientation: "landscape", unit: "mm", format: [MM_W, MM_H], compress: true });
      pdf.addImage(canvas.toDataURL("image/png", 1.0), "PNG", 0, 0, MM_W, MM_H, undefined, "FAST"); pdf.save(`${base}.pdf`); return;
    }
    throw new Error("Download format lama aqoonsan.");
  }
  function printCanvas(canvas) {
    const img = canvas.toDataURL("image/png", 1.0);
    const f = document.createElement("iframe"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(f); const d = f.contentWindow.document;
    d.open(); d.write(`<!doctype html><html><head><title>GAAWOW</title><style>@page{size:${MM_W}mm ${MM_H}mm;margin:0}html,body{margin:0}img{display:block;width:${MM_W}mm;height:${MM_H}mm}</style></head><body><img id="i" src="${img}"></body></html>`); d.close();
    const go = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { console.error(e); } setTimeout(() => f.remove(), 60000); };
    const i = d.getElementById("i"); if (i.complete) setTimeout(go, 200); else i.onload = () => setTimeout(go, 200);
  }

  /* ---------- preview overlay ---------- */
  async function preview(kind, data, opts) {
    opts = opts || {};
    const viewOnly = !!opts.viewOnly;
    const old = document.getElementById("gaawowReceiptOverlay"); if (old) old.remove();
    const ov = document.createElement("div"); ov.id = "gaawowReceiptOverlay";
    ov.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(5,15,45,.88);overflow:auto;padding:14px;font-family:Arial,sans-serif" + (viewOnly ? ";-webkit-user-select:none;user-select:none;-webkit-touch-callout:none" : "");
    const btn = (a, bg, fg, label) => `<button data-a="${a}" style="flex:1;min-width:100px;border:0;border-radius:8px;padding:12px;font-weight:800;background:${bg};color:${fg};cursor:pointer">${label}</button>`;
    ov.innerHTML = `
      <div style="max-width:980px;margin:0 auto">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;position:sticky;top:0;z-index:2;background:rgba(5,15,45,.95);padding:8px 0">
          ${viewOnly ? `<div style="flex:3;color:#F2D472;font-weight:700;font-size:12px;align-self:center">👁 View only — download, print iyo screenshot lama oggola.</div>` : btn("png", "#16A34A", "#fff", "⬇ Download PNG") + btn("pdf", "#D4AF37", "#111827", "⬇ Download PDF") + btn("print", "#e5e7eb", "#111827", "Print")}
          ${btn("close", "#B91C1C", "#fff", "Close")}
        </div>
        <div id="gaawowReceiptBody" style="background:#fff;border-radius:10px;overflow:hidden;min-height:200px;display:flex;align-items:center;justify-content:center;color:#0B1E63;font-weight:700">Preparing...</div>
      </div>`;
    document.body.appendChild(ov);

    let canvas = null, shown = null;
    const cleanups = [];
    const close = () => { cleanups.forEach(f => f()); ov.remove(); };

    if (viewOnly) {
      const stop = e => e.preventDefault();
      ["contextmenu", "dragstart", "selectstart", "copy", "cut"].forEach(t => { ov.addEventListener(t, stop); });
      const keys = e => {
        const k = String(e.key || "").toLowerCase();
        if (k === "printscreen") { try { navigator.clipboard.writeText("GAAWOW — screenshots are not allowed."); } catch (x) { /* ignore */ } e.preventDefault(); }
        if ((e.ctrlKey || e.metaKey) && ["p", "s", "c", "u"].includes(k)) e.preventDefault();
      };
      document.addEventListener("keydown", keys, true); cleanups.push(() => document.removeEventListener("keydown", keys, true));
      /* hide the document whenever the page loses focus (screen-capture tools, app switcher, devtools overlays) */
      const hide = () => { if (shown) shown.style.filter = "blur(28px)"; };
      const reveal = () => { if (shown && document.visibilityState === "visible" && document.hasFocus()) shown.style.filter = "none"; };
      window.addEventListener("blur", hide); window.addEventListener("focus", reveal);
      document.addEventListener("visibilitychange", () => (document.hidden ? hide() : reveal()));
      cleanups.push(() => { window.removeEventListener("blur", hide); window.removeEventListener("focus", reveal); });
      const style = document.createElement("style"); style.textContent = "@media print{body *{display:none!important}}";
      ov.appendChild(style);
    }

    ov.addEventListener("click", async e => {
      if (e.target === ov) return close();
      const a = e.target?.dataset?.a; if (!a) return;
      if (a === "close") return close();
      if (!canvas || viewOnly) return;
      const b = e.target, txt = b.textContent; b.disabled = true;
      try {
        if (a === "print") printCanvas(canvas);
        else await download(kind, data, a);
      } catch (err) { alert(err.message || "Failed"); } finally { b.disabled = false; b.textContent = txt; }
    });

    try {
      canvas = await render(kind, data, { watermark: opts.watermark || "" });
      const body = ov.querySelector("#gaawowReceiptBody"); body.innerHTML = "";
      if (viewOnly) {
        /* a <canvas> (not an <img>) so there is no "save image" menu */
        const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height;
        c.getContext("2d").drawImage(canvas, 0, 0);
        c.style.cssText = "width:100%;height:auto;display:block;pointer-events:none;transition:filter .15s";
        body.appendChild(c); shown = c;
        canvas = null;   /* keep no downloadable copy reachable from the UI */
      } else {
        const img = new Image(); img.src = canvas.toDataURL("image/png"); img.style.cssText = "width:100%;height:auto;display:block"; body.appendChild(img);
      }
    } catch (err) { ov.querySelector("#gaawowReceiptBody").textContent = "Failed: " + (err.message || err); }
  }

  window.GaawowReceipt = {
    payment: (d, o) => preview("payment", d, o),
    invoice: (d, o) => preview("invoice", d, o),
    render, download,
    print: async (kind, data) => printCanvas(await render(kind, data))
  };
})();
