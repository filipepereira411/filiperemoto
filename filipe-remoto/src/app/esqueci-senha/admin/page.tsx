import AuthShell from "@/components/AuthShell";
import { ForgotForm } from "@/components/AuthForms";

export const dynamic = "force-dynamic";

export default function ForgotAdminPage() {
  return (
    <AuthShell
      pill="RECUPERAÇÃO · PORTAL ADMIN"
      pill2="SÓ CONTAS DE ADMINISTRADOR"
      watermark="admin"
      title={
        <>
          Esqueceste
          <br />a passe<span className="text-grad-fire">?</span>
        </>
      }
      subtitle={
        <>
          Recuperação reservada a{" "}
          <strong className="text-white">administradores</strong>. Escreve o e-mail da conta
          admin, recebe um código de 6 dígitos e define uma nova palavra-passe.
        </>
      }
      monitorStatus="ADMIN · RECUPERAÇÃO"
      monitorTone="warn"
      monitorLines={[
        { text: "recuperação de administrador iniciada", tone: "text-red-300" },
        { text: "contas de cliente devem usar /esqueci-senha/cliente", tone: "text-zinc-400" },
        { text: "código válido por 15 minutos · uso único", tone: "text-amber-300" },
      ]}
      backHref="/login/admin"
      backLabel="Voltar ao login Admin"
    >
      <ForgotForm role="admin" />
    </AuthShell>
  );
}
