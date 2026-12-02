import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  Check,
  LocateFixed,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  UserRound,
  Zap,
} from "lucide-react";
import hero from "@/assets/hero.webp";
import { Button } from "@/components/ui/button";
import {
  COUNTRIES,
  buildPhone,
  customerAuth,
  isProfileComplete,
  mapLink,
  reverseGeocode,
  useCustomer,
} from "@/lib/auth/customer-auth";
import { useSettings } from "@/lib/data/hooks";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in — FoodMap" },
      { name: "description", content: "Log in with your phone number or WhatsApp." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({
    ...(s["edit"] === true || s["edit"] === "true" || s["edit"] === 1
      ? { edit: true as const }
      : {}),
  }),
  component: LoginPage,
});

type Step = "phone" | "profile";

function LoginPage() {
  const customer = useCustomer();
  const navigate = useNavigate();
  const { edit } = Route.useSearch();
  const settings = useSettings();
  const siteName = settings.data?.siteName ?? "FoodMap";

  const [step, setStep] = useState<Step>("phone");
  const [countryCode, setCountryCode] = useState("TN");
  const [national, setNational] = useState("");
  const [error, setError] = useState("");

  // Profile step
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [profileErr, setProfileErr] = useState("");

  const country = COUNTRIES.find((c) => c.code === countryCode)!;
  const alreadyDone = !!customer && isProfileComplete(customer) && step === "phone" && !edit;
  const needsProfile = !!customer && (!isProfileComplete(customer) || !!edit) && step === "phone";
  const prefilled = useRef(false);

  // A verified-but-incomplete account (e.g. closed the tab mid-way) resumes at the profile step.
  useEffect(() => {
    if (needsProfile) setStep("profile");
  }, [needsProfile]);

  useEffect(() => {
    if (step !== "profile" || !customer || prefilled.current) return;
    prefilled.current = true;
    setName(customer.name);
    setAddress(customer.address);
    setCoords(customer.coords);
  }, [step, customer]);

  function submitPhone(e: FormEvent) {
    e.preventDefault();
    setError("");
    const full = buildPhone(country, national);
    if (!full) {
      setError(
        country.code === "TN"
          ? "Enter a valid Tunisian number: 8 digits, e.g. 54 328 144."
          : "Enter a valid phone number.",
      );
      return;
    }
    customerAuth.signIn(full);
    const saved = customerAuth.get();
    if (isProfileComplete(saved)) {
      toast.success(`Welcome back, ${saved!.name.split(" ")[0]}!`);
      void navigate({ to: "/" });
    } else {
      prefilled.current = false;
      setStep("profile");
    }
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      toast.error("Location isn't supported on this device. Please type your address.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const c = { lat: p.coords.latitude, lng: p.coords.longitude };
        setCoords(c);
        setProfileErr("");
        if (!address.trim()) {
          const a = await reverseGeocode(c);
          if (a) setAddress(a);
        }
        setLocating(false);
        toast.success("Location saved.");
      },
      () => {
        setLocating(false);
        toast.error("We couldn't get your location. Please type your address instead.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  function saveProfile(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setProfileErr("Please enter your name.");
    if (!address.trim() && !coords)
      return setProfileErr("Add your address or share your location.");
    customerAuth.saveProfile({ name: name.trim(), address: address.trim(), coords });
    toast.success(`You're in, ${name.trim().split(" ")[0]}!`);
    void navigate({ to: "/" });
  }

  return (
    <div className="grid min-h-[calc(100vh-4.5rem)] lg:grid-cols-[1.05fr_1fr]">
      {/* ── Brand panel ── */}
      <aside className="relative hidden overflow-hidden bg-forest text-forest-foreground lg:block">
        <img
          src={hero}
          alt=""
          className="animate-ken absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="bg-hero absolute inset-0 opacity-80 mix-blend-multiply" />
        <div className="bg-scrim absolute inset-0" />
        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <Link to="/" className="flex items-center gap-2 text-2xl font-extrabold">
            <MapPin className="h-7 w-7" strokeWidth={1.5} /> {siteName}
          </Link>
          <div className="animate-rise max-w-md">
            <p className="text-xs font-bold uppercase tracking-wider text-lime">
              Local kitchens · One tap
            </p>
            <h1 className="mt-4 text-5xl font-extrabold leading-[1.05]">
              Hungry? Your <span className="text-lime">neighbourhood</span> is a message away.
            </h1>
            <ul className="mt-10 space-y-4 text-sm text-forest-foreground/90">
              {[
                [Zap, "No password, no code. Just your phone number."],
                [MessageCircle, "Orders go straight to the restaurant on WhatsApp."],
                [MapPin, "Save your name and location once — we fill in every order."],
              ].map(([Icon, text], i) => {
                const I = Icon as typeof Zap;
                return (
                  <li
                    key={i}
                    className="animate-page stagger flex items-center gap-3"
                    style={{ "--i": i + 2 } as React.CSSProperties}
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lime/90 text-lime-foreground">
                      <I className="h-4 w-4" />
                    </span>
                    {text as string}
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="text-xs text-forest-foreground/60">
            We only use your number so restaurants can confirm your order.
          </p>
        </div>
      </aside>

      {/* ── Form panel ── */}
      <section className="relative flex items-center justify-center overflow-hidden px-4 py-10 sm:px-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-lime/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-primary/10 blur-3xl" />

        <div className="relative w-full max-w-md">
          {!alreadyDone && <Stepper step={step} />}

          <div
            key={alreadyDone ? "done" : step}
            className="animate-rise rounded-[2rem] border border-border bg-card p-6 shadow-lift sm:p-8"
          >
            {alreadyDone && customer ? (
              <LoggedIn name={customer.name} phone={customer.phone} />
            ) : step === "phone" ? (
              <form onSubmit={submitPhone} noValidate className="space-y-5">
                <Heading
                  icon={<Smartphone className="h-6 w-6" />}
                  title="Welcome 👋"
                  sub="Log in or sign up with your phone number."
                />

                <label className="block text-sm font-semibold">
                  Phone number
                  <div
                    className={cn(
                      "mt-1 flex overflow-hidden rounded-xl border bg-card transition-shadow focus-within:border-ring focus-within:shadow-[0_0_0_4px_oklch(0.55_0.12_150/0.15)]",
                      error ? "border-destructive" : "border-input",
                    )}
                  >
                    <select
                      aria-label="Country"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="max-w-[7.5rem] cursor-pointer border-r border-input bg-secondary/60 py-3 pl-3 pr-1 text-sm font-semibold outline-none"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} +{c.dial}
                        </option>
                      ))}
                    </select>
                    <input
                      autoFocus
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      placeholder={country.code === "TN" ? "54 328 144" : "Phone number"}
                      value={national}
                      onChange={(e) => {
                        setNational(e.target.value);
                        setError("");
                      }}
                      aria-invalid={!!error}
                      className="min-w-0 flex-1 bg-transparent px-3 py-3 text-base font-semibold tracking-wide outline-none placeholder:font-normal placeholder:text-muted-foreground"
                    />
                  </div>
                  {error && (
                    <span
                      role="alert"
                      className="mt-1.5 block text-xs font-medium text-destructive"
                    >
                      {error}
                    </span>
                  )}
                </label>

                <Button
                  type="submit"
                  size="xl"
                  variant="dark"
                  className="w-full"
                  disabled={national.replace(/\D/g, "").length < 6}
                >
                  Continue <ArrowRight className="btn-arrow" />
                </Button>
                <p className="flex items-start gap-2 text-xs text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  Enter the number the restaurant can call to confirm your order.
                </p>
              </form>
            ) : (
              <form onSubmit={saveProfile} noValidate className="space-y-5">
                <Heading
                  icon={<UserRound className="h-6 w-6" />}
                  title="Almost there!"
                  sub="Tell us who you are and where to deliver. You only do this once."
                />

                <label className="block text-sm font-semibold">
                  Your name
                  <input
                    className="field mt-1"
                    autoFocus
                    autoComplete="name"
                    placeholder="e.g. Sourour Ben Ali"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setProfileErr("");
                    }}
                  />
                </label>

                <div className="space-y-2">
                  <label className="block text-sm font-semibold">
                    Your location
                    <textarea
                      className="field mt-1"
                      rows={2}
                      autoComplete="street-address"
                      placeholder="Street, neighbourhood, landmark…"
                      value={address}
                      onChange={(e) => {
                        setAddress(e.target.value);
                        setProfileErr("");
                      }}
                    />
                  </label>
                  <Button
                    type="button"
                    variant={coords ? "secondary" : "outline"}
                    size="sm"
                    onClick={locate}
                    disabled={locating}
                  >
                    {locating ? (
                      <Loader2 className="animate-spin" />
                    ) : coords ? (
                      <Check />
                    ) : (
                      <LocateFixed />
                    )}
                    {locating
                      ? "Locating…"
                      : coords
                        ? "Location saved — update"
                        : "Use my current location"}
                  </Button>
                  {coords && (
                    <p className="text-xs text-muted-foreground">
                      GPS saved on this device.{" "}
                      <a
                        className="font-semibold text-primary underline-offset-2 hover:underline"
                        href={mapLink(coords)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Check on map
                      </a>
                    </p>
                  )}
                </div>

                {profileErr && (
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {profileErr}
                  </p>
                )}
                <Button type="submit" size="xl" variant="dark" className="w-full">
                  Start ordering <ArrowRight className="btn-arrow" />
                </Button>
                <p className="text-xs text-muted-foreground">
                  Saved only in this browser. It's sent to a restaurant only when you place an
                  order.
                </p>
              </form>
            )}
          </div>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            <Link to="/" className="font-semibold hover:text-foreground">
              ← Back to restaurants
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}

function Heading({
  icon,
  title,
  sub,
}: {
  icon: React.ReactNode;
  title: string;
  sub: React.ReactNode;
}) {
  return (
    <div>
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lime text-lime-foreground shadow-glow">
        {icon}
      </span>
      <h1 className="font-display mt-4 text-3xl">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{sub}</p>
    </div>
  );
}

function Stepper({ step }: { step: Step }) {
  const steps: { id: Step; label: string }[] = [
    { id: "phone", label: "Number" },
    { id: "profile", label: "You" },
  ];
  const idx = steps.findIndex((s) => s.id === step);
  return (
    <ol className="mb-5 flex items-center justify-center gap-2" aria-label="Progress">
      {steps.map((s, i) => (
        <li
          key={s.id}
          className="flex items-center gap-2"
          aria-current={i === idx ? "step" : undefined}
        >
          <span
            className={cn(
              "grid h-7 w-7 place-items-center rounded-full text-xs font-bold transition-all duration-500",
              i < idx
                ? "bg-primary text-primary-foreground"
                : i === idx
                  ? "scale-110 bg-lime text-lime-foreground shadow-glow"
                  : "bg-muted text-muted-foreground",
            )}
          >
            {i < idx ? <Check className="h-3.5 w-3.5" /> : i + 1}
          </span>
          <span
            className={cn(
              "text-xs font-semibold",
              i === idx ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {s.label}
          </span>
          {i < steps.length - 1 && (
            <span
              className={cn(
                "h-0.5 w-8 rounded-full transition-colors duration-500",
                i < idx ? "bg-primary" : "bg-border",
              )}
            />
          )}
        </li>
      ))}
    </ol>
  );
}

function LoggedIn({ name, phone }: { name: string; phone: string }) {
  return (
    <div className="space-y-5 text-center">
      <span className="animate-check mx-auto grid h-16 w-16 place-items-center rounded-full bg-success text-white shadow-glow">
        <Check className="h-8 w-8" strokeWidth={3} />
      </span>
      <div>
        <h1 className="font-display text-3xl">Hi {name.split(" ")[0]}!</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          You're logged in as <b className="text-foreground">{phone}</b>.
        </p>
      </div>
      <Button asChild size="xl" variant="dark" className="w-full">
        <Link to="/" hash="restaurants">
          Browse restaurants <ArrowRight className="btn-arrow" />
        </Link>
      </Button>
      <Button
        variant="ghost"
        className="w-full"
        onClick={() => {
          customerAuth.signOut();
          toast("You're logged out.");
        }}
      >
        <LogOut /> Log out
      </Button>
    </div>
  );
}
