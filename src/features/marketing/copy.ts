import { defineCopy } from "@/i18n/copy";

// The header, the footer, the example switcher and the page metadata of the public landing.
export const CHROME_COPY = defineCopy({
  en: {
    home: "Movabrik Builder, home",
    account: "Account",
    signIn: "Sign in",
    footer: {
      label: "Footer",
      text: "A store builder for people who sell without a technical team.",
      example: "See an example",
      howItWorks: "How it works",
      plans: "Plans",
      signIn: "Sign in",
      createAccount: "Create an account",
      forgotPassword: "Forgot your password?",
      copyright: (year: number) => `© ${year} Movabrik Builder`,
    },
    example: {
      browser: "Example store",
      preview: (name: string) => `Preview of ${name}, an example store`,
    },
    switcher: {
      requests: "Example requests",
      note: "An example request and the store built from it with the builder's own blocks. It is a preview: its links and buttons do not work.",
    },
    meta: {
      title: "Movabrik Builder: a store that sells, without anything breaking",
      description:
        "Describe what you sell and get a complete online store, built from tested blocks. Cash on delivery and WhatsApp orders. No sign-up needed to try it.",
      tagline: "Cash on delivery and WhatsApp orders",
    },
  },
  es: {
    home: "Movabrik Builder, inicio",
    account: "Cuenta",
    signIn: "Iniciar sesión",
    footer: {
      label: "Pie de página",
      text: "Un editor de tiendas para quienes venden sin un equipo técnico.",
      example: "Ver un ejemplo",
      howItWorks: "Cómo funciona",
      plans: "Planes",
      signIn: "Iniciar sesión",
      createAccount: "Crear una cuenta",
      forgotPassword: "¿Olvidaste tu contraseña?",
      copyright: (year) => `© ${year} Movabrik Builder`,
    },
    example: {
      browser: "Tienda de ejemplo",
      preview: (name) => `Vista previa de ${name}, una tienda de ejemplo`,
    },
    switcher: {
      requests: "Solicitudes de ejemplo",
      note: "Un ejemplo de solicitud y la tienda armada con ella usando los bloques del propio editor. Es una vista previa: sus enlaces y botones no funcionan.",
    },
    meta: {
      title: "Movabrik Builder: una tienda que vende, sin que nada se rompa",
      description:
        "Describe lo que vendes y recibe una tienda en línea completa, armada con bloques probados. Pago contra entrega y pedidos por WhatsApp. No necesitas registrarte para probarla.",
      tagline: "Pago contra entrega y pedidos por WhatsApp",
    },
  },
});
