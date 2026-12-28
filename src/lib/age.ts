/** Âge en années révolues, ou null si la date est absente ou invalide. */
export const getAge = (dateString?: string | null): number | null => {
  if (!dateString) return null;
  const dob = new Date(dateString);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const months = today.getMonth() - dob.getMonth();
  if (months < 0 || (months === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
};
