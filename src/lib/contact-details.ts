/** The store must be able to call it, so digits count and separators do not. */
export const isContactPhone = (value: string) =>
  /^\+?[\d ()-]{8,20}$/.test(value.trim()) &&
  value.replace(/\D/g, "").length >= 8;
