import type { Metadata } from "next";
import { PipelineBoard } from "@/components/pipeline/pipeline-board";

export const metadata: Metadata = { title: "Funil de vendas" };

export default function FunilPage() {
  return <PipelineBoard />;
}
