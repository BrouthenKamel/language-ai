import { useState } from "react";
import { useFlag } from "@/api/hooks";
import type { FlagBody } from "@/api/types";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/features/shell/Toasts";

/** In-app "Report an issue" sheet, shared by concept pages (concept target) and More (general). */
export function FlagSheet({
  open, onClose, targetType, targetId, placeholder = "What's wrong with this word?",
}: { open: boolean; onClose: () => void; targetType: FlagBody["targetType"]; targetId: string; placeholder?: string }) {
  const [msg, setMsg] = useState("");
  const flag = useFlag();
  const toast = useToast();
  return (
    <Sheet open={open} onClose={onClose} title="Report an issue">
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={4} placeholder={placeholder} className="w-full rounded-md border border-border-strong bg-surface-2 p-3 text-base outline-none focus:border-sea" />
      <Button className="mt-3 w-full" loading={flag.isPending} disabled={!msg.trim()} onClick={() => flag.mutate({ targetType, targetId, message: msg }, { onSuccess: () => { toast("Thanks. Flag sent.", "success"); setMsg(""); onClose(); }, onError: () => toast("Couldn't send. Try again.", "error") })}>Send</Button>
    </Sheet>
  );
}
