import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "ny";

const dict = {
  en: {
    "app.name": "Mother Care Journey",
    "nav.overview": "Overview",
    "nav.patients": "Patients",
    "nav.analytics": "Analytics",
    "nav.admin": "Staff",
    "nav.signout": "Sign out",
    "common.language": "Language",
    "common.save": "Save",
    "common.cancel": "Cancel",
    "common.create": "Create",
    "common.delete": "Delete",
    "common.loading": "Loading…",
    "login.welcome": "Welcome",
    "login.choose": "Choose how you'll use MCJ.",
    "login.healthWorker": "Health worker",
    "login.expectantMother": "Expectant mother",
    "login.signIn": "Sign in",
    "login.email": "Email",
    "login.password": "Password",
    "login.patientNote":
      "Mothers' accounts are created by the nurse at the facility. Ask your nurse for your email and password.",
    "overview.welcome": "Welcome back",
    "overview.subtitle": "Quick overview of your facility activity.",
    "overview.patients": "Patients registered",
    "overview.anc": "ANC visits this month",
    "overview.missed": "Missed appointments",
    "admin.title": "Staff management",
    "admin.subtitle": "Create, promote and deactivate facility users.",
    "admin.newStaff": "New staff member",
    "admin.fullName": "Full name",
    "admin.role": "Role",
    "admin.active": "Active",
    "admin.deactivate": "Deactivate",
    "admin.reactivate": "Reactivate",
    "admin.resetPassword": "Reset password",
  },
  ny: {
    "app.name": "Ulendo wa Chisamaliro cha Amayi",
    "nav.overview": "Chidule",
    "nav.patients": "Odwala",
    "nav.analytics": "Ziwerengero",
    "nav.admin": "Anthu",
    "nav.signout": "Tulukani",
    "common.language": "Chinenero",
    "common.save": "Sungani",
    "common.cancel": "Letsani",
    "common.create": "Pangani",
    "common.delete": "Chotsani",
    "common.loading": "Akukweza…",
    "login.welcome": "Takulandirani",
    "login.choose": "Sankhani momwe mungagwiritsire ntchito MCJ.",
    "login.healthWorker": "Wothandiza zaumoyo",
    "login.expectantMother": "Mayi woyembekezera",
    "login.signIn": "Lowani",
    "login.email": "Imelo",
    "login.password": "Mawu achinsinsi",
    "login.patientNote":
      "Maakaunti a amayi amapangidwa ndi namwino kuchipatala. Funsani namwino wanu imelo ndi mawu achinsinsi.",
    "overview.welcome": "Takulandiraninso",
    "overview.subtitle": "Chidule chachifupi cha zochitika za chipatala chanu.",
    "overview.patients": "Odwala olembetsedwa",
    "overview.anc": "Maulendo a ANC mwezi uno",
    "overview.missed": "Maulendo opanda kupezeka",
    "admin.title": "Kasamalidwe ka antchito",
    "admin.subtitle": "Pangani, kwezani komanso letsani ogwiritsa ntchito a chipatala.",
    "admin.newStaff": "Wantchito watsopano",
    "admin.fullName": "Dzina lonse",
    "admin.role": "Udindo",
    "admin.active": "Akugwira ntchito",
    "admin.deactivate": "Letsani",
    "admin.reactivate": "Yambitsaninso",
    "admin.resetPassword": "Sinthani mawu achinsinsi",
  },
} as const;

export type TKey = keyof (typeof dict)["en"];

interface I18nState {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: TKey) => string;
}

const Ctx = createContext<I18nState | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("mcj_lang") : null;
    if (saved === "en" || saved === "ny") setLangState(saved);
  }, []);

  function setLang(l: Lang) {
    setLangState(l);
    if (typeof window !== "undefined") localStorage.setItem("mcj_lang", l);
  }

  function t(key: TKey) {
    return dict[lang][key] ?? dict.en[key] ?? key;
  }

  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export function useT() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useT must be used inside I18nProvider");
  return ctx;
}

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { lang, setLang } = useT();
  return (
    <select
      aria-label="Language"
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
      className={`text-xs bg-transparent border border-border rounded-md px-2 py-1 ${className}`}
    >
      <option value="en">English</option>
      <option value="ny">Chichewa</option>
    </select>
  );
}
