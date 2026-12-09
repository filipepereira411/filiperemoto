import AuthShell from "@/components/AuthShell";
import { LoginForm } from "@/components/AuthForms";

export const dynamic = "force-dynamic";

export default async function LoginClientePage({
  searchParams,
}: {
  searchParams: Promise<{ loggedOut?: string; reset?: string }>;
}) {
  const sp = await searchParams;
  return (
    <AuthShell
      pill="PORTAL DO CLIENTE · ROLE=CLIENT"
      pill2="CÓDIGO PESSOAL FILIPE REMOTO"
      watermark="cliente"
      title={
        <>
          Bem-vindo
          <br />
          de volta
        </>
      }
      subtitle={
        <>
          Entra com o teu e-mail de cliente para veres o teu{" "}
          <strong className="text-white">código pessoal</strong>, o teu link e as ligações
          com os teus outros dispositivos.
        </>
      }
      monitorStatus="SESSÃO SEGURA"
      monitorLines={[
        { text: "portal do cliente selecionado", tone: "text-orange-300" },
        { text: "a aguardar e-mail e palavra-passe…", tone: "text-sky-300" },
        { text: "contas de admin são redirecionadas ao portal Admin", tone: "text-zinc-400" },
      ]}
      backHref="/login"
      backLabel="Escolher outra porta"
    >
      <LoginForm role="client" justLoggedOut={sp.loggedOut === "1"} justReset={sp.reset === "1"} />
    </AuthShell>
  );
}
