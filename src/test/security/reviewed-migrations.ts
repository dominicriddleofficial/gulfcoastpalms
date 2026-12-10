export function reviewedMigrationPath(filename: string) {
  const revision = filename === "0020_security_compatibility.sql" ? "v3" : "v2";
  return `docs/security/owner-review-${revision}/migrations/${filename}`;
}
