import { useNavigate, useParams } from "react-router";
import { EmptyState } from "@/components/ui/EmptyState";
import { Contrast } from "@/features/drills/Contrast";
import { Decoder } from "@/features/drills/Decoder";
import { Minefield } from "@/features/drills/Minefield";
import { Spot } from "@/features/drills/Spot";
import { useFocus } from "@/hooks/useFocus";

export default function Drill() {
  const { kind } = useParams();
  const { focus } = useFocus();
  const nav = useNavigate();
  if (kind === "decoder") return <Decoder lang={focus} nav={nav} />;
  if (kind === "minefield") return <Minefield lang={focus} nav={nav} />;
  if (kind === "spot") return <Spot nav={nav} />;
  if (kind === "contrast") return <Contrast lang={focus} nav={nav} />;
  return <EmptyState title="Unknown drill" />;
}
