export const SITE_URL = "https://urbandogsvalencia.es";
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "urban-dogs-valencia";
export const PROJECT_ID = PROJECT;
export const API_URL = process.env.NEXT_PUBLIC_API_URL || `https://europe-west1-${PROJECT}.cloudfunctions.net/api`;

export const BRAND = "Urban Dogs Valencia";
// WhatsApp de Urban Dogs. Si lo cambias en el panel (Ajustes), manda el del panel
export const WHATSAPP_NUMERO = "641611628";
export const SLOGAN = "Su bienestar, nuestra responsabilidad";

// Datos del titular para el aviso legal y la privacidad (obligatorios en España, LSSI-CE y RGPD).
// Rellénalos antes de publicar la web: mientras pongan PENDIENTE, se enseñan así.
export const LEGAL = {
  titular: "[PENDIENTE: nombre y apellidos o razón social]",
  nif: "[PENDIENTE: NIF]",
  domicilio: "[PENDIENTE: domicilio fiscal]",
  email: "urbandogsvalencia@gmail.com",
};

/** Enlace de WhatsApp con mensaje ya escrito. null si aún no has puesto el número en el panel. */
export const whatsappLink = (numero: string, texto = "Hola, quería información sobre los paseos de Urban Dogs Valencia.") => {
  const n = numero.replace(/\D/g, "");
  return n.length >= 9 ? `https://wa.me/${n.length === 9 ? "34" + n : n}?text=${encodeURIComponent(texto)}` : null;
};
