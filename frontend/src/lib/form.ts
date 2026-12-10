/** FormData values are string | File | null; our forms only have text inputs. */
export function formString(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}
