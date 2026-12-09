import AuthShell from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";

export const dynamic = "force-dynamic";

export default async function LoginAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ loggedOut?: string; reset?: string }>;
}) {
  const sp = await searchParams;
  return (
    <AuthShell
      pill="ACESSO RESTRITO · ROLE=ADMIN"
      pill2="ÁREA DE GESTÃO"
      watermark="admin"
      title={
        <>
          Painel de
          <br />
          administração
        </>
      }
      subtitle={
        <>
          Porta exclusiva de <strong className="text-white">administradores</strong>: gerir
          contas, bloquear acessos, repor palavras-passe e terminar sessões. Contas de
          cliente não entram aqui.
        </>
      }
      monitorStatus="ADMIN · PROTEGIDO"
      monitorTone="warn"
      monitorLines={[
        { text: "portal admin selecionado · acesso registado", tone: "text-red-300" },
        { text: "a aguardar credenciais de administrador…", tone: "text-sky-300" },
        { text: "contas de cliente são redirecionadas ao portal do Cliente", tone: "text-zinc-400" },
      ]}
      backHref="/login"
      backLabel="Escolher outra porta"
    >
      <LoginForm role="admin" justLoggedOut={sp.loggedOut === "1"} justReset={sp.reset === "1"} />
    </AuthShell>
  );
}
