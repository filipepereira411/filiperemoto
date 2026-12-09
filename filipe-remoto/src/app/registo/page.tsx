import AuthShell from "@/components/AuthShell";
import { RegisterForm } from "@/components/AuthForms";

export const dynamic = "force-dynamic";

export default function RegistoPage() {
  return (
    <AuthShell
      pill="REGISTO ABERTO · SÓ PARA CLIENTES"
      pill2="ADMINISTRADORES: SÓ NO PAINEL"
      watermark="cliente"
      title={
        <>
          Cria a tua
          <br />
          sala<span className="text-grad-fire">.</span>
        </>
      }
      subtitle={
        <>
          Regista-te como <strong className="text-white">cliente</strong> e recebe logo o teu{" "}
          <strong className="text-white">código pessoal Filipe Remoto</strong> para ligar
          telemóvel, PC e tablet. Administradores não se registam aqui.
        </>
      }
      monitorStatus="NOVA CONTA"
      monitorTone="ok"
      monitorLines={[
        { text: "registo de cliente", tone: "text-orange-300" },
        { text: "código pessoal gerado automaticamente", tone: "text-sky-300" },
        { text: "admins são criados dentro do painel Admin", tone: "text-zinc-400" },
      ]}
      backHref="/login/cliente"
      backLabel="Já tens conta? Entrar como cliente"
    >
      <RegisterForm />
    </AuthShell>
  );
}
