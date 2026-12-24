import { defineCopy } from "@/i18n/copy";

export const SHELL_COPY = defineCopy({
  en: {
    nav: { label: "Main", builder: "Builder", products: "Products", orders: "Orders" },
    logo: "Movabrik Builder, go to the builder",
    viewStore: "View public store",
    loadFailed: { title: "We could not load your store", text: "Check your connection, then try again." },
    loading: "Loading your store",
    notice: {
      long: "Only this browser can open this demo. An account starts with a new store.",
      short: "Demo. Only in this browser.",
      create: "Create an account",
      createShort: "Sign up",
      dismiss: "Dismiss",
    },
    account: {
      open: "Account",
      demo: "Demo account. Only this browser can open it.",
      signedInAs: "Signed in as",
      newStore: "Creating an account starts a new store; this one stays here.",
      create: "Create an account",
      language: "Language",
      signOut: "Sign out",
      signOutFailed: "Sign out did not work. Try again.",
      demoIsLost: "A demo store cannot be opened again after signing out, so your unsaved changes are lost with it.",
    },
  },
  es: {
    nav: { label: "Principal", builder: "Editor", products: "Productos", orders: "Pedidos" },
    logo: "Movabrik Builder, ir al editor",
    viewStore: "Ver la tienda",
    loadFailed: { title: "No pudimos cargar tu tienda", text: "Revisa tu conexión e inténtalo de nuevo." },
    loading: "Cargando tu tienda",
    notice: {
      long: "Solo este navegador puede abrir esta demo. Una cuenta empieza con una tienda nueva.",
      short: "Demo. Solo en este navegador.",
      create: "Crear una cuenta",
      createShort: "Registrarse",
      dismiss: "Cerrar el aviso",
    },
    account: {
      open: "Cuenta",
      demo: "Cuenta demo. Solo este navegador puede abrirla.",
      signedInAs: "Sesión iniciada como",
      newStore: "Al crear una cuenta empiezas una tienda nueva; esta se queda aquí.",
      create: "Crear una cuenta",
      language: "Idioma",
      signOut: "Cerrar sesión",
      signOutFailed: "No se pudo cerrar la sesión. Inténtalo de nuevo.",
      demoIsLost: "Una tienda demo no se puede abrir de nuevo después de cerrar la sesión, así que tus cambios sin guardar se pierden con ella.",
    },
  },
});
