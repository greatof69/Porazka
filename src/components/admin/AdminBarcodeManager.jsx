import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import { createPortal } from "react-dom";
import { PDFDocument, rgb } from "pdf-lib";
import { drawBanglaText, loadBanglaFont } from "bangla-pdf";

const panelStyle = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 16,
  minWidth: 0,
  marginTop: 20,
};

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "10px 12px",
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  fontSize: 14,
};

const buttonStyle = {
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  padding: "9px 13px",
  background: "#fff",
  color: "#0f172a",
  cursor: "pointer",
  fontWeight: 650,
  fontSize: 13,
};

const primaryStyle = {
  ...buttonStyle,
  background: "#1d4ed8",
  borderColor: "#1d4ed8",
  color: "#fff",
};

function BarcodeSvg({ value, height = 54 }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    try {
      JsBarcode(svgRef.current, value, {
        format: "CODE128",
        displayValue: false,
        height,
        width: 1.5,
        margin: 10,
        background: "#ffffff",
        lineColor: "#111827",
      });
    } catch {
      if (svgRef.current) svgRef.current.innerHTML = "";
    }
  }, [value, height]);

  return <svg ref={svgRef} role="img" aria-label={`Barcode ${value}`} />;
}


function createBarcodeSvgMarkup(value, height = 52) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  JsBarcode(svg, value, {
    format: "CODE128",
    displayValue: false,
    height,
    width: 1.5,
    margin: 10,
    background: "#ffffff",
    lineColor: "#111827",
  });
  return new XMLSerializer().serializeToString(svg);
}


let barcodeBanglaFontPromise = null;

function getBarcodeBanglaFont() {
  if (!barcodeBanglaFontPromise) {
    const fontUrl = import.meta.env.BASE_URL + "fonts/Kalpurush.ttf";
    barcodeBanglaFontPromise = fetch(fontUrl)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Could not load the Bengali PDF font.");
        }
        return response.arrayBuffer();
      })
      .then((buffer) => loadBanglaFont(new Uint8Array(buffer)))
      .catch((error) => {
        barcodeBanglaFontPromise = null;
        throw error;
      });
  }
  return barcodeBanglaFontPromise;
}

