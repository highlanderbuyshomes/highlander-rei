"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useCallback, useEffect, useRef, useState } from "react";

type Field = {
  id: string;
  type: string;
  label: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

type Step = "welcome" | "adopt" | "review";

export default function SignatureForm({
  token,
  signerName,
  fields,
  documentLabel,
  address,
  pdfUrl,
}: {
  token: string;
  signerName: string;
  fields: Field[];
  documentLabel: string;
  address: string;
  pdfUrl: string | null;
}) {
  const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const initialsFields = fields.filter((field) => field.type === "initials");
  const textFields = fields.filter((field) => field.type === "text");
  const dateFields = fields.filter((field) => field.type === "date");
  const clickFields = fields.filter((field) => field.type === "signature" || field.type === "initials");
  const firstClickFieldId = clickFields[0]?.id;

  const [step, setStep] = useState<Step>("welcome");
  const [tab, setTab] = useState<"draw" | "type">("type");
  const [typedName, setTypedName] = useState(signerName);
  const [initials, setInitials] = useState(() => signerName.split(/\s+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 4).toUpperCase());
  const [signatureData, setSignatureData] = useState("");
  const [hasDrawing, setHasDrawing] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [signingStarted, setSigningStarted] = useState(false);
  const [appliedFields, setAppliedFields] = useState<string[]>([]);
  const [pages, setPages] = useState<string[]>([]);
  const [pdfLoading, setPdfLoading] = useState(!!pdfUrl);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [textValues, setTextValues] = useState<Record<string, string>>({});

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!pdfUrl || pages.length > 0) return;
    let cancelled = false;

    async function loadPdf() {
      try {
        await new Promise<void>((resolve, reject) => {
          if ((window as any).pdfjsLib) return resolve();
          const script = document.createElement("script");
          script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
          script.onload = () => resolve();
          script.onerror = reject;
          document.head.appendChild(script);
        });
        const lib = (window as any).pdfjsLib;
        lib.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        const pdf = await lib.getDocument({ url: pdfUrl, withCredentials: false }).promise;
        const renderedPages: string[] = [];
        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          const viewport = page.getViewport({ scale: 1.4 * Math.min(2.5, Math.max(1, window.devicePixelRatio || 1)) });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
          renderedPages.push(canvas.toDataURL());
        }
        if (!cancelled) setPages(renderedPages);
      } catch {
        if (!cancelled) setError("The agreement PDF could not be displayed. Please try again.");
      } finally {
        if (!cancelled) setPdfLoading(false);
      }
    }

    loadPdf();
    return () => { cancelled = true; };
  }, [pages.length, pdfUrl]);

  useEffect(() => {
    if (!signingStarted || pages.length === 0 || !firstClickFieldId) return;
    const timeout = window.setTimeout(() => {
      document.getElementById(`sign-field-${firstClickFieldId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 180);
    return () => window.clearTimeout(timeout);
  }, [firstClickFieldId, pages.length, signingStarted]);

  function getPos(e: MouseEvent | TouchEvent, canvas: HTMLCanvasElement) {
    const rect = canvas.getBoundingClientRect();
    const client = "touches" in e ? e.touches[0] : e;
    return {
      x: (client.clientX - rect.left) * (canvas.width / rect.width),
      y: (client.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  const startDraw = useCallback((e: MouseEvent | TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawing.current = true;
    lastPos.current = getPos(e, canvas);
  }, []);

  const draw = useCallback((e: MouseEvent | TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!drawing.current || !canvas || !ctx || !lastPos.current) return;
    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = "#111110";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    lastPos.current = pos;
    setHasDrawing(true);
  }, []);

  const stopDraw = useCallback(() => {
    drawing.current = false;
    lastPos.current = null;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || step !== "adopt" || tab !== "draw") return;
    canvas.addEventListener("mousedown", startDraw);
    canvas.addEventListener("mousemove", draw);
    canvas.addEventListener("mouseup", stopDraw);
    canvas.addEventListener("mouseleave", stopDraw);
    canvas.addEventListener("touchstart", startDraw, { passive: false });
    canvas.addEventListener("touchmove", draw, { passive: false });
    canvas.addEventListener("touchend", stopDraw);
    return () => {
      canvas.removeEventListener("mousedown", startDraw);
      canvas.removeEventListener("mousemove", draw);
      canvas.removeEventListener("mouseup", stopDraw);
      canvas.removeEventListener("mouseleave", stopDraw);
      canvas.removeEventListener("touchstart", startDraw);
      canvas.removeEventListener("touchmove", draw);
      canvas.removeEventListener("touchend", stopDraw);
    };
  }, [draw, startDraw, step, stopDraw, tab]);

  function clearCanvas() {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawing(false);
  }

  function continueToReview() {
    const signature = tab === "type" ? typedName.trim() : canvasRef.current?.toDataURL("image/png") ?? "";
    if (!signature || (tab === "draw" && !hasDrawing) || (initialsFields.length > 0 && !initials.trim())) return;
    setSignatureData(signature);
    setStep("review");
  }

  async function finishSigning() {
    if (!agreed || appliedFields.length !== clickFields.length || !signatureData) return;
    setSubmitting(true);
    setError("");
    const fieldData: Record<string, string> = {};
    initialsFields.forEach((field) => { fieldData[field.id] = initials.trim(); });
    dateFields.forEach((field) => { fieldData[field.id] = today; });
    textFields.forEach((field) => { fieldData[field.id] = textValues[field.id] ?? ""; });

    try {
      const response = await fetch("/api/agreements/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          signerName: typedName.trim(),
          signatureData,
          signatureType: tab,
          fieldData,
          appliedFieldIds: appliedFields,
        }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error ?? "Signing request failed");
      }
      setDone(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "We could not finish signing. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function startSigning() {
    if (clickFields.length === 0) {
      setError("This agreement has no mapped signature or initials fields. Please contact Highlander REI.");
      return;
    }
    setError("");
    setSigningStarted(true);
  }

  function applyField(fieldId: string) {
    if (appliedFields.includes(fieldId)) return;
    const nextApplied = [...appliedFields, fieldId];
    setAppliedFields(nextApplied);
    const nextField = clickFields.find((field) => !nextApplied.includes(field.id));
    if (nextField) {
      window.setTimeout(() => document.getElementById(`sign-field-${nextField.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
    }
  }

  const buttonStyle = (enabled = true): React.CSSProperties => ({
    width: "100%",
    padding: "15px 18px",
    border: "none",
    borderRadius: "12px",
    background: enabled ? "#047c43" : "#d5dbd7",
    color: "#ffffff",
    fontSize: "15px",
    fontWeight: 700,
    cursor: enabled ? "pointer" : "default",
    fontFamily: "inherit",
  });

  if (done) {
    return (
      <section style={{ textAlign: "center", padding: "72px 22px" }}>
        <div style={{ width: 58, height: 58, borderRadius: "50%", background: "#047c43", color: "#fff", display: "grid", placeItems: "center", margin: "0 auto 22px" }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
        </div>
        <h1 style={{ margin: "0 0 10px", fontSize: "25px", letterSpacing: "-0.5px" }}>You&apos;re finished</h1>
        <p style={{ margin: 0, color: "#777781", fontSize: "14px", lineHeight: 1.6 }}>Your signature was recorded on {today}. You will receive the completed document after all parties sign.</p>
      </section>
    );
  }

  const allMarksApplied = clickFields.length > 0 && appliedFields.length === clickFields.length;

  return (
    <div style={{ maxWidth: signingStarted ? "820px" : "520px", margin: "0 auto" }}>
      <div style={{ display: "flex", gap: "6px", marginBottom: "28px" }}>
        {["Start", "Adopt", "Sign"].map((label, index) => {
          const activeIndex = step === "welcome" ? 0 : step === "adopt" ? 1 : 2;
          return (
            <div key={label} style={{ flex: 1 }}>
              <div style={{ height: "3px", borderRadius: "4px", background: index <= activeIndex ? "#047c43" : "#e4e8e5", marginBottom: "7px" }} />
              <span style={{ fontSize: "10px", fontWeight: 700, color: index <= activeIndex ? "#047c43" : "#9aa39d", textTransform: "uppercase", letterSpacing: "0.8px" }}>{label}</span>
            </div>
          );
        })}
      </div>

      {step === "welcome" && (
        <section>
          <p style={{ margin: "0 0 8px", fontSize: "12px", color: "#047c43", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 700 }}>Ready for your signature</p>
          <h1 style={{ margin: "0 0 10px", fontSize: "28px", letterSpacing: "-0.8px", lineHeight: 1.15 }}>{documentLabel}</h1>
          <p style={{ margin: "0 0 26px", color: "#777781", fontSize: "14px", lineHeight: 1.6 }}>{address}</p>
          <div style={{ padding: "18px", border: "1px solid #e8e8ec", borderRadius: "14px", marginBottom: "18px" }}>
            <div style={{ fontSize: "12px", color: "#777781", marginBottom: "5px" }}>Signing as</div>
            <div style={{ fontSize: "15px", fontWeight: 700 }}>{signerName}</div>
          </div>
          <button type="button" onClick={() => setStep("adopt")} style={buttonStyle()}>Review Agreement</button>
          {pdfLoading && <div style={{ padding: "22px 0 4px", color: "#777781", fontSize: "13px", textAlign: "center" }}>Loading agreement…</div>}
          {pdfUrl && pages.length > 0 && (
            <div style={{ marginTop: "18px", background: "#eeeeef", borderRadius: "14px", padding: "10px", maxHeight: "540px", overflowY: "auto" }}>
              {pages.map((dataUrl, pageIndex) => (
                <div key={pageIndex} style={{ marginBottom: pageIndex === pages.length - 1 ? 0 : "10px" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={dataUrl} alt={`Agreement page ${pageIndex + 1}`} style={{ display: "block", width: "100%", height: "auto", boxShadow: "0 3px 12px rgba(0,0,0,0.12)" }} />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {step === "adopt" && (
        <section>
          <h1 style={{ margin: "0 0 7px", fontSize: "25px", letterSpacing: "-0.6px" }}>Choose your signature</h1>
          <p style={{ margin: "0 0 22px", color: "#777781", fontSize: "13px", lineHeight: 1.6 }}>After adopting your signature, you will click each assigned field directly in the agreement. Nothing is signed until you complete those fields.</p>

          <div style={{ display: "flex", background: "#f2f2f4", borderRadius: "12px", padding: "4px", marginBottom: "18px" }}>
            {(["type", "draw"] as const).map((option) => (
              <button key={option} type="button" onClick={() => setTab(option)} style={{ flex: 1, padding: "11px", border: 0, borderRadius: "9px", background: tab === option ? "#fff" : "transparent", boxShadow: tab === option ? "0 1px 5px rgba(0,0,0,0.08)" : "none", fontWeight: 700, color: tab === option ? "#111110" : "#888891", fontFamily: "inherit", cursor: "pointer" }}>
                {option === "type" ? "Type" : "Draw"}
              </button>
            ))}
          </div>

          {tab === "type" ? (
            <div style={{ border: "1px solid #d8d8dc", borderRadius: "14px", padding: "18px", marginBottom: "18px" }}>
              <label style={{ display: "block", fontSize: "11px", color: "#777781", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.8px", fontWeight: 700 }}>Full legal name</label>
              <input value={typedName} onChange={(e) => setTypedName(e.target.value)} style={{ width: "100%", boxSizing: "border-box", border: 0, outline: 0, padding: 0, fontFamily: '"Satisfy", cursive', fontSize: "27px", color: "#111110" }} />
            </div>
          ) : (
            <div style={{ marginBottom: "18px" }}>
              <div style={{ border: "1px solid #d8d8dc", borderRadius: "14px", overflow: "hidden", position: "relative" }}>
                <canvas ref={canvasRef} width={720} height={210} style={{ display: "block", width: "100%", height: "180px", touchAction: "none" }} />
                <div style={{ position: "absolute", left: 18, right: 18, bottom: 35, height: 1, background: "#e8e8ec", pointerEvents: "none" }} />
              </div>
              <button type="button" onClick={clearCanvas} style={{ background: "none", border: 0, padding: "8px 0 0", color: "#777781", fontSize: "12px", cursor: "pointer" }}>Clear signature</button>
            </div>
          )}

          {initialsFields.length > 0 && (
            <div style={{ border: "1px solid #d8d8dc", borderRadius: "14px", padding: "16px", marginBottom: "18px" }}>
              <label style={{ display: "block", fontSize: "11px", color: "#777781", marginBottom: "8px", textTransform: "uppercase", letterSpacing: "0.8px", fontWeight: 700 }}>Initials</label>
              <input value={initials} onChange={(e) => setInitials(e.target.value.toUpperCase().slice(0, 4))} style={{ width: "100%", boxSizing: "border-box", border: 0, outline: 0, padding: 0, fontFamily: '"Satisfy", cursive', fontSize: "28px", fontWeight: 400, color: "#111110" }} />
            </div>
          )}

          <button type="button" onClick={continueToReview} disabled={!typedName.trim() || (tab === "draw" && !hasDrawing) || (initialsFields.length > 0 && !initials.trim())} style={buttonStyle(!!typedName.trim() && (tab === "type" || hasDrawing) && (initialsFields.length === 0 || !!initials.trim()))}>Next</button>
        </section>
      )}

      {step === "review" && (
        <section>
          {!signingStarted ? (
            <>
              <h1 style={{ margin: "0 0 7px", fontSize: "25px", letterSpacing: "-0.6px" }}>Review and sign</h1>
              <p style={{ margin: "0 0 20px", color: "#777781", fontSize: "13px", lineHeight: 1.6 }}>Next, you will enter the agreement and click every signature and initials field assigned to you.</p>

              {textFields.map((field) => (
                <div key={field.id} style={{ marginBottom: "14px" }}>
                  <label style={{ display: "block", fontSize: "11px", color: "#777781", marginBottom: "6px", fontWeight: 700 }}>{field.label}</label>
                  <input value={textValues[field.id] ?? ""} onChange={(e) => setTextValues((current) => ({ ...current, [field.id]: e.target.value }))} style={{ width: "100%", boxSizing: "border-box", padding: "12px 13px", border: "1px solid #d8d8dc", borderRadius: "10px", fontSize: "14px" }} />
                </div>
              ))}

              <label style={{ display: "flex", gap: "12px", alignItems: "flex-start", padding: "16px", background: "#f5f5f6", borderRadius: "12px", marginBottom: "14px", cursor: "pointer" }}>
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ width: 18, height: 18, accentColor: "#047c43", flexShrink: 0 }} />
                <span style={{ fontSize: "12px", color: "#55555d", lineHeight: 1.55 }}>I reviewed the agreement and agree that my adopted signature and initials are legally binding.</span>
              </label>

              <button type="button" onClick={startSigning} disabled={!agreed || textFields.some((field) => !(textValues[field.id] ?? "").trim())} style={buttonStyle(agreed && !textFields.some((field) => !(textValues[field.id] ?? "").trim()))}>Start Signing</button>
              {error && <div role="alert" style={{ marginTop: "12px", color: "#b42318", background: "#fff1f0", borderRadius: "10px", padding: "12px", fontSize: "12px" }}>{error}</div>}
              <button type="button" onClick={() => setStep("adopt")} style={{ width: "100%", marginTop: "10px", padding: "10px", border: 0, background: "transparent", color: "#777781", fontSize: "12px", cursor: "pointer" }}>Back</button>
            </>
          ) : (
            <>
              <div style={{ position: "sticky", top: "74px", zIndex: 20, background: "rgba(255,255,255,0.96)", border: "1px solid #e8e8ec", borderRadius: "14px", padding: "12px 14px", marginBottom: "16px", boxShadow: "0 8px 24px rgba(0,0,0,0.08)", backdropFilter: "blur(10px)" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 750 }}>{allMarksApplied ? "All fields completed" : "Click each highlighted field"}</div>
                    <div style={{ fontSize: "11px", color: "#777781", marginTop: "3px" }}>{appliedFields.length} of {clickFields.length} signatures and initials completed</div>
                  </div>
                  <button type="button" onClick={finishSigning} disabled={!allMarksApplied || submitting} style={{ padding: "11px 18px", border: 0, borderRadius: "10px", background: allMarksApplied && !submitting ? "#047c43" : "#d5dbd7", color: "#fff", fontSize: "13px", fontWeight: 700, cursor: allMarksApplied && !submitting ? "pointer" : "default" }}>
                    {submitting ? "Finishing…" : "Finish"}
                  </button>
                </div>
              </div>

              <div style={{ background: "#eeeeef", borderRadius: "14px", padding: "12px", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
                {pdfLoading && <div style={{ padding: "60px 0", color: "#777781", fontSize: "13px" }}>Loading agreement…</div>}
                {!pdfLoading && pages.length === 0 && <div style={{ padding: "60px 20px", color: "#777781", fontSize: "13px", textAlign: "center" }}>The agreement could not be displayed.</div>}
                {pages.map((dataUrl, pageIndex) => (
                  <div key={pageIndex} style={{ width: "100%", maxWidth: "760px" }}>
                    <div style={{ fontSize: "9px", color: "#9999a2", textAlign: "center", letterSpacing: "1px", marginBottom: "5px" }}>PAGE {pageIndex + 1}</div>
                    <div style={{ position: "relative", width: "100%", boxShadow: "0 4px 18px rgba(0,0,0,0.14)", background: "#fff" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={dataUrl} alt={`Agreement page ${pageIndex + 1}`} style={{ display: "block", width: "100%", height: "auto" }} />
                      {fields.filter((field) => field.page === pageIndex + 1).map((field) => {
                        const clickable = field.type === "signature" || field.type === "initials";
                        const applied = appliedFields.includes(field.id);
                        const value = field.type === "signature" ? typedName : field.type === "initials" ? initials : field.type === "date" ? today : textValues[field.id] ?? "";
                        return (
                          <button
                            id={clickable ? `sign-field-${field.id}` : undefined}
                            key={field.id}
                            type="button"
                            onClick={() => clickable && applyField(field.id)}
                            disabled={!clickable}
                            aria-label={`${applied ? "Completed" : "Apply"} ${field.label}`}
                            style={{
                              position: "absolute", left: `${field.x * 100}%`, top: `${field.y * 100}%`,
                              width: `${field.width * 100}%`, height: `${field.height * 100}%`,
                              border: clickable ? (applied ? "1px dashed rgba(4,124,67,0.45)" : "2px solid #e0a106") : "none",
                              borderRadius: "4px", background: clickable && !applied ? "rgba(250,204,21,0.28)" : "transparent",
                              color: "#111110", padding: "1px 3px", boxSizing: "border-box", overflow: "hidden",
                              cursor: clickable && !applied ? "pointer" : "default",
                              fontFamily: field.type === "signature" || field.type === "initials" ? '"Satisfy", cursive' : "inherit",
                              fontStyle: "normal", fontSize: field.type === "initials" ? "clamp(8px, 1.8vw, 15px)" : "clamp(7px, 1.6vw, 14px)", fontWeight: field.type === "signature" || field.type === "initials" ? 400 : clickable ? 700 : 500,
                              display: "flex", alignItems: "center", justifyContent: "center",
                            }}
                          >
                            {clickable && !applied ? `Click ${field.type === "signature" ? "to sign" : "to initial"}` : value}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              {error && <div role="alert" style={{ marginTop: "12px", color: "#b42318", background: "#fff1f0", borderRadius: "10px", padding: "12px", fontSize: "12px" }}>{error}</div>}
            </>
          )}
        </section>
      )}
    </div>
  );
}
