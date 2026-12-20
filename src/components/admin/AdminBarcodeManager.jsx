import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JsBarcode from "jsbarcode";

const panelStyle = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 16,
  minWidth: 0,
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

function BarcodeSvg({ value, height = 74 }) {
  const svgRef = useRef(null);

  useEffect(() => {
    if (!svgRef.current || !value) return;

    try {
      JsBarcode(svgRef.current, value, {
        format: "CODE128",
        displayValue: true,
        fontSize: 13,
        height,
        margin: 5,
        background: "#ffffff",
        lineColor: "#111827",
      });
    } catch {
      if (svgRef.current) svgRef.current.innerHTML = "";
    }
  }, [value, height]);

  return <svg ref={svgRef} role="img" aria-label={`Barcode ${value}`} />;
}

export default function AdminBarcodeManager({
  products = [],
  request,
  lang = "en",
}) {
  const isBn = String(lang).toLowerCase().startsWith("bn");
  const text = (en, bn) => isBn ? bn : en;

  const ownProducts = useMemo(
    () => products.filter(
      (product) => !product.moveDrop &&
        String(product.source || "").toLowerCase() !== "movedrop"
    ),
    [products]
  );

  const [selectedId, setSelectedId] = useState("");
  const [units, setUnits] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [savingTitle, setSavingTitle] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [labelTitle, setLabelTitle] = useState("");
  const [scannerValue, setScannerValue] = useState("");
  const [printUnit, setPrintUnit] = useState(null);
  const [notice, setNotice] = useState(null);

  const scannerRef = useRef(null);

  const selectedProduct = useMemo(
    () => ownProducts.find(
      (product) => String(product.id) === String(selectedId)
    ) || null,
    [ownProducts, selectedId]
  );

  const notify = useCallback((type, message) => {
    setNotice({ type, message });
  }, []);

  const loadUnits = useCallback(async (productId, silent = false) => {
    if (!productId) {
      setUnits([]);
      return;
    }

    if (!silent) setLoadingUnits(true);

    try {
      const data = await request(
        `/barcode/products/${encodeURIComponent(productId)}/units`
      );

      setUnits(Array.isArray(data.units) ? data.units : []);

      if (data.product?.barcodeLabelTitle) {
        setLabelTitle(data.product.barcodeLabelTitle);
      }
    } catch (error) {
      if (!silent) {
        notify("error", error.message || "Could not load barcode history.");
      }
    } finally {
      if (!silent) setLoadingUnits(false);
    }
  }, [request, notify]);



  const generateLabel = async () => {
    if (!selectedProduct || generating) return;

    setGenerating(true);
    setNotice(null);

    try {
      const data = await request(
        `/barcode/products/${encodeURIComponent(selectedProduct.id)}/labels`,
        { method: "POST" }
      );

      if (!data.unit?.unitId) {
        throw new Error("The server did not return a valid Unit ID.");
      }

      const newUnit = {
        ...data.unit,
        labelTitle: data.unit.labelTitle || labelTitle || selectedProduct.title,
      };

      setPrintUnit(newUnit);
      await loadUnits(selectedProduct.id, true);

      notify(
        "success",
        text(
          "One new unit label was created. Warehouse stock was not increased.",
          "একটি নতুন ইউনিট লেবেল তৈরি হয়েছে। Warehouse stock বাড়েনি।"
        )
      );
    } catch (error) {
      notify("error", error.message || "Could not create barcode label.");
    } finally {
      setGenerating(false);
    }
  };

  const saveLabelTitle = async () => {
    if (!selectedProduct || savingTitle) return;

    const value = labelTitle.trim();

    if (!value || value.length > 200) {
      notify("error", text(
        "Label title must contain 1–200 characters.",
        "লেবেল টাইটেল ১–২০০ অক্ষরের হতে হবে।"
      ));
      return;
    }

    setSavingTitle(true);

    try {
      await request(
        `/barcode/products/${encodeURIComponent(selectedProduct.id)}/label-title`,
        {
          method: "PATCH",
          body: JSON.stringify({ barcodeLabelTitle: value }),
        }
      );

      notify("success", text(
        "Barcode label title saved. Actual product title was not changed.",
        "Barcode label title সংরক্ষিত হয়েছে। মূল Product title পরিবর্তন হয়নি।"
      ));

      await loadUnits(selectedProduct.id, true);
    } catch (error) {
      notify("error", error.message || "Could not save label title.");
    } finally {
      setSavingTitle(false);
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

      notify("success", data.message || text(
        "Unit successfully received into warehouse.",
        "ইউনিট সফলভাবে warehouse-এ stock-in হয়েছে।"
      ));

      if (
        selectedProduct &&
        Number(data.unit?.productId) === Number(selectedProduct.id)
      ) {
        await loadUnits(selectedProduct.id, true);
      }
    } catch (error) {
      notify("error", error.message || "Barcode scan failed.");
    } finally {
      setScanning(false);
      scannerRef.current?.focus();
    }
  };

  const printLabel = () => {
    if (!printUnit?.unitId) return;
    window.print();
  };

  const statusLabel = (status) => {
    const labels = {
      label_created: text("Label created", "লেবেল তৈরি"),
      in_stock: text("In stock", "স্টকে আছে"),
      reserved: text("Reserved", "রিজার্ভ"),
      sold: text("Sold", "বিক্রি হয়েছে"),
    };

    return labels[status] || status;
  };

  return (
    <section style={{ ...panelStyle, marginTop: 24 }}>
      <style>{`
        .barcode-manager-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
          gap: 14px;
        }
        .barcode-history-table {
          width: 100%;
          border-collapse: collapse;
          min-width: 620px;
          font-size: 13px;
        }
        .barcode-history-table th,
        .barcode-history-table td {
          text-align: left;
          padding: 10px;
          border-bottom: 1px solid #e5e7eb;
          vertical-align: top;
        }
        .barcode-history-table th {
          background: #f8fafc;
          color: #475569;
        }
        .barcode-print-root {
          display: none;
        }
        @media print {
          @page {
            size: 80mm 50mm;
            margin: 3mm;
          }
          body * {
            visibility: hidden !important;
          }
          .barcode-print-root,
          .barcode-print-root * {
            visibility: visible !important;
          }
          .barcode-print-root {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 74mm !important;
            padding: 2mm !important;
            color: #000 !important;
            background: #fff !important;
            font-family: Arial, sans-serif !important;
          }
          .barcode-print-root svg {
            max-width: 100%;
            height: auto;
          }
        }
      `}</style>

      <div style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 12,
        flexWrap: "wrap",
        alignItems: "center",
        marginBottom: 14,
      }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 18, color: "#0f172a" }}>
            {text("Physical Unit Barcode Inventory", "Physical Unit Barcode Inventory")}
          </h3>
          <p style={{ margin: "5px 0 0", color: "#64748b", fontSize: 12 }}>
            {text(
              "Admin only · Each physical item gets its own unique Unit ID.",
              "শুধু Admin · প্রতিটি physical item-এর আলাদা Unit ID থাকবে।"
            )}
          </p>
        </div>

        <span style={{
          background: "#eff6ff",
          color: "#1d4ed8",
          borderRadius: 20,
          padding: "6px 10px",
          fontSize: 11,
          fontWeight: 750,
        }}>
          CODE128
        </span>
      </div>

      <div className="barcode-manager-grid">
        <div>
          <label htmlFor="barcode-product-select" style={{
            display: "block",
            fontWeight: 700,
            fontSize: 13,
            marginBottom: 7,
          }}>
            {text("Select own product", "নিজস্ব পণ্য নির্বাচন করুন")}
          </label>

          <select
            id="barcode-product-select"
            value={selectedId}
            onChange={(event) => {
              const nextId = event.target.value;
              const nextProduct = ownProducts.find(
                (product) => String(product.id) === String(nextId)
              );

              setSelectedId(nextId);
              setUnits([]);
              setLabelTitle(
                nextProduct?.barcodeLabelTitle || nextProduct?.title || ""
              );
              setPrintUnit(null);
              setNotice(null);

              if (nextProduct) {
                loadUnits(nextProduct.id);
              } else {
                setLoadingUnits(false);
              }
            }}
            style={inputStyle}
          >
            <option value="">
              {text("Choose a product...", "পণ্য নির্বাচন করুন...")}
            </option>
            {ownProducts.map((product) => (
              <option key={product._id || product.id} value={product.id}>
                #{product.id} — {product.title}
              </option>
            ))}
          </select>

          <p style={{ color: "#64748b", fontSize: 12, margin: "7px 0 0" }}>
            {text(
              `${ownProducts.length} own warehouse products available. Supply products are excluded.`,
              `${ownProducts.length}টি নিজস্ব warehouse product পাওয়া গেছে। Supply product বাদ।`
            )}
          </p>
        </div>

        <div>
          <label htmlFor="barcode-scanner-input" style={{
            display: "block",
            fontWeight: 700,
            fontSize: 13,
            marginBottom: 7,
          }}>
            {text("Warehouse barcode scanner", "Warehouse barcode scanner")}
          </label>

          <form onSubmit={scanUnit}>
            <input
              ref={scannerRef}
              id="barcode-scanner-input"
              value={scannerValue}
              onChange={(event) => setScannerValue(event.target.value)}
              placeholder={text(
                "Scan Unit ID and press Enter",
                "Unit ID scan করে Enter চাপুন"
              )}
              autoComplete="off"
              style={inputStyle}
            />

            <button
              type="submit"
              disabled={!scannerValue.trim() || scanning}
              style={{
                ...primaryStyle,
                marginTop: 8,
                width: "100%",
                opacity: !scannerValue.trim() || scanning ? 0.6 : 1,
              }}
            >
              {scanning
                ? text("Processing...", "প্রসেস হচ্ছে...")
                : text("Receive Unit (Stock In)", "Unit Receive (Stock In)")}
            </button>
          </form>
        </div>
      </div>

      {notice && (
        <div role="status" style={{
          marginTop: 14,
          padding: 11,
          borderRadius: 8,
          background: notice.type === "error" ? "#fef2f2" : "#ecfdf5",
          color: notice.type === "error" ? "#b91c1c" : "#047857",
          border: `1px solid ${notice.type === "error" ? "#fecaca" : "#a7f3d0"}`,
          fontSize: 13,
          overflowWrap: "anywhere",
        }}>
          {notice.message}
        </div>
      )}

      {selectedProduct && (
        <>
          <div style={{
            marginTop: 18,
            padding: 13,
            borderRadius: 10,
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
          }}>
            <div style={{ fontWeight: 800, color: "#0f172a" }}>
              #{selectedProduct.id} — {selectedProduct.title}
            </div>
            <div style={{
              marginTop: 5,
              fontSize: 12,
              color: "#64748b",
              overflowWrap: "anywhere",
            }}>
              {text("Product Barcode:", "Product Barcode:")}{" "}
              {selectedProduct.productBarcode || text(
                "Assigned when the product is next saved",
                "পণ্য পরবর্তীবার save হলে তৈরি হবে"
              )}
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <label htmlFor="barcode-label-title" style={{
              display: "block",
              fontWeight: 700,
              fontSize: 13,
              marginBottom: 7,
            }}>
              {text("Barcode label title (editable)", "Barcode label title (পরিবর্তনযোগ্য)")}
            </label>

            <div style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
            }}>
              <input
                id="barcode-label-title"
                value={labelTitle}
                maxLength={200}
                onChange={(event) => setLabelTitle(event.target.value)}
                style={{ ...inputStyle, flex: "1 1 220px" }}
              />
              <button
                type="button"
                style={buttonStyle}
                disabled={savingTitle}
                onClick={saveLabelTitle}
              >
                {savingTitle
                  ? text("Saving...", "সংরক্ষণ হচ্ছে...")
                  : text("Save Label Title", "Label Title সংরক্ষণ")}
              </button>
            </div>
            <p style={{ fontSize: 11, color: "#64748b", margin: "6px 0 0" }}>
              {text(
                "This changes only the barcode label title, not the actual product title.",
                "এটি শুধু barcode label title বদলাবে, মূল Product title নয়।"
              )}
            </p>
          </div>

          <div style={{
            display: "flex",
            gap: 9,
            flexWrap: "wrap",
            marginTop: 16,
          }}>
            <button
              type="button"
              style={primaryStyle}
              disabled={generating}
              onClick={generateLabel}
            >
              {generating
                ? text("Generating...", "তৈরি হচ্ছে...")
                : text("+ Generate One Unit Barcode", "+ একটি Unit Barcode তৈরি")}
            </button>

            <button
              type="button"
              style={buttonStyle}
              disabled={loadingUnits}
              onClick={() => loadUnits(selectedProduct.id)}
            >
              {text("Refresh Unit History", "Unit History রিফ্রেশ")}
            </button>
          </div>

          {printUnit?.unitId && (
            <div style={{
              marginTop: 15,
              border: "1px solid #bfdbfe",
              background: "#eff6ff",
              borderRadius: 10,
              padding: 13,
            }}>
              <div style={{ fontWeight: 750, fontSize: 13 }}>
                {text("New label ready to print", "নতুন লেবেল print করার জন্য প্রস্তুত")}
              </div>
              <div style={{ marginTop: 10, background: "#fff", padding: 12, borderRadius: 8 }}>
                <div style={{ fontWeight: 800, textAlign: "center" }}>
                  {printUnit.labelTitle || labelTitle || selectedProduct.title}
                </div>
                <div style={{ textAlign: "center", fontSize: 12, marginTop: 4 }}>
                  Product ID: {printUnit.productId}
                </div>
                <div style={{ textAlign: "center", overflowX: "auto" }}>
                  <BarcodeSvg value={printUnit.unitId} />
                </div>
                <div style={{
                  textAlign: "center",
                  fontSize: 11,
                  fontWeight: 700,
                  overflowWrap: "anywhere",
                }}>
                  {printUnit.unitId}
                </div>
              </div>
              <button
                type="button"
                style={{ ...primaryStyle, marginTop: 10 }}
                onClick={printLabel}
              >
                {text("Print This Label", "এই লেবেল Print করুন")}
              </button>
            </div>
          )}

          <div style={{ marginTop: 22 }}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 10,
            }}>
              <strong style={{ fontSize: 14 }}>
                {text("Physical Unit History", "Physical Unit History")}
              </strong>
              <span style={{ fontSize: 12, color: "#64748b" }}>
                {units.length} {text("units", "টি ইউনিট")}
              </span>
            </div>

            {loadingUnits ? (
              <p style={{ color: "#64748b", fontSize: 13 }}>
                {text("Loading unit history...", "Unit history লোড হচ্ছে...")}
              </p>
            ) : units.length === 0 ? (
              <p style={{
                padding: 16,
                background: "#f8fafc",
                borderRadius: 8,
                color: "#64748b",
                fontSize: 13,
              }}>
                {text(
                  "No physical-unit labels have been generated for this product.",
                  "এই পণ্যের জন্য এখনো কোনো physical-unit label তৈরি হয়নি।"
                )}
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="barcode-history-table">
                  <thead>
                    <tr>
                      <th>Unit ID</th>
                      <th>{text("Status", "অবস্থা")}</th>
                      <th>{text("Created", "তৈরি হয়েছে")}</th>
                      <th>{text("Received", "Stock-in")}</th>
                      <th>{text("Action", "কাজ")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {units.map((unit) => (
                      <tr key={unit._id || unit.unitId}>
                        <td style={{ fontWeight: 700, overflowWrap: "anywhere" }}>
                          {unit.unitId}
                        </td>
                        <td>
                          <span style={{
                            display: "inline-block",
                            padding: "4px 7px",
                            borderRadius: 20,
                            fontSize: 11,
                            fontWeight: 750,
                            background: unit.status === "in_stock" ? "#dcfce7" : "#f1f5f9",
                            color: unit.status === "in_stock" ? "#166534" : "#475569",
                          }}>
                            {statusLabel(unit.status)}
                          </span>
                        </td>
                        <td>
                          {unit.createdAt
                            ? new Date(unit.createdAt).toLocaleString()
                            : "—"}
                        </td>
                        <td>
                          {unit.receivedAt
                            ? new Date(unit.receivedAt).toLocaleString()
                            : "—"}
                        </td>
                        <td>
                          <button
                            type="button"
                            style={buttonStyle}
                            onClick={() => setPrintUnit({
                              ...unit,
                              productId: selectedProduct.id,
                              labelTitle,
                            })}
                          >
                            {text("Select Label", "Label নির্বাচন")}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <div style={{
        marginTop: 17,
        padding: 11,
        borderRadius: 8,
        background: "#fffbeb",
        color: "#92400e",
        fontSize: 12,
        lineHeight: 1.6,
      }}>
        <strong>{text("Important:", "গুরুত্বপূর্ণ:")}</strong>{" "}
        {text(
          "Generating or printing a label does not increase Product.stock. Only a successful first scan changes the physical unit status to in_stock. Duplicate scans are rejected by the server.",
          "লেবেল তৈরি বা print করলে Product.stock বাড়ে না। প্রথম সফল scan-এ শুধু physical unit-এর status in_stock হয়। Duplicate scan server প্রত্যাখ্যান করে।"
        )}
      </div>

      <div className="barcode-print-root">
        {printUnit?.unitId && (
          <>
            <div style={{
              textAlign: "center",
              fontWeight: 800,
              fontSize: 13,
              marginBottom: 3,
            }}>
              {printUnit.labelTitle || labelTitle || selectedProduct?.title}
            </div>
            <div style={{ textAlign: "center", fontSize: 10 }}>
              Product ID: {printUnit.productId || selectedProduct?.id}
            </div>
            <div style={{ textAlign: "center" }}>
              <BarcodeSvg value={printUnit.unitId} height={55} />
            </div>
            <div style={{
              textAlign: "center",
              fontSize: 10,
              fontWeight: 700,
              overflowWrap: "anywhere",
            }}>
              {printUnit.unitId}
            </div>
          </>
        )}
      </div>
    </section>
  );
}


