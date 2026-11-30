import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, ChevronRight, Eye, EyeOff } from "lucide-react";
import { argosApi, ApiError } from "../services/api.ts";
import {
  CORPORATE_DEPARTMENTS,
  type AuthStatusResponse,
  type AuthUser,
  type CorporateDepartment,
} from "../types/logistics.ts";
import { ARGOS_ACID_SQUARES_COLORS } from "../utils/acidSquaresConfig.ts";
import { LanguagePicker, useLanguage } from "../i18n.tsx";
import AcidSquares from "./AcidSquares.tsx";
import { ArgosBrandMark } from "./ArgosBrandMark.tsx";
import TechText from "./TechText.tsx";

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser, token: string) => void;
}

type AuthMode = "login" | "register" | "bootstrap";

const CAPABILITY_CARDS = [
  {
    title: "GPS em Tempo Real",
    description: "Mapa, rotas e sinal ativo.",
  },
  {
    title: "Portaria & Docas",
    description: "10 docas frias e controle LPR.",
  },
  {
    title: "Gestão de Risco",
    description: "Alertas e exceções críticas.",
  },
] as const;

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const { t } = useLanguage();
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [department, setDepartment] =
    useState<CorporateDepartment>("Logistico");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    argosApi
      .getAuthStatus()
      .then((res) => {
        if (!active) return;
        setStatus(res);
        if (!res.adminClaimed && !res.envPasscodeConfigured) {
          setMode("bootstrap");
        } else {
          setMode("login");
        }
      })
      .catch(() => {
        if (!active) return;
        setStatus({
          adminClaimed: false,
          envPasscodeConfigured: false,
          hasUsers: false,
        });
      });
    return () => {
      active = false;
    };
  }, []);

  const canClaimAdmin = Boolean(
    status && !status.adminClaimed && !status.envPasscodeConfigured,
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Preencha e-mail e senha para continuar.");
      return;
    }

    if (
      (mode === "register" || mode === "bootstrap") &&
      name.trim().length < 2
    ) {
      setError("Informe seu nome completo.");
      return;
    }

    if ((mode === "register" || mode === "bootstrap") && password.length < 8) {
      setError("A senha deve conter no mínimo 8 caracteres.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "bootstrap") {
        const res = await argosApi.bootstrapAdmin({
          name: name.trim(),
          email: trimmedEmail,
          department,
          password,
        });
        onAuthenticated(res.user, res.token);
      } else if (mode === "register") {
        const res = await argosApi.register({
          name: name.trim(),
          email: trimmedEmail,
          department,
          password,
        });
        onAuthenticated(res.user, res.token);
      } else {
        const res = await argosApi.login({
          email: trimmedEmail,
          password,
        });
        onAuthenticated(res.user, res.token);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Não foi possível conectar ao servidor Argos. Tente novamente.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#071426] text-[#F4F7FB]">
      <div className="absolute right-6 top-6 z-20 sm:right-10 lg:right-14">
        <LanguagePicker />
      </div>
      {/* Full-Viewport Interactive AcidSquares WebGL Background in ARGOS Palette */}
      <div className="pointer-events-none fixed inset-0 z-0 min-h-[600px] w-full">
        <AcidSquares
          color={ARGOS_ACID_SQUARES_COLORS.color}
          accentColor={ARGOS_ACID_SQUARES_COLORS.accentColor}
          secondaryColor={ARGOS_ACID_SQUARES_COLORS.secondaryColor}
          tileSize={1}
          gap={0.12}
          roundness={0.25}
          rotation={35}
          waves={1}
          pulse={1}
          lighting="split"
          tilt={0.7}
          grain={0.12}
          intro
          mouseInteraction
          softness={0.5}
          bulge={0.3}
          gloss={0.6}
          waveScale={1}
          speed={0.6}
          shape="square"
          pulseSpeed={0.45}
          pulseSpacing={1}
          pulseWidth={1}
          pulseOrigin="center"
          brightness={1}
          zoom={1}
          depth={10}
          fade={0}
          opacity={1}
          hoverEffect="press"
          mouseStrength={1}
          mouseRadius={0.35}
          pulseOnClick
          detail="medium"
          lightMode={false}
        />
        {/* Measured atmospheric scrim for editorial legibility (WCAG AA+) */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_28%_48%,rgba(7,20,38,0.08)_0%,rgba(5,14,27,0.62)_58%,rgba(4,11,22,0.86)_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#050E1B]/90 via-[#050E1B]/45 to-transparent"
        />
      </div>

      {/* Main Control-Room Landing & Authentication Layout */}
      <div className="relative z-10 mx-auto flex min-h-screen max-w-[1440px] flex-col justify-between px-6 py-7 sm:px-10 lg:grid lg:grid-cols-12 lg:gap-10 lg:px-14 lg:py-10">
        {/* Left Column: Top-Left Brand Lockup + Bottom-Left Hero Statement & 3 Compact Tiles */}
        <section className="flex flex-col justify-between lg:col-span-7">
          {/* Top-Left Enlarged Interactive ARGOS TechText Brand Lockup */}
          <header className="flex flex-col items-start">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#36CFFF]/22 bg-[#0B1B30]/92">
                <ArgosBrandMark size="sm" />
              </div>
              <div className="text-[11px] font-medium tracking-[0.2em] text-[#8FAAC4]">
                {t("PLATAFORMA LOGÍSTICA IA")}
              </div>
            </div>

            <div className="relative -ml-3.5 mt-1 h-[132px] w-full max-w-[620px] sm:h-[168px] lg:h-[205px]">
              <TechText
                text="ARGOS"
                fontWeight={600}
                fontSize={150}
                reveal="letter"
                dashLength={4}
                dashGap={2}
                specks={15}
                intro="none"
                introDuration={2}
                clickKick
                guides={false}
                fontFamily='"Plus Jakarta Sans", system-ui, sans-serif'
                letterSpacing={-0.05}
                accentColor="#36CFFF"
                reach={200}
                softness={0.7}
                lineStyle="dashed"
                strokeWidth={1.5}
                speed={1}
                bounce={0.4}
                selection
                labels
                color="#F4F7FB"
                align="left"
                draggable
                sweep
                metallicOnHover
                metallicOptions={{
                  color: "#ffffff",
                  density: 2,
                  softness: 0.1,
                  dispersion: 0.3,
                  distortion: 0.07,
                  edgeBend: 0.6,
                  angle: 70,
                  scale: 0.6,
                  speed: 1,
                  rotation: 0,
                  mouseTilt: 0.5,
                  intro: true,
                }}
              />
            </div>
          </header>

          {/* Bottom-Left Hero Editorial Block */}
          <div className="mt-14 max-w-[560px] lg:mt-0 lg:pb-2">
            <p className="text-xs font-medium tracking-wide text-[#7DD3FC]">
              {t("Central de comando logístico e rastreamento")}
            </p>
            <h1 className="mt-3 font-display text-3xl font-bold leading-[1.08] tracking-tight text-[#F4F7FB] [text-wrap:balance] sm:text-4xl lg:text-[46px]">
              {t("Monitore frotas e docas com menos etapas.")}
            </h1>

            {/* 3 Compact Feature Cards Matching Reference Rhythm */}
            <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {CAPABILITY_CARDS.map((card) => (
                <div
                  key={card.title}
                  className="rounded-xl border border-[#36CFFF]/14 bg-[#0B1B30]/88 px-4 py-3.5"
                >
                  <div className="text-xs font-semibold text-[#F4F7FB]">
                    {t(card.title)}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-[#94B8D8]">
                    {t(card.description)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right Column: Vertically Centered Control-Room Sign-In Card */}
        <section className="mt-10 flex items-center justify-center lg:col-span-5 lg:mt-0 lg:justify-end">
          <div className="w-full max-w-[396px] rounded-2xl border border-[#36CFFF]/18 bg-[#0B1B30]/95 p-7 shadow-[0_24px_64px_-16px_rgba(2,8,20,0.85)] sm:p-8">
            <div className="mb-6">
              <p className="text-xs font-medium text-[#8FAAC4]">
                {t("Acesso seguro")}
              </p>
              <h2 className="mt-1 font-display text-[22px] font-semibold tracking-tight text-[#F4F7FB]">
                {mode === "bootstrap"
                  ? t("Configurar administrador")
                  : mode === "register"
                    ? t("Criar conta corporativa")
                    : t("Entrar na sala de controle")}
              </h2>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-amber-400/35 bg-[#071426] px-3.5 py-2.5 text-xs leading-relaxed text-amber-300"
              >
                {t(error)}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {(mode === "register" || mode === "bootstrap") && (
                <>
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="mb-1.5 block text-xs font-medium text-[#B7CCE0]"
                    >
                      {t("Nome completo")}
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t("Ex.: Rafael Barboza")}
                      className="w-full rounded-lg border border-[#36CFFF]/18 bg-[#071426] px-3.5 py-2.5 text-sm text-[#F4F7FB] placeholder:text-[#567491] focus:border-[#36CFFF] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-department"
                      className="mb-1.5 block text-xs font-medium text-[#B7CCE0]"
                    >
                      {t("Setor / Unidade")}
                    </label>
                    <div className="relative">
                      <select
                        id="auth-department"
                        value={department}
                        onChange={(e) =>
                          setDepartment(e.target.value as CorporateDepartment)
                        }
                        className="w-full appearance-none rounded-lg border border-[#36CFFF]/18 bg-[#071426] px-3.5 py-2.5 pr-10 text-sm text-[#F4F7FB] focus:border-[#36CFFF] focus:outline-none"
                      >
                        {CORPORATE_DEPARTMENTS.map((dept) => (
                          <option
                            key={dept}
                            value={dept}
                            className="bg-[#071426] text-[#F4F7FB]"
                          >
                            {t(dept)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7F9EB8]"
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-xs font-medium text-[#B7CCE0]"
                >
                  {t("E-mail corporativo")}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("colaborador@argos.log.br")}
                  className="w-full rounded-lg border border-[#36CFFF]/18 bg-[#071426] px-3.5 py-2.5 text-sm text-[#F4F7FB] placeholder:text-[#567491] focus:border-[#36CFFF] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-medium text-[#B7CCE0]"
                >
                  {t("Senha")}
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === "login"
                        ? t("Digite sua senha")
                        : t("Mínimo de 8 caracteres")
                    }
                    className="w-full rounded-lg border border-[#36CFFF]/18 bg-[#071426] px-3.5 py-2.5 pr-11 text-sm text-[#F4F7FB] placeholder:text-[#567491] focus:border-[#36CFFF] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? t("Ocultar senha") : t("Mostrar senha")
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#7F9EB8] transition-colors hover:text-[#36CFFF] focus-visible:outline-2 focus-visible:outline-[#36CFFF]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#7DD3FC] px-5 py-2.5 text-sm font-semibold text-[#051324] transition-colors hover:bg-[#9BE0FD] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36CFFF] disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? t("Autenticando...")
                    : mode === "bootstrap"
                      ? t("Definir administrador")
                      : mode === "register"
                        ? t("Criar conta")
                        : t("Entrar")}
                </span>
                {!submitting && (
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </form>

            {/* Clean Bottom Account Switcher Matching Reference */}
            <div className="mt-5 flex flex-col items-center gap-2 text-center text-xs text-[#8FAAC4]">
              {mode === "login" ? (
                <p>
                  {t("Novo colaborador?")}{" "}
                  <button
                    type="button"
                    onClick={() => switchMode("register")}
                    className="font-medium text-[#7DD3FC] transition-colors hover:text-[#BAE6FD] hover:underline focus-visible:outline-2 focus-visible:outline-[#36CFFF]"
                  >
                    {t("Criar uma conta")}
                  </button>
                </p>
              ) : (
                <p>
                  {t("Já possui acesso?")}{" "}
                  <button
                    type="button"
                    onClick={() => switchMode("login")}
                    className="font-medium text-[#7DD3FC] transition-colors hover:text-[#BAE6FD] hover:underline focus-visible:outline-2 focus-visible:outline-[#36CFFF]"
                  >
                    {t("Entrar na sala de controle")}
                  </button>
                </p>
              )}

              {canClaimAdmin && mode !== "bootstrap" && (
                <button
                  type="button"
                  onClick={() => switchMode("bootstrap")}
                  className="text-[11px] font-medium text-[#94B8D8] transition-colors hover:text-[#36CFFF] hover:underline"
                >
                  {t("Configurar 1º acesso administrativo")}
                </button>
              )}
            </div>

            {status?.envPasscodeConfigured && mode === "login" && (
              <p className="mt-4 border-t border-[#36CFFF]/12 pt-3.5 text-center text-[11px] text-[#8FAAC4]">
                {t("Acesso administrativo ativo para")}{" "}
                <span className="font-mono text-[#7DD3FC]">
                  admin@argos.log.br
                </span>
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
