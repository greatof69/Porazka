import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JsBarcode from "jsbarcode";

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
        margin: 3,
        background: "#ffffff",
        lineColor: "#111827",
      });
    } catch {
      if (svgRef.current) svgRef.current.innerHTML = "";
    }
  }, [value, height]);

  return <svg ref={svgRef} role="img" aria-label={`Barcode ${value}`} />;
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
  const [groupProducts, setGroupProducts] = useState([]);
  const [counts, setCounts] = useState({ total: 0, label_created: 0, in_stock: 0, reserved: 0, sold: 0 });
  const [groupCode, setGroupCode] = useState("");
  const [labelTitle, setLabelTitle] = useState("");
  const [savingLabelTitle, setSavingLabelTitle] = useState(false);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savingGroupCode, setSavingGroupCode] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scannerValue, setScannerValue] = useState("");
  const [printUnit, setPrintUnit] = useState(null);
  const [notice, setNotice] = useState(null);
  const scannerRef = useRef(null);

  const selectedProduct = useMemo(
    () => ownProducts.find((product) => String(product.id) === String(selectedId)) || null,
    [ownProducts, selectedId]
  );

  const notify = useCallback((type, message) => setNotice({ type, message }), []);

  const loadUnits = useCallback(async (productId, silent = false) => {
    if (!productId) return;
    if (!silent) setLoadingUnits(true);
    try {
      const data = await request(`/barcode/products/${encodeURIComponent(productId)}/units`);
      setUnits(Array.isArray(data.units) ? data.units : []);
      setGroupProducts(Array.isArray(data.group?.products) ? data.group.products : []);
      setCounts(data.group?.counts || { total: data.count || 0, label_created: 0, in_stock: 0, reserved: 0, sold: 0 });
      setGroupCode(data.product?.barcodeGroupCode || data.group?.code || "");
      setLabelTitle(data.product?.barcodeLabelTitle || data.product?.title || "");
    } catch (error) {
      if (!silent) notify("error", error.message || "Could not load barcode inventory.");
    } finally {
      if (!silent) setLoadingUnits(false);
    }
  }, [request, notify]);

  useEffect(() => {
    if (!initialProductId) return;
    setSelectedId(String(initialProductId));
    setUnits([]);
    setPrintUnit(null);
    setNotice(null);
    void loadUnits(initialProductId);
  }, [initialProductId, loadUnits]);

  const saveGroupCode = async () => {
    if (!selectedProduct || savingGroupCode) return;
    const value = groupCode.trim().toUpperCase();
    if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(value) || value.length > 72) {
      notify("error", text(
        "Use 1–72 uppercase letters/numbers separated by hyphens.",
        "১–৭২ অক্ষরের বড় হাতের ইংরেজি অক্ষর/সংখ্যা ও hyphen ব্যবহার করুন।"
      ));
      return;
    }
    setSavingGroupCode(true);
    try {
      const data = await request(`/barcode/products/${encodeURIComponent(selectedProduct.id)}/group-code`, {
        method: "PATCH",
        body: JSON.stringify({ barcodeGroupCode: value }),
      });
      notify("success", text(
        `Group code saved. ${data.groupedProductCount || 1} product(s) now share this group.`,
        `Group code সংরক্ষিত। ${data.groupedProductCount || 1}টি Product এখন একই Group-এ।`
      ));
      await loadUnits(selectedProduct.id, true);
    } catch (error) {
      notify("error", error.message || "Could not save product group code.");
    } finally {
      setSavingGroupCode(false);
    }
  };

  const saveLabelTitle = async () => {
    if (!selectedProduct || savingLabelTitle) return;
    const value = labelTitle.trim();
    if (!value || value.length > 200) {
      notify("error", text("Label title must contain 1–200 characters.", "Label Title ১–২০০ অক্ষরের হতে হবে।"));
      return;
    }
    setSavingLabelTitle(true);
    try {
      await request(`/barcode/products/${encodeURIComponent(selectedProduct.id)}/label-title`, {
        method: "PATCH",
        body: JSON.stringify({ barcodeLabelTitle: value }),
      });
      notify("success", text("Barcode label title saved.", "Barcode Label Title সংরক্ষিত হয়েছে।"));
      await loadUnits(selectedProduct.id, true);
    } catch (error) {
      notify("error", error.message || "Could not save barcode label title.");
    } finally {
      setSavingLabelTitle(false);
    }
  };

  const generateLabel = async () => {
    if (!selectedProduct || generating) return;
    setGenerating(true);
    setNotice(null);
    try {
      const data = await request(`/barcode/products/${encodeURIComponent(selectedProduct.id)}/labels`, { method: "POST" });
      if (!data.unit?.unitId) throw new Error("The server did not return a valid Unit ID.");
      setPrintUnit({ ...data.unit, labelTitle: labelTitle || selectedProduct.title, productTitle: selectedProduct.title });
      await loadUnits(selectedProduct.id, true);
      notify("success", text(
        "One unique unit barcode was created. Warehouse stock was not increased.",
        "একটি ইউনিক Unit Barcode তৈরি হয়েছে। Warehouse stock বাড়েনি।"
      ));
    } catch (error) {
      notify("error", error.message || "Could not create barcode label.");
    } finally {
      setGenerating(false);
    }
  };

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
    if (printUnit?.unitId) window.print();
  };

  return (
    <section id="admin-barcode-inventory" style={panelStyle}>
      <style>{`
        .barcode-unit-table { width:100%; border-collapse:collapse; min-width:820px; font-size:12px; }
        .barcode-unit-table th,.barcode-unit-table td { text-align:left; padding:9px; border-bottom:1px solid #e5e7eb; vertical-align:middle; }
        .barcode-unit-table th { background:#f8fafc; color:#475569; }
        .barcode-print-root { display:none; }
        @media print {
          @page { size:80mm 50mm; margin:3mm; }
          body * { visibility:hidden !important; }
          .barcode-print-root,.barcode-print-root * { visibility:visible !important; }
          .barcode-print-root { display:block !important; position:absolute !important; left:0 !important; top:0 !important; width:74mm !important; padding:2mm !important; color:#000 !important; background:#fff !important; font-family:Arial,sans-serif !important; }
          .barcode-print-root svg { max-width:100%; height:auto; }
        }
      `}</style>

      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:14 }}>
        <div>
          <h3 style={{ margin:0, fontSize:18, color:"#0f172a" }}>{text("Barcode Inventory", "Barcode Inventory")}</h3>
          <p style={{ margin:"5px 0 0", color:"#64748b", fontSize:12 }}>{text("Product group, individual unit labels and warehouse status", "Product Group, প্রতিটি Unit-এর Barcode ও Warehouse Status")}</p>
        </div>
        <button type="button" style={buttonStyle} onClick={onClose}>{text("Close", "বন্ধ করুন")}</button>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:12 }}>
        <div>
          <label htmlFor="barcode-product-select" style={{ display:"block", fontWeight:700, fontSize:13, marginBottom:7 }}>{text("Product", "পণ্য")}</label>
          <select id="barcode-product-select" value={selectedId} onChange={(event) => {
            const nextId = event.target.value;
            setSelectedId(nextId);
            setUnits([]);
            setPrintUnit(null);
            setNotice(null);
            if (nextId) void loadUnits(nextId);
          }} style={inputStyle}>
            <option value="">{text("Choose a product...", "পণ্য নির্বাচন করুন...")}</option>
            {ownProducts.map((product) => <option key={product._id || product.id} value={product.id}>#{product.id} — {product.title}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="barcode-group-code" style={{ display:"block", fontWeight:700, fontSize:13, marginBottom:7 }}>{text("Product Group Code", "Product Group Code")}</label>
          <div style={{ display:"flex", gap:7 }}>
            <input id="barcode-group-code" value={groupCode} onChange={(event) => setGroupCode(event.target.value.toUpperCase())} maxLength={72} placeholder="ARD-UNO-R3-SMD-CH340" style={inputStyle} />
            <button type="button" style={buttonStyle} disabled={!selectedProduct || savingGroupCode} onClick={saveGroupCode}>{savingGroupCode ? "..." : text("Save", "Save")}</button>
          </div>
        </div>
      </div>

      {selectedProduct && <>
        <div style={{ marginTop:12, display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:10 }}>
          <div>
            <label htmlFor="barcode-label-title" style={{ display:"block", fontWeight:700, fontSize:13, marginBottom:7 }}>{text("Barcode Label Title", "Barcode Label Title")}</label>
            <div style={{ display:"flex", gap:7 }}>
              <input id="barcode-label-title" value={labelTitle} maxLength={200} onChange={(event) => setLabelTitle(event.target.value)} style={inputStyle} />
              <button type="button" style={buttonStyle} disabled={savingLabelTitle} onClick={saveLabelTitle}>{savingLabelTitle ? "..." : text("Save", "Save")}</button>
            </div>
          </div>
        </div>
        <div style={{ marginTop:12, padding:12, borderRadius:9, background:"#f8fafc", border:"1px solid #e2e8f0" }}>
          <strong style={{ color:"#0f172a" }}>#{selectedProduct.id} — {selectedProduct.title}</strong>
          <p style={{ margin:"5px 0 0", fontSize:11, color:"#64748b", overflowWrap:"anywhere" }}>Product Barcode: {selectedProduct.productBarcode || "Assigned when product is next saved"}</p>
          <p style={{ margin:"5px 0 0", fontSize:12, color:"#64748b" }}>{text("Products sharing this exact group code are shown together. Use different codes for different hardware configurations, such as SMD and DIP.", "একই Group Code-এর Product একসঙ্গে দেখাবে। SMD ও DIP-এর মতো আলাদা Hardware Configuration-এর জন্য আলাদা Code দিন।")}</p>
          {groupProducts.length > 1 && <p style={{ margin:"5px 0 0", fontSize:12, fontWeight:700, color:"#1d4ed8" }}>{text("Grouped products:", "একই Group-এর Product:")} {groupProducts.map((item) => `#${item.id} ${item.title}`).join(" · ")}</p>}
        </div>

        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))", gap:9, marginTop:13 }}>
          {[
            ["Total Units", counts.total, "#0f172a"],
            ["Label Created", counts.label_created, "#64748b"],
            ["In Stock", counts.in_stock, "#047857"],
            ["Reserved", counts.reserved, "#b45309"],
            ["Sold", counts.sold, "#1d4ed8"],
          ].map(([label, value, color]) => <div key={label} style={{ padding:11, border:"1px solid #e5e7eb", borderRadius:9 }}>
            <div style={{ fontSize:11, color:"#64748b" }}>{text(label, ({"Total Units":"মোট ইউনিট","Label Created":"লেবেল তৈরি","In Stock":"স্টকে আছে",Reserved:"রিজার্ভ",Sold:"বিক্রি হয়েছে"})[label] || label)}</div>
            <div style={{ fontSize:23, fontWeight:800, color, fontVariantNumeric:"tabular-nums" }}>{value || 0}</div>
          </div>)}
        </div>

        <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginTop:14 }}>
          <button type="button" style={primaryStyle} disabled={generating || !groupCode.trim()} onClick={generateLabel}>{generating ? text("Generating...", "তৈরি হচ্ছে...") : text("+ Generate Unit Barcode", "+ Unit Barcode তৈরি")}</button>
          <button type="button" style={buttonStyle} disabled={loadingUnits} onClick={() => loadUnits(selectedProduct.id)}>{text("Refresh Inventory", "Inventory Refresh")}</button>
        </div>

        <div style={{ marginTop:16, padding:13, border:"1px solid #dbeafe", borderRadius:10, background:"#eff6ff" }}>
          <strong style={{ display:"block", fontSize:13, marginBottom:8 }}>{text("Warehouse Stock-In Scanner", "Warehouse Stock-In Scanner")}</strong>
          <form onSubmit={scanUnit} style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            <input ref={scannerRef} value={scannerValue} onChange={(event) => setScannerValue(event.target.value)} placeholder={text("Scan Unit ID and press Enter", "Unit ID scan করে Enter চাপুন")} autoComplete="off" style={{ ...inputStyle, flex:"1 1 260px", background:"#fff" }} />
            <button type="submit" style={primaryStyle} disabled={!scannerValue.trim() || scanning}>{scanning ? text("Processing...", "প্রসেস হচ্ছে...") : text("Receive Unit (Stock In)", "Receive Unit (Stock In)")}</button>
          </form>
          <p style={{ margin:"7px 0 0", fontSize:11, color:"#475569" }}>{text("This scanner only receives newly generated labels. It cannot scan an already received, reserved or sold unit into stock again.", "এই Scanner শুধু নতুন Label Stock-In করবে। আগে Stock-In, Reserved বা Sold Unit আবার Stock-In করতে পারবে না।")}</p>
        </div>

        {notice && <div role="status" style={{ marginTop:13, padding:11, borderRadius:8, background:notice.type === "error" ? "#fef2f2" : "#ecfdf5", color:notice.type === "error" ? "#b91c1c" : "#047857", border:`1px solid ${notice.type === "error" ? "#fecaca" : "#a7f3d0"}`, fontSize:13, overflowWrap:"anywhere" }}>{notice.message}</div>}

        {printUnit?.unitId && <div style={{ marginTop:14, border:"1px solid #bfdbfe", background:"#eff6ff", borderRadius:10, padding:13 }}>
          <strong style={{ fontSize:13 }}>{text("New label ready to print", "নতুন Barcode Print-এর জন্য প্রস্তুত")}</strong>
          <div style={{ marginTop:9, background:"#fff", padding:12, borderRadius:8, maxWidth:360 }}>
            <div style={{ fontWeight:800, textAlign:"center", fontSize:13 }}>{printUnit.labelTitle || labelTitle || selectedProduct.title}</div>
            <div style={{ textAlign:"center", marginTop:5 }}><BarcodeSvg value={printUnit.unitId} height={65} /></div>
            <div style={{ textAlign:"center", fontSize:11, fontWeight:750, overflowWrap:"anywhere" }}>{printUnit.unitId}</div>
          </div>
          <button type="button" style={{ ...primaryStyle, marginTop:9 }} onClick={printLabel}>{text("Print This Label", "এই Label Print করুন")}</button>
        </div>}

        <div style={{ marginTop:20 }}>
          <div style={{ display:"flex", justifyContent:"space-between", gap:8, flexWrap:"wrap", marginBottom:9 }}>
            <strong style={{ fontSize:14 }}>{text("Group Unit Barcode List", "Group Unit Barcode List")}</strong>
            <span style={{ fontSize:12, color:"#64748b" }}>{units.length} {text("units", "টি ইউনিট")}</span>
          </div>
          {loadingUnits ? <p style={{ color:"#64748b", fontSize:13 }}>{text("Loading inventory...", "Inventory লোড হচ্ছে...")}</p> : units.length === 0 ? <p style={{ padding:16, background:"#f8fafc", borderRadius:8, color:"#64748b", fontSize:13 }}>{text("No unit labels have been generated for this group.", "এই Group-এর কোনো Unit Barcode এখনো তৈরি হয়নি।")}</p> : <div style={{ overflowX:"auto" }}>
            <table className="barcode-unit-table">
              <thead><tr><th>{text("Barcode Image", "Barcode ছবি")}</th><th>Unit ID</th><th>{text("Product", "পণ্য")}</th><th>{text("Status", "অবস্থা")}</th><th>{text("Created", "তৈরি")}</th><th>{text("Received", "Stock-In")}</th><th>{text("Order", "Order")}</th><th>{text("Action", "কাজ")}</th></tr></thead>
              <tbody>{units.map((unit) => {
                const unitProduct = unit.productRef && typeof unit.productRef === "object" ? unit.productRef : null;
                return <tr key={unit._id || unit.unitId}>
                  <td style={{ minWidth:180 }}><div style={{ background:"#fff", padding:5, display:"inline-block" }}><BarcodeSvg value={unit.unitId} height={42} /></div></td>
                  <td style={{ fontWeight:750, overflowWrap:"anywhere", minWidth:170 }}>{unit.unitId}</td>
                  <td style={{ minWidth:180 }}>{unitProduct?.title || selectedProduct.title}</td>
                  <td><span style={{ display:"inline-block", padding:"4px 7px", borderRadius:20, fontSize:11, fontWeight:750, background:unit.status === "in_stock" ? "#dcfce7" : unit.status === "reserved" ? "#fef3c7" : unit.status === "sold" ? "#dbeafe" : "#f1f5f9", color:unit.status === "in_stock" ? "#166534" : unit.status === "reserved" ? "#92400e" : unit.status === "sold" ? "#1d4ed8" : "#475569" }}>{statusLabel(unit.status, text)}</span></td>
                  <td>{unit.createdAt ? new Date(unit.createdAt).toLocaleString() : "—"}</td>
                  <td>{unit.receivedAt ? new Date(unit.receivedAt).toLocaleString() : "—"}</td>
                  <td>{unit.orderNumber || "—"}</td>
                  <td><button type="button" style={buttonStyle} onClick={() => setPrintUnit({ ...unit, productId:unit.productIdSnapshot, productTitle:unitProduct?.title || selectedProduct.title, labelTitle:unitProduct?.barcodeLabelTitle || labelTitle || unitProduct?.title || selectedProduct.title })}>{text("Print", "Print")}</button></td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
        </div>
      </>}

      {!selectedProduct && <p style={{ marginTop:14, color:"#64748b", fontSize:13 }}>{text("Select a product to manage its barcode group.", "Barcode Group পরিচালনার জন্য Product নির্বাচন করুন।")}</p>}

      <div style={{ marginTop:16, padding:11, borderRadius:8, background:"#fffbeb", color:"#92400e", fontSize:12, lineHeight:1.6 }}>
        <strong>{text("Important:", "গুরুত্বপূর্ণ:")}</strong> {text("Label creation does not increase Product.stock. First scan changes a label_created unit to in_stock. Order checkout reserves in-stock units; order packing verifies those reserved units. A unit becomes Sold only when its order is delivered.", "Barcode Label তৈরি করলে Product.stock বাড়ে না। প্রথম Scan-এ label_created Unit in_stock হয়। Order Checkout-এ In-stock Unit reserve হয়; packing-এ সেই reserved Unit verify হয়। Order Delivered হলে Unit Sold হয়।")}
      </div>

      <div className="barcode-print-root">
        {printUnit?.unitId && <>
          <div style={{ textAlign:"center", fontWeight:800, fontSize:13, marginBottom:3 }}>{printUnit.labelTitle || labelTitle || printUnit.productTitle || selectedProduct?.title}</div>
          <div style={{ textAlign:"center", fontSize:10 }}>Product ID: {printUnit.productId || selectedProduct?.id}</div>
          <div style={{ textAlign:"center" }}><BarcodeSvg value={printUnit.unitId} height={55} /></div>
          <div style={{ textAlign:"center", fontSize:10, fontWeight:700, overflowWrap:"anywhere" }}>{printUnit.unitId}</div>
        </>}
      </div>
    </section>
  );
}
