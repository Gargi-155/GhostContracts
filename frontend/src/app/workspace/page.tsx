import type { Metadata } from "next";
import ContractUpload from "@/components/ContractUpload";
import "./workspace.css";

export const metadata: Metadata = {
  title: "Workspace | Ghost Contracts",
  description: "Review agreements with Ghost Contracts.",
};

export default function WorkspacePage() {
  return <ContractUpload />;
}
