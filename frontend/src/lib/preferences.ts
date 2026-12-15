// Preferências de interface funcionam também em sessões sem armazenamento.
export function preference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export const themes = { dark: "Escuro", light: "Claro", oled: "OLED" };
export type Theme = keyof typeof themes;

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    "content", { dark: "#101116", light: "#f5f6fa", oled: "#000000" }[theme],
  );
}

export function readTheme(): Theme {
  const theme = preference("lifeos:theme");
  return theme === "light" || theme === "oled" ? theme : "dark";
}
