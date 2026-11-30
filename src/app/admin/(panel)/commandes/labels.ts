export const STATUS: Record<string, { label: string; tone: string }> = {
  pending_payment: { label: "En attente de paiement", tone: "" },
  paid: { label: "Payée", tone: "ok" },
  preparing: { label: "En préparation", tone: "low" },
  shipped: { label: "Expédiée", tone: "ok" },
  cancelled: { label: "Annulée", tone: "" },
  refunded: { label: "Remboursée", tone: "out" },
  returned: { label: "Retournée", tone: "out" },
};

export const CARRIERS = ["La Poste", "La Poste (PostPac Priority)", "DPD", "DHL", "Planzer", "Retrait sur rendez-vous"];
