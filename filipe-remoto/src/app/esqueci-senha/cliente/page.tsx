import AuthShell from "@/components/AuthShell";
import { ForgotForm } from "@/components/AuthForms";

export const dynamic = "force-dynamic";

export default function ForgotClientePage() {
  return (
    <AuthShell
      pill="RECUPERAÇÃO · PORTAL DO CLIENTE"
      pill2="CÓDIGO DE 6 DÍGITOS · 15 MIN"
      watermark="cliente"
      title={
        <>
          Esqueceste
          <br />a passe<span className="text-grad-fire">?</span>
        </>
      }
      subtitle={
        <>
          Sem problema. Escreve o e-mail da tua{" "}
          <strong className="text-white">conta de cliente</strong>, recebe um código e define
          uma nova palavra-passe.
        </>
      }
      monitorStatus="RECUPERAÇÃO"
      monitorTone="warn"
      monitorLines={[
        { text: "recuperação de cliente iniciada", tone: "text-orange-300" },
        { text: "contas de admin devem usar /esqueci-senha/admin", tone: "text-zinc-400" },
        { text: "código válido por 15 minutos", tone: "text-amber-300" },
      ]}
      backHref="/login/cliente"
      backLabel="Voltar ao login do Cliente"
    >
      <ForgotForm role="client" />
    </AuthShell>
  );
}
