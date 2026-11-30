"use client";

export function PrintButton() {
  return (
    <button type="button" className="a-btn a-btn--gold no-print" onClick={() => window.print()}>
      Imprimer
    </button>
  );
}
