"use client";

import { useRouter } from "next/navigation";
import { LeadForm } from "@/components/leads/lead-form";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

export function NewLeadDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  return (
    <Modal open={open} onClose={onClose} title="Novo lead" description="Cadastre o contato e a oportunidade. Campos com * são obrigatórios." size="lg">
      {open && (
        <LeadForm
          onCancel={onClose}
          onSaved={(id, message) => {
            onClose();
            toast({ tone: "success", title: message });
            router.push(`/leads/${id}`);
          }}
        />
      )}
    </Modal>
  );
}
