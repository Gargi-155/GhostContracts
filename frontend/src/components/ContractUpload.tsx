"use client";

import { useEffect, useRef, useState } from "react";
import mammoth from "mammoth";
import DOMPurify from "dompurify";

interface AIFinding {
  category: string;
  severity: string;
  clause_reference: string;
  clause_text: string;
  evidence: string;
  explanation: string;
}

interface AIAnalysis {
  status: string;
  model: string;
  findings: AIFinding[];
  total_findings: number;
}

interface AnalysisResponse {
  status: string;
  filename: string;
  file_type: string;
  character_count: number;
  truncated: boolean;
  extracted_text: string;
  total_findings: number;
  findings: unknown[];
  ai_analysis?: AIAnalysis;
}

const API_URL = `${process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000"}/analyze-contract`;

export default function ContractUpload() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docxHtml, setDocxHtml] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");

  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<AnalysisResponse | null>(null);
  const [showExtractedText, setShowExtractedText] = useState(false);

  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!selectedFile || selectedFile.type !== "application/pdf") {
      setPreviewUrl("");
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  useEffect(() => {
    let cancelled = false;

    async function renderDocx() {
      if (!selectedFile || !selectedFile.name.toLowerCase().endsWith(".docx")) {
        setDocxHtml("");
        setPreviewLoading(false);
        setPreviewError("");
        return;
      }

      setPreviewLoading(true);
      setPreviewError("");
      setDocxHtml("");

      try {
        const arrayBuffer = await selectedFile.arrayBuffer();
        const conversion = await mammoth.convertToHtml({ arrayBuffer });
        const sanitizedHtml = DOMPurify.sanitize(conversion.value);

        if (!cancelled) {
          setDocxHtml(sanitizedHtml);
        }
      } catch {
        if (!cancelled) {
          setPreviewError(
            "Unable to preview this document. Please check that it is a valid DOCX file."
          );
        }
      } finally {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      }
    }

    renderDocx();

    return () => {
      cancelled = true;
    };
  }, [selectedFile]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    const extension = file.name.split(".").pop()?.toLowerCase();

    const allowedTypes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (
      !allowedTypes.includes(file.type) ||
      !["pdf", "docx"].includes(extension ?? "")
    ) {
      setError("Please select a valid PDF or DOCX document.");
      setSelectedFile(null);
      setResult(null);
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("The document must be 10 MB or less.");
      setSelectedFile(null);
      setResult(null);
      event.target.value = "";
      return;
    }

    setError("");
    setResult(null);
    setShowExtractedText(false);
    setSelectedFile(file);
  }

  function resetAnalysis() {
    setSelectedFile(null);
    setResult(null);
    setError("");
    setShowExtractedText(false);
    setDocxHtml("");
    setPreviewError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleUpload() {
    if (!selectedFile) {
      setError("Please select a contract first.");
      return;
    }

    setUploading(true);
    setError("");
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch(API_URL, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "The contract could not be analyzed."
        );
      }

      if (
        typeof data.filename !== "string" ||
        !Array.isArray(data.findings) ||
        typeof data.total_findings !== "number"
      ) {
        throw new Error(
          "The backend response is incomplete. Please restart the FastAPI server and try again."
        );
      }

      const analysisData: AnalysisResponse = {
        status: data.status ?? "success",
        filename: data.filename,
        file_type:
          typeof data.file_type === "string"
            ? data.file_type
            : selectedFile.name.split(".").pop()?.toLowerCase() ?? "unknown",
        character_count:
          typeof data.character_count === "number"
            ? data.character_count
            : typeof data.extracted_text === "string"
              ? data.extracted_text.length
              : 0,
        truncated: Boolean(data.truncated),
        extracted_text:
          typeof data.extracted_text === "string" ? data.extracted_text : "",
        total_findings: data.total_findings,
        findings: data.findings,
        ai_analysis:
          data.ai_analysis && typeof data.ai_analysis === "object"
            ? data.ai_analysis
            : undefined,
      };

      setResult(analysisData);
    } catch (err) {
      if (err instanceof Error) {
        setError(
          err.message === "Failed to fetch"
            ? "Cannot connect to the backend. Make sure FastAPI is running."
            : err.message
        );
      } else {
        setError("An unexpected error occurred.");
      }
    } finally {
      setUploading(false);
    }
  }

  function getSeverityClass(severity: string) {
    switch (severity.toLowerCase()) {
      case "high":
        return "severity-high";
      case "medium":
        return "severity-medium";
      case "low":
        return "severity-low";
      default:
        return "severity-default";
    }
  }

  const aiFindings = result?.ai_analysis?.findings ?? [];

  const highCount = aiFindings.filter(
    (finding) => finding.severity.toLowerCase() === "high"
  ).length;

  const mediumCount = aiFindings.filter(
    (finding) => finding.severity.toLowerCase() === "medium"
  ).length;

  const lowCount = aiFindings.filter(
    (finding) => finding.severity.toLowerCase() === "low"
  ).length;

  return (
    <div className="gc-workspace">
      <aside className="workspace-sidebar">
        <a href="/" className="workspace-brand">
          ghost<span>.</span>
        </a>

        <div className="workspace-sidebar-section">
          <span className="workspace-sidebar-label">WORKSPACE</span>

          <button
            type="button"
            className="workspace-nav-item workspace-nav-active"
            onClick={resetAnalysis}
          >
            <span className="workspace-nav-icon">＋</span>
            New analysis
          </button>
        </div>

        <div className="workspace-sidebar-bottom">
          <span className="workspace-sidebar-caption">
            A clearer perspective on contracts.
          </span>

          <a href="/" className="workspace-back-link">
            ← Back to website
          </a>
        </div>
      </aside>

      <main className="workspace-main">
        <header className="workspace-topbar">
          <div>
            <span className="workspace-breadcrumb">
              GHOST CONTRACTS / WORKSPACE
            </span>
            <h1>Contract review</h1>
          </div>

          <a href="/" className="workspace-website-link">
            Visit website ↗
          </a>
        </header>

        <div className="workspace-content">
          <div className="dashboard-heading">
            <div>
              <p className="dashboard-overline">DOCUMENT ANALYSIS</p>
              <h2>Your review</h2>
              <p className="dashboard-subtitle">
                Start with an agreement. Review the clauses that matter.
              </p>
            </div>

            {result && (
              <button
                type="button"
                onClick={resetAnalysis}
                className="dashboard-secondary-button"
              >
                ＋ New analysis
              </button>
            )}
          </div>

          {!result && (
            <section className="upload-panel">
              <div className="upload-panel-heading">
                <div>
                  <p className="dashboard-overline">NEW REVIEW</p>
                  <h3>Upload an agreement</h3>
                  <p>
                    Choose a PDF or Word document to begin the review.
                  </p>
                </div>

                <span className="upload-index">01</span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                className="hidden"
              />

              <div
                className={`upload-dropzone ${
                  selectedFile ? "upload-dropzone-selected" : ""
                }`}
              >
                <div className="upload-icon" aria-hidden="true">
                  ↑
                </div>

                {selectedFile ? (
                  <>
                    <h3>{selectedFile.name}</h3>

                    <p>
                      {(selectedFile.size / 1024).toFixed(1)} KB ·{" "}
                      {selectedFile.name.split(".").pop()?.toUpperCase()}
                    </p>

                    <div className="upload-actions">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        className="dashboard-secondary-button"
                      >
                        Change document
                      </button>

                      <button
                        type="button"
                        onClick={handleUpload}
                        disabled={uploading}
                        className="dashboard-primary-button"
                      >
                        {uploading
                          ? "Reviewing agreement..."
                          : "Begin analysis"}
                        <span aria-hidden="true">↗</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <h3>Bring your agreement into focus.</h3>

                    <p>
                      Select a document from your device to begin reviewing
                      its clauses and identifying terms that may need your
                      attention.
                    </p>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading}
                      className="dashboard-primary-button"
                    >
                      Choose a document
                      <span aria-hidden="true">↗</span>
                    </button>

                    <span className="upload-file-note">
                      PDF or DOCX · Maximum file size 10 MB
                    </span>
                  </>
                )}
              </div>

              {error && (
                <p role="alert" className="dashboard-error">
                  {error}
                </p>
              )}

              {uploading && (
                <div className="analysis-progress">
                  <div className="analysis-progress-line" />
                  <p>
                    Reading the agreement and reviewing its clauses...
                  </p>
                  <span>This may take a little while.</span>
                </div>
              )}
            </section>
          )}

          {selectedFile && !result && (
            <section className="document-preview-section gc-document-preview">
              <div className="document-preview-heading">
                <div>
                  <h3>Document preview</h3>
                  <p>{selectedFile.name}</p>
                </div>
              </div>

              {previewUrl && (
                <div className="document-preview-frame">
                  <iframe
                    src={previewUrl}
                    title="PDF document preview"
                    className="gc-pdf-preview"
                    style={{ display: "block", width: "100%", height: "650px", border: 0 }}
                  />
                </div>
              )}

              {selectedFile.name.toLowerCase().endsWith(".docx") && (
                <div className="document-preview-frame">
                  {previewLoading && (
                    <p className="gc-preview-empty">Preparing document preview...</p>
                  )}
                  {previewError && (
                    <p role="alert" className="gc-preview-empty">{previewError}</p>
                  )}
                  {!previewLoading && !previewError && docxHtml && (
                    <div
                      className="prose max-w-none overflow-x-auto p-6 text-[var(--foreground)] md:p-10"
                      dangerouslySetInnerHTML={{ __html: docxHtml }}
                    />
                  )}
                </div>
              )}
            </section>
          )}

          {result && (
            <>
              <section className="review-document-bar">
                <div className="review-document-icon">
                  {result.file_type.toUpperCase()}
                </div>

                <div className="review-document-info">
                  <span className="dashboard-overline">
                    CURRENT DOCUMENT
                  </span>
                  <strong>{result.filename}</strong>
                  <span>
                    {result.file_type.toUpperCase()} ·{" "}
                    {result.character_count.toLocaleString()} characters
                  </span>
                </div>

                <div className="review-complete">
                  <span className="review-complete-dot" />
                  Analysis complete
                </div>
              </section>

              {result.truncated && (
                <div className="dashboard-notice">
                  The extracted document text was shortened to the current
                  processing limit of 100,000 characters.
                </div>
              )}

              {!result.ai_analysis ? (
                <section className="analysis-empty-state">
                  <h3>AI analysis was not returned.</h3>
                  <p>
                    The document was processed, but the backend did not
                    include an AI analysis result.
                  </p>
                </section>
              ) : result.ai_analysis.status !== "success" ? (
                <section className="analysis-empty-state">
                  <h3>Analysis could not be completed.</h3>
                  <p>
                    Please try again. If the issue continues, check the
                    backend logs.
                  </p>
                </section>
              ) : (
                <>
                  <section className="analysis-summary gc-review-summary">
                    <div className="gc-review-heading">
                      <h3>
                        {highCount > 0
                          ? `${highCount} high-severity ${highCount === 1 ? "issue" : "issues"} to fix`
                          : "No high-severity issues identified"}
                      </h3>
                    </div>

                    <p className="gc-review-count-line">
                      {aiFindings.length} {aiFindings.length === 1 ? "finding" : "findings"}
                      {[
                        highCount > 0 ? `${highCount} high` : "",
                        mediumCount > 0 ? `${mediumCount} medium` : "",
                        lowCount > 0 ? `${lowCount} low` : "",
                      ].filter(Boolean).length > 0
                        ? `: ${[
                            highCount > 0 ? `${highCount} high` : "",
                            mediumCount > 0 ? `${mediumCount} medium` : "",
                            lowCount > 0 ? `${lowCount} low` : "",
                          ].filter(Boolean).join(", ")}`
                        : ""}
                    </p>

                    {aiFindings.length > 0 && (
                      <div
                        className="gc-severity-bar"
                        role="img"
                        aria-label={`${highCount} high, ${mediumCount} medium, ${lowCount} low severity findings`}
                      >
                        {highCount > 0 && (
                          <span
                            className="gc-severity-segment gc-severity-segment-high"
                            style={{ flexGrow: highCount }}
                          />
                        )}
                        {mediumCount > 0 && (
                          <span
                            className="gc-severity-segment gc-severity-segment-medium"
                            style={{ flexGrow: mediumCount }}
                          />
                        )}
                        {lowCount > 0 && (
                          <span
                            className="gc-severity-segment gc-severity-segment-low"
                            style={{ flexGrow: lowCount }}
                          />
                        )}
                      </div>
                    )}

                    {aiFindings.length === 0 ? (
                      <p className="gc-review-empty">
                        No AI findings were returned for this document.
                      </p>
                    ) : (
                      <div className="gc-summary-findings">
                        {[...aiFindings]
                          .sort((a, b) => {
                            const rank: Record<string, number> = {
                              high: 0,
                              medium: 1,
                              low: 2,
                            };
                            return (
                              (rank[a.severity.toLowerCase()] ?? 3) -
                              (rank[b.severity.toLowerCase()] ?? 3)
                            );
                          })
                          .map((finding, index) => (
                            <article
                              className="gc-summary-finding"
                              key={`${finding.category}-${finding.clause_reference}-${index}`}
                            >
                              <span
                                className={`gc-summary-severity gc-summary-severity-${finding.severity.toLowerCase()}`}
                              >
                                {finding.severity}
                              </span>
                              <div className="gc-summary-finding-copy">
                                <h4>{finding.category}</h4>
                                <p className="gc-summary-location">
                                  {finding.clause_reference || "Location not specified"}
                                </p>
                                <p className="gc-summary-explanation">
                                  {finding.explanation}
                                </p>
                              </div>
                            </article>
                          ))}
                      </div>
                    )}

                    <p className="gc-review-model">
                      Reviewed with {result.ai_analysis.model}
                    </p>
                  </section>

                  <section className="findings-section">
                    <div className="findings-heading">
                      <div>
                        <p className="dashboard-overline">DETAILED REVIEW</p>
                        <h3>Identified clauses</h3>
                        <p>
                          Each finding is tied to language in your agreement.
                          Review the quotation and explanation in context.
                        </p>
                      </div>

                      <span className="findings-count">
                        {aiFindings.length.toString().padStart(2, "0")}{" "}
                        {aiFindings.length === 1 ? "FINDING" : "FINDINGS"}
                      </span>
                    </div>

                    {aiFindings.length === 0 ? (
                      <div className="analysis-empty-state">
                        <h3>No additional findings identified.</h3>
                        <p>
                          The AI model did not identify clauses to flag in
                          this review. This does not guarantee that the
                          agreement is free of risk.
                        </p>
                      </div>
                    ) : (
                      <div className="findings-list">
                        {aiFindings.map((finding, index) => (
                          <article
                            key={`${finding.category}-${index}`}
                            className="finding-card"
                          >
                            <div className="finding-card-top">
                              <div className="finding-number">
                                {String(index + 1).padStart(2, "0")}
                              </div>

                              <div className="finding-title">
                                <span>{finding.clause_reference}</span>
                                <h4>{finding.category}</h4>
                              </div>

                              <span
                                className={`severity-label ${getSeverityClass(
                                  finding.severity
                                )}`}
                              >
                                {finding.severity}
                              </span>
                            </div>

                            <div className="finding-content">
                              <div className="finding-block">
                                <span className="finding-label">
                                  CLAUSE EXTRACT
                                </span>
                                <blockquote>
                                  {finding.clause_text}
                                </blockquote>
                              </div>

                              <div className="finding-block">
                                <span className="finding-label">
                                  SUPPORTING EVIDENCE
                                </span>
                                <p className="finding-evidence">
                                  “{finding.evidence}”
                                </p>
                              </div>

                              <div className="finding-explanation">
                                <span className="finding-label">
                                  WHY IT MATTERS
                                </span>
                                <p>{finding.explanation}</p>
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              )}

              <section className="document-preview-section">
                <div className="document-preview-heading">
                  <div>
                    <p className="dashboard-overline">SOURCE DOCUMENT</p>
                    <h3>Original agreement</h3>
                    <p>
                      Keep the original document close while reviewing the
                      findings.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setShowExtractedText(!showExtractedText)
                    }
                    className="dashboard-secondary-button"
                  >
                    {showExtractedText
                      ? "Hide extracted text"
                      : "View extracted text"}
                  </button>
                </div>

                {previewUrl && (
                  <div className="document-preview-frame">
                    <iframe
                      src={previewUrl}
                      title="PDF document preview"
                      className="gc-pdf-preview"
                      style={{ display: "block", width: "100%", height: "650px", border: 0 }}
                    />
                  </div>
                )}

                {selectedFile?.name.toLowerCase().endsWith(".docx") && (
                  <div className="document-preview-frame">
                    {previewLoading && (
                      <p className="p-8 text-center text-sm text-[var(--muted)]">
                        Preparing document preview...
                      </p>
                    )}

                    {previewError && (
                      <p
                        role="alert"
                        className="p-8 text-sm text-[var(--danger)]"
                      >
                        {previewError}
                      </p>
                    )}

                    {!previewLoading && !previewError && docxHtml && (
                      <div
                        className="prose max-w-none overflow-x-auto p-6 text-[var(--foreground)] md:p-10"
                        dangerouslySetInnerHTML={{ __html: docxHtml }}
                      />
                    )}
                  </div>
                )}

                {!previewUrl &&
                  !selectedFile?.name.toLowerCase().endsWith(".docx") && (
                    <p className="gc-preview-empty">
                      Select a PDF or DOCX file to preview the source document.
                    </p>
                  )}

                {showExtractedText && (
                  <div className="extracted-text-panel">
                    <div className="extracted-text-heading">
                      <span>EXTRACTED TEXT</span>
                      <span>
                        {result.extracted_text.length.toLocaleString()}{" "}
                        characters
                      </span>
                    </div>

                    <pre>
                      {result.extracted_text ||
                        "No extracted text available."}
                    </pre>
                  </div>
                )}
              </section>

              <div className="analysis-disclaimer">
                Ghost Contracts provides preliminary AI-assisted analysis
                for informational purposes only. It does not provide legal
                advice or replace review by a qualified legal professional.
              </div>
            </>
          )}

          {error && result && (
            <p role="alert" className="dashboard-error">
              {error}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}