function triggerBarcodePdfDownload(pdfBytes, filename) {
  const blob = new Blob([pdfBytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

async function downloadUnitBarcodePdf(unit, productTitle) {
  const font = await getBarcodeBanglaFont();
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([300, 170]);

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  JsBarcode(svg, unit.unitId, {
    format: "CODE128",
    displayValue: false,
    height: 52,
    width: 1.5,
    margin: 10,
    background: "#ffffff",
    lineColor: "#111827",
  });

  const viewBox = (svg.getAttribute("viewBox") || "0 0 300 72").split(/\s+/).map(Number);
  const sourceWidth = viewBox[2] || 300;
  const sourceHeight = viewBox[3] || 72;
  const barcodeWidth = 250;
  const barcodeHeight = 68;
  const scale = Math.min(barcodeWidth / sourceWidth, barcodeHeight / sourceHeight);
  const offsetX = (300 - sourceWidth * scale) / 2;
  const offsetY = 58 + (barcodeHeight - sourceHeight * scale) / 2;

  drawBanglaText(page, String(productTitle || "PreBotix"), {
    font,
    x: 20,
    y: 145,
    size: 12,
    color: rgb(0, 0, 0),
    maxWidth: 260,
    align: "left",
  });

  for (const rect of svg.querySelectorAll("rect")) {
    const fill = (rect.getAttribute("fill") || "").toLowerCase();
    if (fill === "#ffffff" || fill === "white" || fill === "none") continue;

    const x = Number(rect.getAttribute("x") || 0);
    const y = Number(rect.getAttribute("y") || 0);
    const width = Number(rect.getAttribute("width") || 0);
    const height = Number(rect.getAttribute("height") || 0);
    if (width <= 0 || height <= 0) continue;

    const pdfX = offsetX + x * scale;
    const pdfY = 170 - (offsetY + (y + height) * scale);

    page.drawRectangle({
      x: pdfX,
      y: pdfY,
      width: width * scale,
      height: height * scale,
      color: rgb(0, 0, 0),
    });
  }

  drawBanglaText(page, String(unit.unitId), {
    font,
    x: 20,
    y: 25,
    size: 11,
    color: rgb(0, 0, 0),
    maxWidth: 260,
    align: "left",
  });

  const pdfBytes = await pdfDoc.save();
  const filename = String(unit.unitId).replace(/[^a-zA-Z0-9_-]/g, "_") + ".pdf";
  return triggerBarcodePdfDownload(pdfBytes, filename);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function printUnitBarcode(unit, productTitle) {
  const popup = window.open("", "_blank", "width=520,height=360");
  if (!popup) return false;
  const svgMarkup = createBarcodeSvgMarkup(unit.unitId, 52);
  popup.document.open();
  popup.document.write(`<!doctype html><html><head><title>${escapeHtml(unit.unitId)}</title><style>
    @page{size:80mm 45mm;margin:3mm}body{font-family:Arial,sans-serif;text-align:center;margin:0;color:#111}
    .title{font-size:12px;font-weight:700;margin:2mm 0}svg{max-width:100%;height:auto;max-height:23mm}
    .unit{font-size:11px;font-weight:700;margin-top:2mm}
  </style></head><body><div class="title">${escapeHtml(productTitle || "PreBotix")}</div>${svgMarkup}<div class="unit">${escapeHtml(unit.unitId)}</div>
  <script>window.onload=()=>{window.focus();window.print();};</script></body></html>`);
  popup.document.close();
  return true;
}

function statusLabel(status, text) {
  const labels = {
    label_created: text("Label created", "লেবেল তৈরি"),
    in_stock: text("In Stock", "স্টকে আছে"),
    reserved: text("Reserved", "অর্ডারের জন্য রিজার্ভ"),
    sold: text("Sold", "বিক্রি হয়েছে"),
  };
  return labels[status] || status;
}

export default function AdminBarcodeManager({
  products = [],
  request,
  lang = "en",
  initialProductId = "",
  onClose,
}) {
  const isBn = String(lang).toLowerCase().startsWith("bn");
  const text = (en, bn) => isBn ? bn : en;

  const ownProducts = useMemo(
    () => products.filter((product) => !product.moveDrop &&
      String(product.source || "").toLowerCase() !== "movedrop"),
    [products]
  );

  const [selectedId, setSelectedId] = useState(String(initialProductId || ""));
  const [units, setUnits] = useState([]);
  const [barcodeViewTab, setBarcodeViewTab] = useState("products");
  const [outputUnits, setOutputUnits] = useState([]);
  const [loadingOutputUnits, setLoadingOutputUnits] = useState(false);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scannerValue, setScannerValue] = useState("");
  const [printBatch, setPrintBatch] = useState([]);
  const [batchQuantities, setBatchQuantities] = useState({});
  const [batchSearch, setBatchSearch] = useState("");
  const [batchGenerating, setBatchGenerating] = useState(false);
  const [sheetColumns, setSheetColumns] = useState(3);
  const [sheetRows, setSheetRows] = useState(8);
  const [sheetGap, setSheetGap] = useState(2);
  const [sheetInset, setSheetInset] = useState(0);
  const [notice, setNotice] = useState(null);
  const scannerRef = useRef(null);
  const unitsRequestRef = useRef(0);

  const selectedProduct = useMemo(
    () => ownProducts.find((product) => String(product.id) === String(selectedId)) || null,
    [ownProducts, selectedId]
  );

  const notify = useCallback((type, message) => setNotice({ type, message }), []);

  const loadUnits = useCallback(async (productId, silent = false) => {
    if (!productId) return;

    const requestId = ++unitsRequestRef.current;

    if (!silent) setLoadingUnits(true);
    try {
      const data = await request(`/barcode/products/${encodeURIComponent(productId)}/units`);

      if (requestId !== unitsRequestRef.current) return;

      setUnits(Array.isArray(data.units) ? data.units : []);
    } catch (error) {
      if (requestId === unitsRequestRef.current && !silent) {
        notify("error", error.message || "Could not load barcode inventory.");
      }
    } finally {
      if (requestId === unitsRequestRef.current && !silent) {
        setLoadingUnits(false);
      }
    }
  }, [request, notify]);

  const loadOutputUnits = useCallback(async (silent = false) => {
    if (!silent) setLoadingOutputUnits(true);
    try {
      const data = await request("/barcode/labels/output");
      setOutputUnits(Array.isArray(data.units) ? data.units : []);
    } catch (error) {
      if (!silent) notify("error", error.message || "Could not load barcode print/download history.");
    } finally {
      if (!silent) setLoadingOutputUnits(false);
    }
  }, [request, notify]);

  const recordOutput = useCallback(async (unitIds, method) => {
    if (!Array.isArray(unitIds) || !unitIds.length) return false;
    try {
      await request("/barcode/labels/output", {
        method: "POST",
        body: JSON.stringify({ unitIds, method }),
      });
      await loadOutputUnits(true);
      return true;
    } catch (error) {
      notify(
        "error",
        `Output action was initiated, but its audit record failed: ${error.message || "Unknown error"}`
      );
      return false;
    }
  }, [request, loadOutputUnits, notify]);

  useEffect(() => {
    if (!initialProductId) return;
    // Synchronize an externally selected product when the admin opens this manager from a product action.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedId(String(initialProductId));
    setUnits([]);
    setPrintBatch([]);
    setNotice(null);
    void loadUnits(initialProductId);
  }, [initialProductId, loadUnits]);


  const scanUnit = async (event) => {
    event?.preventDefault();
    const unitId = scannerValue.trim();
    if (!unitId || scanning) return;
    setScanning(true);
    setNotice(null);
    try {
      const data = await request("/barcode/scan", {
        method: "POST",
        body: JSON.stringify({ unitId }),
      });
      setScannerValue("");
      notify("success", data.message || text("Unit received into warehouse stock.", "Unit warehouse stock-এ যুক্ত হয়েছে।"));
      await loadUnits(selectedProduct.id, true);
    } catch (error) {
      notify("error", error.message || "Barcode scan failed.");
    } finally {
      setScanning(false);
      scannerRef.current?.focus();
    }
  };

  const printLabel = () => {
    if (!printBatch.length) return;
    try {
      window.print();
      void recordOutput(printBatch.map((unit) => unit.unitId), "printed");
    } catch (error) {
      notify("error", error.message || "Could not open the print dialog.");
    }
  };

  const downloadA4BatchPdf = async () => {
    if (!printBatch.length) return;

    try {
      const font = await getBarcodeBanglaFont();
      const pdfDoc = await PDFDocument.create();

      const mmToPt = (value) => value * 72 / 25.4;
      const pageWidth = 595.28;
      const pageHeight = 841.89;
      const gap = mmToPt(sheetGap);
      const pageMargin = mmToPt(7);
      const inset = pageMargin + mmToPt(sheetInset);
      const usableWidth = pageWidth - pageMargin * 2;
      const usableHeight = pageHeight - pageMargin * 2;
      const cellWidth = (usableWidth - mmToPt(sheetInset) * 2 - gap * (sheetColumns - 1)) / sheetColumns;
      const cellHeight = (usableHeight - mmToPt(sheetInset) * 2 - gap * (sheetRows - 1)) / sheetRows;

      for (const batchPage of printPages) {
        const page = pdfDoc.addPage([pageWidth, pageHeight]);

        for (let index = 0; index < batchPage.length; index += 1) {
          const unit = batchPage[index];
          const column = index % sheetColumns;
          const row = Math.floor(index / sheetColumns);
          const x = inset + column * (cellWidth + gap);
          const y = pageHeight - inset - (row + 1) * cellHeight - row * gap;
          const innerPadding = mmToPt(1.5);

          page.drawRectangle({
            x,
            y,
            width: cellWidth,
            height: cellHeight,
            borderColor: rgb(0, 0, 0),
            borderWidth: 0.35,
          });

          const title = String(unit.labelTitle || unit.productTitle || "PreBotix").slice(0, 80);
          const titleY = y + cellHeight - mmToPt(5);

          drawBanglaText(page, title, {
            font,
            x: x + innerPadding,
            y: titleY,
            size: 7,
            color: rgb(0, 0, 0),
            maxWidth: Math.max(1, cellWidth - innerPadding * 2),
            align: "center",
          });

          const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          JsBarcode(svg, unit.unitId, {
            format: "CODE128",
            displayValue: false,
            height: 42,
            width: 1.5,
            margin: 10,
            background: "#ffffff",
            lineColor: "#111827",
          });

          const viewBox = (svg.getAttribute("viewBox") || "0 0 300 62").split(/\s+/).map(Number);
          const sourceWidth = viewBox[2] || 300;
          const sourceHeight = viewBox[3] || 62;
          const maxBarcodeWidth = cellWidth - innerPadding * 2;
          const maxBarcodeHeight = Math.min(cellHeight * 0.48, mmToPt(16));
          const scale = Math.min(maxBarcodeWidth / sourceWidth, maxBarcodeHeight / sourceHeight);
          const barcodeWidth = sourceWidth * scale;
          const barcodeHeight = sourceHeight * scale;
          const barcodeX = x + (cellWidth - barcodeWidth) / 2;
          const barcodeY = y + (cellHeight - barcodeHeight) / 2 - mmToPt(1);

          for (const rect of svg.querySelectorAll("rect")) {
            const fill = (rect.getAttribute("fill") || "").toLowerCase();
            if (fill === "#ffffff" || fill === "white" || fill === "none") continue;

            const rx = Number(rect.getAttribute("x") || 0);
            const ry = Number(rect.getAttribute("y") || 0);
            const rw = Number(rect.getAttribute("width") || 0);
            const rh = Number(rect.getAttribute("height") || 0);
            if (rw <= 0 || rh <= 0) continue;

            const pdfY = barcodeY + (sourceHeight - ry - rh) * scale;
            page.drawRectangle({
              x: barcodeX + rx * scale,
              y: pdfY,
              width: rw * scale,
              height: rh * scale,
              color: rgb(0, 0, 0),
            });
          }

          drawBanglaText(page, String(unit.unitId), {
            font,
            x: x + innerPadding,
            y: y + mmToPt(2.3),
            size: 6.5,
            color: rgb(0, 0, 0),
            maxWidth: Math.max(1, cellWidth - innerPadding * 2),
            align: "center",
          });
        }
      }

      const pdfBytes = await pdfDoc.save();
      const filename = "PreBotix-A4-Barcodes-" + new Date().toISOString().slice(0, 10) + ".pdf";
      triggerBarcodePdfDownload(pdfBytes, filename);
      void recordOutput(printBatch.map((unit) => unit.unitId), "downloaded");
    } catch (error) {
      notify("error", error.message || "Could not generate the A4 barcode PDF.");
    }
  };

  const filteredBatchProducts = ownProducts.filter((product) => {
    const query = batchSearch.trim().toLowerCase();
    return !query || String(product.title || "").toLowerCase().includes(query) ||
      String(product.id || "").includes(query);
  });

  const requestedBatchItems = ownProducts
    .map((product) => ({
      productId: Number(product.id),
      quantity: Number(batchQuantities[product.id] || 0),
    }))
    .filter((item) => item.quantity > 0);
  const requestedBatchTotal = requestedBatchItems.reduce((sum, item) => sum + item.quantity, 0);
  const labelsPerPage = Math.max(1, sheetColumns * sheetRows);
  const printPages = [];
  for (let index = 0; index < printBatch.length; index += labelsPerPage) {
    printPages.push(printBatch.slice(index, index + labelsPerPage));
  }

  const generateBulkLabels = async () => {
    if (batchGenerating || !requestedBatchItems.length) return;
    if (requestedBatchItems.length > 20 || requestedBatchTotal > 500) {
      notify("error", text(
        "A batch supports up to 20 products and 500 labels in total.",
        "একটি Batch-এ সর্বোচ্চ ২০টি Product এবং মোট ৫০০টি Label তৈরি করা যাবে।"
      ));
      return;
    }
    setBatchGenerating(true);
    setNotice(null);
    try {
      const data = await request("/barcode/labels/bulk", {
        method: "POST",
        body: JSON.stringify({ items: requestedBatchItems }),
      });
      if (!Array.isArray(data.units) || data.units.length !== requestedBatchTotal) {
        throw new Error("The server returned an incomplete barcode batch.");
      }
      setPrintBatch(data.units);
      setBatchQuantities({});
      if (selectedProduct) await loadUnits(selectedProduct.id, true);
      notify("success", text(
        `${data.units.length} unique labels created. Ready for A4 printing.`,
        `${data.units.length}টি ইউনিক Unit Label তৈরি হয়েছে। A4 প্রিন্টের জন্য প্রস্তুত।`
      ));
    } catch (error) {
      notify("error", error.message || "Could not create the barcode batch.");
    } finally {
      setBatchGenerating(false);
    }
  };

  return (
    <section id="admin-barcode-inventory" style={panelStyle}>
      <style>{`
        .barcode-unit-table { width:100%; border-collapse:collapse; min-width:820px; font-size:12px; }
        .barcode-unit-table th,.barcode-unit-table td { text-align:left; padding:9px; border-bottom:1px solid #e5e7eb; vertical-align:middle; }
        .barcode-unit-table th { background:#f8fafc; color:#475569; }
        .barcode-print-root { display:none; }
        @media print {
          @page { size:A4 portrait; margin:7mm; }
          html,body { width:210mm !important; margin:0 !important; padding:0 !important; background:#fff !important; }
          body > *:not(.barcode-print-root) { display:none !important; }
          .barcode-print-root { display:block !important; position:static !important; width:196mm !important; margin:0 !important; padding:0 !important; color:#000 !important; background:#fff !important; font-family:Arial,sans-serif !important; }
          .barcode-a4-page { width:196mm !important; height:283mm !important; display:grid !important; box-sizing:border-box !important; page-break-after:always !important; break-after:page !important; }
          .barcode-a4-page:last-child { page-break-after:auto !important; break-after:auto !important; }
          .barcode-sticker { min-width:0 !important; min-height:0 !important; overflow:hidden !important; box-sizing:border-box !important; border:0.25mm solid #222 !important; padding:1.5mm !important; display:flex !important; flex-direction:column !important; justify-content:center !important; align-items:center !important; background:#fff !important; break-inside:avoid !important; }
          .barcode-sticker-empty { border:0 !important; }
          .barcode-sticker svg { display:block !important; width:auto !important; max-width:100% !important; max-height:15mm !important; height:auto !important; }
          .barcode-sticker-title { width:100% !important; font-size:7.5pt !important; line-height:1.1 !important; font-weight:700 !important; text-align:center !important; overflow:hidden !important; }
          .barcode-sticker-unit { width:100% !important; font-size:6.5pt !important; line-height:1.1 !important; font-weight:700 !important; text-align:center !important; overflow-wrap:anywhere !important; }
        }
      `}</style>

      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:14 }}>
        <div>
          <h3 style={{ margin:0, fontSize:18, color:"#0f172a" }}>{text("Barcode Inventory", "Barcode Inventory")}</h3>
          <p style={{ margin:"5px 0 0", color:"#64748b", fontSize:12 }}>{text("Product-specific physical unit labels and warehouse status", "প্রতিটি Product-এর Physical Unit Label ও Warehouse Status")}</p>
        </div>
        <button type="button" style={buttonStyle} onClick={onClose}>{text("Close", "বন্ধ করুন")}</button>
      </div>

      <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:14 }}>
        <button type="button" style={barcodeViewTab === "products" ? primaryStyle : buttonStyle} onClick={() => setBarcodeViewTab("products")}>{text("Product Barcodes", "Product Barcode")}</button>
        <button type="button" style={barcodeViewTab === "outputs" ? primaryStyle : buttonStyle} onClick={() => { setBarcodeViewTab("outputs"); void loadOutputUnits(); }}>{text("Print / PDF History", "Print / PDF History")}</button>
      </div>

      {barcodeViewTab === "products" ? <>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:12 }}>
        <div>
          <label htmlFor="barcode-product-select" style={{ display:"block", fontWeight:700, fontSize:13, marginBottom:7 }}>{text("Product", "পণ্য")}</label>
          <select id="barcode-product-select" value={selectedId} onChange={(event) => {
            const nextId = event.target.value;
            ++unitsRequestRef.current;
            setSelectedId(nextId);
            setUnits([]);
            setPrintBatch([]);
            setNotice(null);
            if (nextId) void loadUnits(nextId);
          }} style={inputStyle}>
            <option value="">{text("Choose a product...", "পণ্য নির্বাচন করুন...")}</option>
            {ownProducts.map((product) => <option key={product._id || product.id} value={product.id}>#{product.id} â€” {product.title}</option>)}
          </select>
        </div>
      </div>

      <div style={{ marginTop:16, padding:14, border:"1px solid #cbd5e1", borderRadius:11, background:"#f8fafc" }}>
        <div style={{ display:"flex", justifyContent:"space-between", gap:10, flexWrap:"wrap", alignItems:"center" }}>
          <div>
            <strong style={{ color:"#0f172a", fontSize:14 }}>{text("Bulk A4 Sticker Printing", "একসঙ্গে A4 Sticker Print")}</strong>
            <p style={{ margin:"4px 0 0", color:"#64748b", fontSize:11 }}>{text("Set a separate quantity for each product. Leave 0 for products you do not want.", "প্রতিটি Product-এর Quantity আলাদা দিন। যেটি Print করবেন না সেটি ০ রাখুন।")}</p>
          </div>
          <div style={{ fontSize:12, fontWeight:750, color:"#1d4ed8" }}>{requestedBatchItems.length} {text("products", "টি Product")} · {requestedBatchTotal} {text("labels", "টি Label")}</div>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))", gap:9, marginTop:12 }}>
          <div>
            <label htmlFor="barcode-batch-search" style={{ display:"block", fontSize:11, fontWeight:700, marginBottom:5 }}>{text("Find product", "Product খুঁজুন")}</label>
            <input id="barcode-batch-search" value={batchSearch} onChange={(event) => setBatchSearch(event.target.value)} placeholder={text("Search title or ID", "নাম বা ID দিয়ে খুঁজুন")} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="barcode-sheet-columns" style={{ display:"block", fontSize:11, fontWeight:700, marginBottom:5 }}>{text("Columns", "Column সংখ্যা")}</label>
            <select id="barcode-sheet-columns" value={sheetColumns} onChange={(event) => setSheetColumns(Number(event.target.value))} style={inputStyle}>
              {[2,3,4,5].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="barcode-sheet-rows" style={{ display:"block", fontSize:11, fontWeight:700, marginBottom:5 }}>{text("Rows", "Row সংখ্যা")}</label>
            <select id="barcode-sheet-rows" value={sheetRows} onChange={(event) => setSheetRows(Number(event.target.value))} style={inputStyle}>
              {[4,5,6,7,8,9,10,11,12].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="barcode-sheet-gap" style={{ display:"block", fontSize:11, fontWeight:700, marginBottom:5 }}>{text("Gap (mm)", "ঘরের Gap (mm)")}</label>
            <input id="barcode-sheet-gap" type="number" min="0" max="8" step="0.5" value={sheetGap} onChange={(event) => setSheetGap(Math.min(8, Math.max(0, Number(event.target.value) || 0)))} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="barcode-sheet-inset" style={{ display:"block", fontSize:11, fontWeight:700, marginBottom:5 }}>{text("Inner margin (mm)", "ভেতরের Margin (mm)")}</label>
            <input id="barcode-sheet-inset" type="number" min="0" max="12" step="0.5" value={sheetInset} onChange={(event) => setSheetInset(Math.min(12, Math.max(0, Number(event.target.value) || 0)))} style={inputStyle} />
          </div>
        </div>
        <div style={{ maxHeight:310, overflowY:"auto", marginTop:10, border:"1px solid #e2e8f0", borderRadius:8, background:"#fff" }}>
          <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
            <thead><tr style={{ position:"sticky", top:0, background:"#f1f5f9", zIndex:1 }}><th style={{ textAlign:"left", padding:8 }}>{text("Product", "পণ্য")}</th><th style={{ textAlign:"right", padding:8, width:110 }}>{text("Quantity", "পরিমাণ")}</th></tr></thead>
            <tbody>{filteredBatchProducts.map((product) => <tr key={product._id || product.id} style={{ borderTop:"1px solid #e2e8f0" }}>
              <td style={{ padding:8, minWidth:0 }}><div style={{ fontWeight:700, color:"#0f172a" }}>#{product.id} â€” {product.title}</div><div style={{ color:"#64748b", fontSize:10 }}>{product.category || ""}</div></td>
              <td style={{ padding:8 }}><input aria-label={`${product.title} print quantity`} type="number" min="0" max="500" step="1" value={batchQuantities[product.id] ?? 0} onChange={(event) => setBatchQuantities((current) => ({ ...current, [product.id]: Math.min(500, Math.max(0, Math.floor(Number(event.target.value) || 0))) }))} style={{ ...inputStyle, textAlign:"right", padding:"7px 8px" }} /></td>
            </tr>)}</tbody>
          </table>
          {filteredBatchProducts.length === 0 && <p style={{ padding:12, color:"#64748b", fontSize:12 }}>{text("No matching products.", "কোনো Product পাওয়া যায়নি।")}</p>}
        </div>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:9, flexWrap:"wrap", marginTop:11 }}>
          <span style={{ color:"#64748b", fontSize:11 }}>{text("Default: 3 columns × 8 rows (24 stickers per A4). Each sticker has an equal gap and border cut-line.", "ডিফল্ট: ৩ Column × ৮ Row (প্রতি A4-এ ২৪টি Sticker)। প্রতিটি Sticker-এর মাঝে সমান Gap ও Border Cut-line থাকবে।")}</span>
          <button type="button" style={primaryStyle} disabled={batchGenerating || requestedBatchTotal < 1} onClick={generateBulkLabels}>{batchGenerating ? text("Generating batch...", "Batch তৈরি হচ্ছে...") : text("Generate Selected & Prepare A4", "নির্বাচিত Barcode তৈরি করুন")}</button>
        </div>
      </div>

      {notice && <div role="status" style={{ marginTop:13, padding:11, borderRadius:8, background:notice.type === "error" ? "#fef2f2" : "#ecfdf5", color:notice.type === "error" ? "#b91c1c" : "#047857", border:`1px solid ${notice.type === "error" ? "#fecaca" : "#a7f3d0"}`, fontSize:13, overflowWrap:"anywhere" }}>{notice.message}</div>}

      {printBatch.length > 0 && <div style={{ marginTop:14, border:"1px solid #bfdbfe", background:"#eff6ff", borderRadius:10, padding:13 }}>
        <strong style={{ fontSize:13 }}>{text("A4 barcode batch ready", "A4 Barcode Batch প্রস্তুত")}</strong>
        <p style={{ margin:"6px 0 10px", color:"#334155", fontSize:12 }}>
          {printBatch.length} {text("labels", "টি Label")} · {printPages.length} {text("A4 page(s)", "টি A4 Page")} · {sheetColumns} × {sheetRows} {text("grid", "Sticker Grid")}
        </p>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
          <button type="button" style={primaryStyle} onClick={printLabel}>{text("Print A4 Sticker Sheet", "A4 Sticker Sheet Print করুন")}</button>
          <button type="button" style={buttonStyle} onClick={downloadA4BatchPdf}>{text("Download PDF", "PDF ডাউনলোড")}</button>
        </div>
      </div>}

      {selectedProduct && <>
        <div style={{ marginTop:16, padding:13, border:"1px solid #dbeafe", borderRadius:10, background:"#eff6ff" }}>
          <strong style={{ display:"block", fontSize:13, marginBottom:8 }}>{text("Warehouse Stock-In Scanner", "Warehouse Stock-In Scanner")}</strong>
          <form onSubmit={scanUnit} style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            <input ref={scannerRef} value={scannerValue} onChange={(event) => setScannerValue(event.target.value)} placeholder={text("Scan Unit ID and press Enter", "Unit ID scan করে Enter চাপুন")} autoComplete="off" style={{ ...inputStyle, flex:"1 1 260px", background:"#fff" }} />
            <button type="submit" style={primaryStyle} disabled={!scannerValue.trim() || scanning}>{scanning ? text("Processing...", "প্রসেস হচ্ছে...") : text("Receive Unit (Stock In)", "Receive Unit (Stock In)")}</button>
          </form>
          <p style={{ margin:"7px 0 0", fontSize:11, color:"#475569" }}>{text("This scanner only receives newly generated labels. It cannot scan an already received, reserved or sold unit into stock again.", "এই Scanner শুধু নতুন Label Stock-In করবে। আগে Stock-In, Reserved বা Sold Unit আবার Stock-In করতে পারবে না।")}</p>
        </div>

        <div style={{ marginTop:20 }}>
          <div style={{ display:"flex", justifyContent:"space-between", gap:8, flexWrap:"wrap", marginBottom:9 }}>
            <strong style={{ fontSize:14 }}>{text("Product Unit Barcode List", "Product Unit Barcode List")}</strong>
            <span style={{ fontSize:12, color:"#64748b" }}>{units.length} {text("units", "টি ইউনিট")}</span>
          </div>
          {loadingUnits ? <p style={{ color:"#64748b", fontSize:13 }}>{text("Loading inventory...", "Inventory লোড হচ্ছে...")}</p> : units.length === 0 ? <p style={{ padding:16, background:"#f8fafc", borderRadius:8, color:"#64748b", fontSize:13 }}>{text("No unit labels have been generated for this product.", "এই Product-এর জন্য এখনও কোনো Unit Label তৈরি করা হয়নি।")}</p> : <div style={{ overflowX:"auto" }}>
            <table className="barcode-unit-table">
              <thead><tr><th>{text("Barcode Image", "Barcode ছবি")}</th><th>Unit ID</th><th>{text("Product", "পণ্য")}</th><th>{text("Status", "অবস্থা")}</th><th>{text("Created", "তৈরি")}</th><th>{text("Received", "Stock-In")}</th><th>{text("Order", "Order")}</th><th>{text("Actions", "কাজ")}</th></tr></thead>
              <tbody>{units.map((unit) => {
                const unitProduct = unit.productRef && typeof unit.productRef === "object" ? unit.productRef : null;
                return <tr key={unit._id || unit.unitId}>
                  <td style={{ minWidth:180 }}><div style={{ background:"#fff", padding:5, display:"inline-block" }}><BarcodeSvg value={unit.unitId} height={42} /></div></td>
                  <td style={{ fontWeight:750, overflowWrap:"anywhere", minWidth:170 }}>{unit.unitId}</td>
                  <td style={{ minWidth:180 }}>{unitProduct?.title || selectedProduct.title}</td>
                  <td><span style={{ display:"inline-block", padding:"4px 7px", borderRadius:20, fontSize:11, fontWeight:750, background:unit.status === "in_stock" ? "#dcfce7" : unit.status === "reserved" ? "#fef3c7" : unit.status === "sold" ? "#dbeafe" : "#f1f5f9", color:unit.status === "in_stock" ? "#166534" : unit.status === "reserved" ? "#92400e" : unit.status === "sold" ? "#1d4ed8" : "#475569" }}>{statusLabel(unit.status, text)}</span></td>
                  <td>{unit.createdAt ? new Date(unit.createdAt).toLocaleString() : "â€”"}</td>
                  <td>{unit.receivedAt ? new Date(unit.receivedAt).toLocaleString() : "â€”"}</td>
                  <td>{unit.orderNumber || "â€”"}</td>
                  <td style={{ minWidth:170 }}>
                    <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                      <button type="button" style={buttonStyle} onClick={() => {
                        try {
                          if (printUnitBarcode(unit, unitProduct?.title || selectedProduct.title)) {
                            void recordOutput([unit.unitId], "printed");
                          } else {
                            notify("error", "The print popup was blocked. Allow popups and try again.");
                          }
                        } catch (error) {
                          notify("error", error.message || "Could not open the unit print window.");
                        }
                      }}>{text("Print", "Print")}</button>
                      <button type="button" style={buttonStyle} onClick={async () => {
                        try {
                          if (await downloadUnitBarcodePdf(unit, unitProduct?.title || selectedProduct.title)) {
                            void recordOutput([unit.unitId], "downloaded");
                          }
                        } catch (error) {
                          notify("error", error.message || "Could not generate the unit PDF.");
                        }
                      }}>{text("Download PDF", "PDF ডাউনলোড")}</button>
                    </div>
                  </td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
        </div>
      </>}

      {!selectedProduct && <p style={{ marginTop:14, color:"#64748b", fontSize:13 }}>{text("Select a product to manage its physical unit barcodes.", "Physical Unit Barcode পরিচালনা করতে একটি Product নির্বাচন করুন।")}</p>}

      <div style={{ marginTop:16, padding:11, borderRadius:8, background:"#fffbeb", color:"#92400e", fontSize:12, lineHeight:1.6 }}>
        <strong>{text("Important:", "গুরুত্বপূর্ণ:")}</strong> {text("Label creation does not increase Product.stock. First scan changes a label_created unit to in_stock. Order checkout reserves in-stock units; order packing verifies those reserved units. A unit becomes Sold only when its order is delivered.", "Barcode Label তৈরি করলে Product.stock বাড়ে না। প্রথম Scan-এ label_created Unit in_stock হয়। Order Checkout-এ In-stock Unit reserve হয়; packing-এ সেই reserved Unit verify হয়। Order Delivered হলে Unit Sold হয়।")}
      </div>

      </> : <div style={{ marginTop:10 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:8, flexWrap:"wrap", marginBottom:10 }}>
          <strong style={{ fontSize:14 }}>{text("Print / PDF Actions", "প্রিন্ট / PDF অ্যাকশন")}</strong>
          <button type="button" style={buttonStyle} onClick={() => void loadOutputUnits()} disabled={loadingOutputUnits}>{loadingOutputUnits ? text("Loading...", "লোড হচ্ছে...") : text("Refresh", "রিফ্রেশ")}</button>
        </div>
        {loadingOutputUnits ? <p style={{ color:"#64748b", fontSize:13 }}>{text("Loading output history...", "Output History লোড হচ্ছে...")}</p> : outputUnits.length === 0 ? <p style={{ padding:16, background:"#f8fafc", borderRadius:8, color:"#64748b", fontSize:13 }}>{text("No barcode print or PDF download actions have been recorded yet.", "এখনও কোনো Barcode Print বা PDF Download Action রেকর্ড করা হয়নি।")}</p> : <div style={{ overflowX:"auto" }}>
          <table className="barcode-unit-table">
            <thead><tr><th>Unit ID</th><th>{text("Product ID", "Product ID")}</th><th>{text("Product", "পণ্য")}</th><th>{text("Output", "ধরন")}</th><th>{text("Output Date", "তারিখ")}</th><th>{text("Current Status", "বর্তমান অবস্থা")}</th><th>{text("Order", "Order")}</th></tr></thead>
            <tbody>{outputUnits.map((unit) => <tr key={unit.unitId}>
              <td style={{ fontWeight:750, overflowWrap:"anywhere" }}>{unit.unitId}</td>
              <td>{unit.productId}</td>
              <td>{unit.productTitle}</td>
              <td>{unit.outputMethod === "printed" ? text("Print Initiated", "Print শুরু করা হয়েছে") : text("PDF Download Initiated", "PDF Download শুরু করা হয়েছে")}</td>
              <td>{unit.outputAt ? new Date(unit.outputAt).toLocaleString() : "â€”"}</td>
              <td>{statusLabel(unit.status, text)}</td>
              <td>{unit.orderNumber || "â€”"}</td>
            </tr>)}</tbody>
          </table>
        </div>}
      </div>}

      {barcodeViewTab === "products" && printBatch.length > 0 && createPortal(
        <div className="barcode-print-root">
          {printPages.map((page, pageIndex) => (
            <div
              className="barcode-a4-page"
              key={`page-${pageIndex}`}
              style={{
                gridTemplateColumns: `repeat(${sheetColumns}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${sheetRows}, minmax(0, 1fr))`,
                gap: `${sheetGap}mm`,
                padding: `${sheetInset}mm`,
              }}
            >
              {Array.from({ length: labelsPerPage }, (_, cellIndex) => {
                const unit = page[cellIndex];
                return unit ? (
                  <div className="barcode-sticker" key={unit.unitId}>
                    <div className="barcode-sticker-title">{unit.labelTitle || unit.productTitle || "PreBotix"}</div>
                    <BarcodeSvg value={unit.unitId} height={42} />
                    <div className="barcode-sticker-unit">{unit.unitId}</div>
                  </div>
                ) : <div className="barcode-sticker barcode-sticker-empty" key={`empty-${pageIndex}-${cellIndex}`} />;
              })}
            </div>
          ))}
        </div>,
        document.body
      )}
    </section>
  );
}
